export type ChatCompletionMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type StreamChatParams = {
  messages: ChatCompletionMessage[];
  onChunk: (chunk: string) => void;
};

export type ParseStreamResult = {
  chunks: string[];
  rest: string;
  done: boolean;
};

export const CHAT_COMPLETIONS_ENDPOINT = '/api/chat/completions';

const credentialErrorPatterns = [
  /invalid token/i,
  /invalid api key/i,
  /deepseek_api_key/i,
  /api key is not configured/i,
  /unauthorized/i,
  /authentication/i,
  /令牌无效/,
  /无效的令牌/,
  /apikey.*无效/i,
  /api key.*无效/i,
];

function readErrorMessage(payload: unknown) {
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

  return null;
}

export function isCredentialErrorMessage(message: string) {
  return credentialErrorPatterns.some((pattern) => pattern.test(message));
}

export function normalizeChatErrorMessage(message: string, status?: number) {
  if (isCredentialErrorMessage(message) || status === 401 || status === 403) {
    return '服务端 DeepSeek API 配置无效，请检查后端环境变量后重试。';
  }

  if (/failed to fetch/i.test(message) || /networkerror/i.test(message)) {
    return '无法连接到本地聊天服务，请确认后端代理已经启动。';
  }

  return message;
}

export function parseChatStreamBuffer(buffer: string): ParseStreamResult {
  const lines = buffer.split('\n');
  const rest = lines.pop() ?? '';
  const chunks: string[] = [];
  let done = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) {
      continue;
    }

    const payload = trimmed.replace(/^data:\s*/, '');
    if (!payload) {
      continue;
    }

    if (payload === '[DONE]') {
      done = true;
      continue;
    }

    try {
      const parsed = JSON.parse(payload) as {
        choices?: Array<{ delta?: { content?: string } }>;
      };
      const chunk = parsed.choices?.[0]?.delta?.content ?? '';

      if (chunk) {
        chunks.push(chunk);
      }
    } catch {
      throw new Error('流式响应解析失败，请检查接口返回格式。');
    }
  }

  return {
    chunks,
    rest,
    done,
  };
}

export async function streamChat({
  messages,
  onChunk,
}: StreamChatParams) {
  const response = await fetch(CHAT_COMPLETIONS_ENDPOINT, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messages,
    }),
  });

  if (!response.ok) {
    let message = `请求失败：${response.status}`;

    try {
      const payload = (await response.json()) as unknown;
      const parsedMessage = readErrorMessage(payload);
      if (parsedMessage) {
        message = parsedMessage;
      }
    } catch {
      // Ignore parse errors and keep the fallback message.
    }

    throw new Error(normalizeChatErrorMessage(message, response.status));
  }

  if (!response.body) {
    throw new Error('接口未返回可读取的数据流。');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let receivedDone = false;

  while (true) {
    const { done, value } = await reader.read();

    if (done) {
      if (buffer.trim()) {
        const parsed = parseChatStreamBuffer(`${buffer}\n`);
        buffer = parsed.rest;
        receivedDone ||= parsed.done;

        for (const chunk of parsed.chunks) {
          onChunk(chunk);
        }
      }

      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const parsed = parseChatStreamBuffer(buffer);
    buffer = parsed.rest;
    receivedDone ||= parsed.done;

    for (const chunk of parsed.chunks) {
      onChunk(chunk);
    }

    if (receivedDone) {
      return;
    }
  }

  if (!receivedDone) {
    throw new Error('流式响应已中断，请稍后重试。');
  }
}
