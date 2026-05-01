import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CHAT_COMPLETIONS_ENDPOINT,
  isCredentialErrorMessage,
  normalizeChatErrorMessage,
  parseChatStreamBuffer,
  streamChat,
} from '@/services/chatService';

function createStream(chunks: string[]) {
  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }

      controller.close();
    },
  });
}

describe('chatService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('targets the local backend chat endpoint', () => {
    expect(CHAT_COMPLETIONS_ENDPOINT).toBe('/api/chat/completions');
  });

  it('parses content chunks and preserves the trailing partial buffer', () => {
    const result = parseChatStreamBuffer(
      'data: {"choices":[{"delta":{"content":"A"}}]}\n' +
        'data: {"choices":[{"delta":{"content":"B"}}]}\n' +
        'data: {"choices":[{"delta":{"content":"partial"',
    );

    expect(result.chunks).toEqual(['A', 'B']);
    expect(result.done).toBe(false);
    expect(result.rest).toContain('partial');
  });

  it('reads an OpenAI-compatible stream until [DONE]', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        createStream([
          'data: {"choices":[{"delta":{"content":"A"}}]}\n',
          'data: {"choices":[{"delta":{"content":"B"}}]}\n',
          'data: [DONE]\n',
        ]),
        { status: 200 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const chunks: string[] = [];

    await streamChat({
      messages: [{ role: 'user', content: 'hello' }],
      onChunk: (chunk) => {
        chunks.push(chunk);
      },
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/chat/completions',
      expect.objectContaining({
        headers: expect.objectContaining({
          Accept: 'application/json',
          'Content-Type': 'application/json',
        }),
      }),
    );
    expect(chunks).toEqual(['A', 'B']);
  });

  it('treats a stream that ends without [DONE] as interrupted', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          createStream(['data: {"choices":[{"delta":{"content":"partial"}}]}\n']),
          { status: 200 },
        ),
      ),
    );

    await expect(
      streamChat({
        messages: [{ role: 'user', content: 'hello' }],
        onChunk: () => {},
      }),
    ).rejects.toThrow('流式响应已中断，请稍后重试。');
  });

  it('normalizes backend credential errors into a clearer message', () => {
    expect(isCredentialErrorMessage('invalid token')).toBe(true);
    expect(isCredentialErrorMessage('invalid api key')).toBe(true);
    expect(
      normalizeChatErrorMessage(
        'DEEPSEEK_API_KEY is not configured on the backend.',
        500,
      ),
    ).toBe('服务端 DeepSeek API 配置无效，请检查后端环境变量后重试。');
  });
});
