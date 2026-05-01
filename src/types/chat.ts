export type MessageRole = 'system' | 'user' | 'assistant';

export type MessageStatus =
  | 'pending'
  | 'streaming'
  | 'done'
  | 'interrupted'
  | 'error';

export type RolePresetKey =
  | 'general'
  | 'translator'
  | 'coder'
  | 'copywriter'
  | 'scriptwriter';

export type RolePreset = {
  key: RolePresetKey;
  label: string;
  systemPrompt: string;
  description: string;
};

export type ChatMessage = {
  messageId: string;
  sessionId: string;
  role: MessageRole;
  content: string;
  status: MessageStatus;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
};

export type ChatSession = {
  sessionId: string;
  title: string;
  rolePreset: RolePresetKey;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  messages: ChatMessage[];
};

export type ChatConfig = {
  lastSelectedSessionId?: string;
  defaultRolePreset: RolePresetKey;
};

export type AppStorageSchema = {
  version: '1.0.0';
  sessions: ChatSession[];
  config: ChatConfig;
};
