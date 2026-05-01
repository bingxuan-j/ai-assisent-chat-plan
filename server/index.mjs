import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(rootDir, 'dist');

loadEnvFile(path.join(rootDir, '.env'));
loadEnvFile(path.join(rootDir, '.env.local'));

const serverConfig = {
  apiKey: process.env.DEEPSEEK_API_KEY?.trim() ?? '',
  baseUrl: process.env.DEEPSEEK_BASE_URL?.trim() || 'https://api.deepseek.com',
  model: process.env.DEEPSEEK_MODEL?.trim() || 'deepseek-v4-flash',
  temperature: parseTemperature(process.env.DEEPSEEK_TEMPERATURE),
  port: parsePort(process.env.PORT, 8787),
};

const server = createServer(async (request, response) => {
  const method = request.method ?? 'GET';
  const url = new URL(request.url ?? '/', `http://${request.headers.host ?? '127.0.0.1'}`);

  if (url.pathname === '/api/health') {
    return sendJson(response, 200, {
      ok: true,
      configured: Boolean(serverConfig.apiKey),
      baseUrl: serverConfig.baseUrl,
      model: serverConfig.model,
    });
  }

  if (url.pathname === '/api/chat/completions') {
    if (method !== 'POST') {
      return sendJson(response, 405, {
        error: {
          message: 'Method not allowed.',
        },
      });
    }

    return handleChatCompletions(request, response);
  }

  if (method === 'GET' || method === 'HEAD') {
    const served = await tryServeStatic(url.pathname, response, method);
    if (served) {
      return;
    }
  }

  if (url.pathname.startsWith('/api/')) {
    return sendJson(response, 404, {
      error: {
        message: 'API route not found.',
      },
    });
  }

  response.statusCode = 404;
  response.end('Not found');
});

server.listen(serverConfig.port, '127.0.0.1', () => {
  console.log(
    `[chat-backend] listening on http://127.0.0.1:${serverConfig.port} -> ${serverConfig.baseUrl}`,
  );
});

