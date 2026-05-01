import { STORAGE_KEYS } from '@/constants/storageKeys';
import type {
  AppStorageSchema,
  ChatConfig,
  ChatMessage,
  ChatSession,
} from '@/types/chat';

export const DEFAULT_CONFIG: ChatConfig = {
  lastSelectedSessionId: undefined,
  defaultRolePreset: 'general',
};

export type LoadAppDataResult = {
  data: AppStorageSchema | null;
  error?: string;
  interruptedMessageCount: number;
};

export type SaveAppDataResult = {
  ok: boolean;
  error?: string;
};

function normalizeMessage(message: ChatMessage) {
  const wasInterrupted =
    message.status === 'streaming' || message.status === 'pending';

  return {
    message: {
      ...message,
      status: wasInterrupted ? 'interrupted' : message.status,
    } satisfies ChatMessage,
    wasInterrupted,
  };
}

function normalizeSession(session: ChatSession) {
  let interruptedMessageCount = 0;
  const messages = session.messages.map((message) => {
    const normalized = normalizeMessage(message);

    if (normalized.wasInterrupted) {
      interruptedMessageCount += 1;
    }

    return normalized.message;
  });

  return {
    session: {
      ...session,
      title: session.title || '新会话',
      messageCount: messages.length,
      messages,
    } satisfies ChatSession,
    interruptedMessageCount,
  };
}

export function loadAppData(): LoadAppDataResult {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.APP_DATA);
    if (!raw) {
      return {
        data: null,
        interruptedMessageCount: 0,
      };
    }

    const parsed = JSON.parse(raw) as Partial<AppStorageSchema>;
    let interruptedMessageCount = 0;
    const sessions = Array.isArray(parsed.sessions)
      ? parsed.sessions.map((session) => {
          const normalized = normalizeSession(session);
          interruptedMessageCount += normalized.interruptedMessageCount;
          return normalized.session;
        })
      : [];

    return {
      data: {
        version: '1.0.0',
        sessions,
        config: {
          ...DEFAULT_CONFIG,
          ...(parsed.config ?? {}),
        },
      },
      interruptedMessageCount,
    };
  } catch {
    return {
      data: null,
      error: '本地数据恢复失败，已使用空白状态启动。',
      interruptedMessageCount: 0,
    };
  }
}

export function saveAppData(value: AppStorageSchema): SaveAppDataResult {
  try {
    localStorage.setItem(STORAGE_KEYS.APP_DATA, JSON.stringify(value));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: '本地保存失败，刷新后记录可能丢失。',
    };
  }
}
