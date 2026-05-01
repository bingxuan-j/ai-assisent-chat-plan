import { beforeEach, describe, expect, it } from 'vitest';
import type { ChatSession } from '@/types/chat';
import { useSessionStore } from '@/stores/sessionStore';

function resetSessionStore() {
  useSessionStore.setState({
    sessions: [],
    activeSessionId: undefined,
    isStreaming: false,
  });
}

describe('sessionStore', () => {
  beforeEach(() => {
    resetSessionStore();
  });

  it('hydrates sessions in updated order and falls back to the latest session when active id is missing', () => {
    const sessions: ChatSession[] = [
      {
        sessionId: 'older',
        title: '旧会话',
        rolePreset: 'general',
        createdAt: '2026-05-01T10:00:00.000Z',
        updatedAt: '2026-05-01T10:00:00.000Z',
        messageCount: 0,
        messages: [],
      },
      {
        sessionId: 'newer',
        title: '新会话',
        rolePreset: 'coder',
        createdAt: '2026-05-01T12:00:00.000Z',
        updatedAt: '2026-05-01T12:00:00.000Z',
        messageCount: 0,
        messages: [],
      },
    ];

    useSessionStore.getState().hydrate(sessions, 'missing');

    const state = useSessionStore.getState();
    expect(state.sessions.map((session) => session.sessionId)).toEqual([
      'newer',
      'older',
    ]);
    expect(state.activeSessionId).toBe('newer');
  });

  it('uses the first user message to generate the session title', () => {
    const store = useSessionStore.getState();
    const sessionId = store.createSession('general');

    store.appendUserMessage(sessionId, '   帮我解释一下快速排序的核心思想   ');

    const session = useSessionStore
      .getState()
      .sessions.find((item) => item.sessionId === sessionId);

    expect(session?.title).toBe('帮我解释一下快速排序的核心思想');
    expect(session?.messageCount).toBe(1);
  });

  it('marks assistant failures as interrupted when partial content already exists', () => {
    const store = useSessionStore.getState();
    const sessionId = store.createSession('general');
    const assistantMessage = store.createAssistantPlaceholder(sessionId);

    store.appendAssistantChunk(sessionId, assistantMessage.messageId, '部分内容');
    store.failAssistantMessage(sessionId, assistantMessage.messageId, '流式响应已中断');

    const message = useSessionStore
      .getState()
      .sessions[0]
      ?.messages.find((item) => item.messageId === assistantMessage.messageId);

    expect(message?.status).toBe('interrupted');
    expect(message?.errorMessage).toBe('流式响应已中断');
  });

  it('marks assistant failures as error when no content has been produced', () => {
    const store = useSessionStore.getState();
    const sessionId = store.createSession('general');
    const assistantMessage = store.createAssistantPlaceholder(sessionId);

    store.failAssistantMessage(sessionId, assistantMessage.messageId, '请求失败');

    const message = useSessionStore
      .getState()
      .sessions[0]
      ?.messages.find((item) => item.messageId === assistantMessage.messageId);

    expect(message?.status).toBe('error');
    expect(message?.errorMessage).toBe('请求失败');
  });
});