async function handleChatCompletions(request, response) {
  if (!serverConfig.apiKey) {
    return sendJson(response, 500, {
      error: {
        message: 'DEEPSEEK_API_KEY is not configured on the backend.',
      },
    });
  }

  let payload;
  try {
    payload = await readJsonBody(request);
  } catch (error) {
    return sendJson(response, 400, {
      error: {
        message:
          error instanceof Error ? error.message : 'Invalid request body.',
      },
    });
  }

  if (!isValidMessagesPayload(payload)) {
    return sendJson(response, 400, {
      error: {
        message: 'Request body must include a non-empty messages array.',
      },
    });
  }

  const controller = new AbortController();
  request.on('close', () => {
    controller.abort();
  });

  let upstreamResponse;

  try {
    upstreamResponse = await fetch(buildChatCompletionsUrl(serverConfig.baseUrl), {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${serverConfig.apiKey}`,
      },
      body: JSON.stringify({
        model: serverConfig.model,
        temperature: serverConfig.temperature,
        stream: true,
        messages: payload.messages,
      }),
      signal: controller.signal,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to connect to upstream API.';

    return sendJson(response, 502, {
      error: {
        message,
      },
    });
  }

  if (!upstreamResponse.ok) {
    const message = await readUpstreamError(upstreamResponse);
    return sendJson(response, upstreamResponse.status, {
      error: {
        message,
      },
    });
  }

  if (!upstreamResponse.body) {
    return sendJson(response, 502, {
      error: {
        message: 'Upstream API returned an empty response body.',
      },
    });
  }

  response.writeHead(upstreamResponse.status, {
    'Content-Type':
      upstreamResponse.headers.get('content-type') ??
      'text/event-stream; charset=utf-8',
    'Cache-Control':
      upstreamResponse.headers.get('cache-control') ?? 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  const upstreamStream = Readable.fromWeb(upstreamResponse.body);
  upstreamStream.on('error', (error) => {
    console.error('[chat-backend] upstream stream error:', error);
    response.destroy(error);
  });
  upstreamStream.pipe(response);
}

function buildChatCompletionsUrl(baseUrl) {
  const trimmedBaseUrl = baseUrl.replace(/\/+$/, '');

  if (trimmedBaseUrl.endsWith('/chat/completions')) {
    return trimmedBaseUrl;
  }

  return `${trimmedBaseUrl}/chat/completions`;
}

function isValidMessagesPayload(payload) {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.messages)) {
    return false;
  }

  return payload.messages.every(
    (message) =>
      message &&
      typeof message === 'object' &&
      (message.role === 'system' ||
        message.role === 'user' ||
        message.role === 'assistant') &&
      typeof message.content === 'string',
  );
}

function parseTemperature(rawValue) {
  const parsed = Number(rawValue ?? '0.7');

  if (!Number.isFinite(parsed)) {
    return 0.7;
  }

  return Math.min(2, Math.max(0, parsed));
}

function parsePort(rawValue, fallbackPort) {
  const parsed = Number(rawValue);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    return fallbackPort;
  }

  return parsed;
}

async function readJsonBody(request) {
  const chunks = [];

  for await (const chunk of request) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }

  const raw = Buffer.concat(chunks).toString('utf-8').trim();

  if (!raw) {
    throw new Error('Request body is empty.');
  }

  return JSON.parse(raw);
}

async function readUpstreamError(response) {
  try {
    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      const payload = await response.json();
      if (
        payload &&
        typeof payload === 'object' &&
        'error' in payload &&
        payload.error &&
        typeof payload.error === 'object' &&
        'message' in payload.error &&
        typeof payload.error.message === 'string'
      ) {
        return payload.error.message;
      }
    }

    const text = await response.text();
    if (text.trim()) {
      return text.trim();
    }
  } catch {
    // Ignore parser failures and fall back to the status code.
  }

  return `Upstream request failed with status ${response.status}.`;
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
  });
  response.end(JSON.stringify(payload));
}

async function tryServeStatic(pathname, response, method) {
  if (!existsSync(distDir)) {
    return false;
  }

  const resolvedFilePath = resolveStaticFilePath(pathname);
  if (resolvedFilePath) {
    const served = await serveFile(resolvedFilePath, response, method);
    if (served) {
      return true;
    }
  }

  const indexFilePath = path.join(distDir, 'index.html');
  return serveFile(indexFilePath, response, method);
}

function resolveStaticFilePath(pathname) {
  const relativePath = pathname === '/' ? 'index.html' : decodeURIComponent(pathname.slice(1));
  const normalizedPath = path.normalize(relativePath);
  const filePath = path.join(distDir, normalizedPath);

  if (!filePath.startsWith(distDir)) {
    return null;
  }

  return filePath;
}

async function serveFile(filePath, response, method) {
  try {
    const fileStat = await stat(filePath);
    if (!fileStat.isFile()) {
      return false;
    }

    response.writeHead(200, {
      'Content-Type': getContentType(filePath),
      'Cache-Control': filePath.endsWith('index.html')
        ? 'no-cache'
        : 'public, max-age=31536000, immutable',
    });

    if (method === 'HEAD') {
      response.end();
      return true;
    }

    createReadStream(filePath).pipe(response);
    return true;
  } catch {
    return false;
  }
}

function getContentType(filePath) {
  const extension = path.extname(filePath).toLowerCase();

  switch (extension) {
    case '.html':
      return 'text/html; charset=utf-8';
    case '.js':
      return 'text/javascript; charset=utf-8';
    case '.css':
      return 'text/css; charset=utf-8';
    case '.json':
      return 'application/json; charset=utf-8';
    case '.svg':
      return 'image/svg+xml';
    case '.png':
      return 'image/png';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.woff':
      return 'font/woff';
    case '.woff2':
      return 'font/woff2';
    default:
      return 'application/octet-stream';
  }
}

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) {
    return;
  }

  const fileContents = readFileSync(filePath, 'utf-8');

  for (const line of fileContents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    const separatorIndex = trimmed.indexOf('=');
    if (separatorIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    let value = trimmed.slice(separatorIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}
