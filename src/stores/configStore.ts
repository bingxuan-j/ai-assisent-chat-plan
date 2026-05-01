import { create } from 'zustand';
import { DEFAULT_CONFIG } from '@/services/storageService';
import type { ChatConfig } from '@/types/chat';

type ConfigState = {
  config: ChatConfig;
  hydrate: (config: Partial<ChatConfig>) => void;
  updateConfig: (patch: Partial<ChatConfig>) => void;
};

export const useConfigStore = create<ConfigState>((set) => ({
  config: DEFAULT_CONFIG,
  hydrate: (config) =>
    set((state) => ({
      ...state,
      config: {
        ...DEFAULT_CONFIG,
        ...config,
      },
    })),
  updateConfig: (patch) =>
    set((state) => ({
      ...state,
      config: {
        ...state.config,
        ...patch,
      },
    })),
}));
