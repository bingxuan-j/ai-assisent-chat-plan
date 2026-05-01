import { nanoid } from 'nanoid';
import { create } from 'zustand';
import type { ChatMessage, ChatSession, RolePresetKey } from '@/types/chat';
import { buildSessionTitle } from '@/utils/session';

type SessionState = {
  sessions: ChatSession[];
  activeSessionId?: string;
  isStreaming: boolean;
  hydrate: (sessions: ChatSession[], activeSessionId?: string) => void;
  createSession: (rolePreset: RolePresetKey) => string;
  switchSession: (sessionId: string) => void;
  clearSession: (sessionId: string) => void;
  setSessionRolePreset: (sessionId: string, rolePreset: RolePresetKey) => void;
  appendUserMessage: (sessionId: string, content: string) => ChatMessage;
  createAssistantPlaceholder: (sessionId: string) => ChatMessage;
  appendAssistantChunk: (
    sessionId: string,
    messageId: string,
    chunk: string,
  ) => void;
  finishAssistantMessage: (sessionId: string, messageId: string) => void;
  failAssistantMessage: (
    sessionId: string,
    messageId: string,
    errorMessage: string,
  ) => void;
  setIsStreaming: (isStreaming: boolean) => void;
};

function nowIso() {
  return new Date().toISOString();
}

function sortSessions(sessions: ChatSession[]) {
  return [...sessions].sort(
    (left, right) =>
      new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  );
}

function resolveActiveSessionId(
  sessions: ChatSession[],
  activeSessionId?: string,
) {
  if (!activeSessionId) {
    return sessions[0]?.sessionId;
  }

  return sessions.some((session) => session.sessionId === activeSessionId)
    ? activeSessionId
    : sessions[0]?.sessionId;
}

function updateSession(
  sessions: ChatSession[],
  sessionId: string,
  updater: (session: ChatSession) => ChatSession,
) {
  const nextSessions = sessions.map((session) =>
    session.sessionId === sessionId ? updater(session) : session,
  );

  return sortSessions(nextSessions);
}

export const useSessionStore = create<SessionState>((set) => ({
  sessions: [],
  activeSessionId: undefined,
  isStreaming: false,
  hydrate: (sessions, activeSessionId) => {
    const sortedSessions = sortSessions(sessions);

    set({
      sessions: sortedSessions,
      activeSessionId: resolveActiveSessionId(sortedSessions, activeSessionId),
      isStreaming: false,
    });
  },
  createSession: (rolePreset) => {
    const sessionId = nanoid();
    const timestamp = nowIso();
    const session: ChatSession = {
      sessionId,
      title: '新会话',
      rolePreset,
      createdAt: timestamp,
      updatedAt: timestamp,
      messageCount: 0,
      messages: [],
    };

    set((state) => ({
      sessions: sortSessions([session, ...state.sessions]),
      activeSessionId: sessionId,
    }));

    return sessionId;
  },
  switchSession: (sessionId) => set({ activeSessionId: sessionId }),
  clearSession: (sessionId) =>
    set((state) => ({
      sessions: updateSession(state.sessions, sessionId, (session) => ({
        ...session,
        title: '新会话',
        updatedAt: nowIso(),
        messageCount: 0,
        messages: [],
      })),
    })),
  setSessionRolePreset: (sessionId, rolePreset) =>
    set((state) => ({
      sessions: updateSession(state.sessions, sessionId, (session) => ({
        ...session,
        rolePreset,
        updatedAt: nowIso(),
      })),
    })),
  appendUserMessage: (sessionId, content) => {
    const timestamp = nowIso();
    const message: ChatMessage = {
      messageId: nanoid(),
      sessionId,
      role: 'user',
      content,
      status: 'done',
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    set((state) => ({
      sessions: updateSession(state.sessions, sessionId, (session) => {
        const messages = [...session.messages, message];
        return {
          ...session,
          title:
            session.messages.length === 0
              ? buildSessionTitle(content)
              : session.title,
          updatedAt: timestamp,
          messageCount: messages.length,
          messages,
        };
      }),
    }));

    return message;
  },
  createAssistantPlaceholder: (sessionId) => {
    const timestamp = nowIso();
    const message: ChatMessage = {
      messageId: nanoid(),
      sessionId,
      role: 'assistant',
      content: '',
      status: 'streaming',
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    set((state) => ({
      sessions: updateSession(state.sessions, sessionId, (session) => {
        const messages = [...session.messages, message];
        return {
          ...session,
          updatedAt: timestamp,
          messageCount: messages.length,
          messages,
        };
      }),
    }));

    return message;
  },
  appendAssistantChunk: (sessionId, messageId, chunk) =>
    set((state) => ({
      sessions: updateSession(state.sessions, sessionId, (session) => ({
        ...session,
        updatedAt: nowIso(),
        messages: session.messages.map((message) =>
          message.messageId === messageId
            ? {
                ...message,
                content: `${message.content}${chunk}`,
                status: 'streaming',
                errorMessage: undefined,
                updatedAt: nowIso(),
              }
            : message,
        ),
      })),
    })),
  finishAssistantMessage: (sessionId, messageId) =>
    set((state) => ({
      sessions: updateSession(state.sessions, sessionId, (session) => ({
        ...session,
        updatedAt: nowIso(),
        messages: session.messages.map((message) =>
          message.messageId === messageId
            ? {
                ...message,
                status: 'done',
                errorMessage: undefined,
                updatedAt: nowIso(),
              }
            : message,
        ),
      })),
    })),
  failAssistantMessage: (sessionId, messageId, errorMessage) =>
    set((state) => ({
      sessions: updateSession(state.sessions, sessionId, (session) => ({
        ...session,
        updatedAt: nowIso(),
        messages: session.messages.map((message) =>
          message.messageId === messageId
            ? {
                ...message,
                status: message.content ? 'interrupted' : 'error',
                errorMessage,
                updatedAt: nowIso(),
              }
            : message,
        ),
      })),
    })),
  setIsStreaming: (isStreaming) => set({ isStreaming }),
}));
