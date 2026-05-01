import type { ChatCompletionMessage } from '@/services/chatService';
import type { ChatSession } from '@/types/chat';

export function buildSessionTitle(firstUserMessage: string) {
  const normalized = firstUserMessage.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return '新会话';
  }

  return normalized.slice(0, 30);
}

export function buildApiMessages(
  session: ChatSession,
  systemPrompt: string,
  limit = 20,
): ChatCompletionMessage[] {
  const systemMessage: ChatCompletionMessage = {
    role: 'system',
    content: systemPrompt,
  };

  const history = session.messages
    .filter((message) => message.role === 'user' || message.role === 'assistant')
    .filter((message) => message.content.trim().length > 0)
    .slice(-limit)
    .map(
      (message): ChatCompletionMessage => ({
        role: message.role,
        content: message.content,
      }),
    );

  return [systemMessage, ...history];
}
