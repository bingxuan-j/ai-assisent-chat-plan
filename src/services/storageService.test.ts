import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import {
  DEFAULT_CONFIG,
  loadAppData,
  saveAppData,
} from '@/services/storageService';
import type { AppStorageSchema } from '@/types/chat';

class MemoryStorage implements Storage {
  private store = new Map<string, string>();

  get length() {
    return this.store.size;
  }

  clear() {
    this.store.clear();
  }

  getItem(key: string) {
    return this.store.get(key) ?? null;
  }

  key(index: number) {
    return [...this.store.keys()][index] ?? null;
  }

  removeItem(key: string) {
    this.store.delete(key);
  }

  setItem(key: string, value: string) {
    this.store.set(key, value);
  }
}

function installStorage(storage: Storage) {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: storage,
  });
}

const baseAppData: AppStorageSchema = {
  version: '1.0.0',
  sessions: [
    {
      sessionId: 'session-1',
      title: '',
      rolePreset: 'general',
      createdAt: '2026-05-01T10:00:00.000Z',
      updatedAt: '2026-05-01T10:00:00.000Z',
      messageCount: 2,
      messages: [
        {
          messageId: 'msg-1',
          sessionId: 'session-1',
          role: 'assistant',
          content: 'working',
          status: 'streaming',
          createdAt: '2026-05-01T10:00:00.000Z',
          updatedAt: '2026-05-01T10:00:00.000Z',
        },
        {
          messageId: 'msg-2',
          sessionId: 'session-1',
          role: 'assistant',
          content: '',
          status: 'pending',
          createdAt: '2026-05-01T10:00:01.000Z',
          updatedAt: '2026-05-01T10:00:01.000Z',
        },
      ],
    },
  ],
  config: {
    ...DEFAULT_CONFIG,
  },
};

describe('storageService', () => {
  beforeEach(() => {
    installStorage(new MemoryStorage());
  });

  it('returns empty data when nothing is stored', () => {
    const result = loadAppData();

    expect(result.data).toBeNull();
    expect(result.interruptedMessageCount).toBe(0);
    expect(result.error).toBeUndefined();
  });

  it('normalizes incomplete messages to interrupted on restore', () => {
    localStorage.setItem(STORAGE_KEYS.APP_DATA, JSON.stringify(baseAppData));

    const result = loadAppData();

    expect(result.error).toBeUndefined();
    expect(result.interruptedMessageCount).toBe(2);
    expect(result.data?.sessions[0]?.title).toBe('新会话');
    expect(result.data?.sessions[0]?.messages.map((message) => message.status)).toEqual([
      'interrupted',
      'interrupted',
    ]);
  });

  it('returns a readable error when stored data is corrupted', () => {
    localStorage.setItem(STORAGE_KEYS.APP_DATA, '{bad json');

    const result = loadAppData();

    expect(result.data).toBeNull();
    expect(result.error).toBe('本地数据恢复失败，已使用空白状态启动。');
  });

  it('returns a failure result when local persistence throws', () => {
    installStorage({
      clear() {},
      getItem() {
        return null;
      },
      key() {
        return null;
      },
      get length() {
        return 0;
      },
      removeItem() {},
      setItem() {
        throw new Error('quota');
      },
    });

    const result = saveAppData(baseAppData);

    expect(result.ok).toBe(false);
    expect(result.error).toBe('本地保存失败，刷新后记录可能丢失。');
  });
});
