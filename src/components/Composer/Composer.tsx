import { useState } from 'react';
import { getRolePresetByKey } from '@/constants/rolePresets';
import { streamChat } from '@/services/chatService';
import { useConfigStore } from '@/stores/configStore';
import { useSessionStore } from '@/stores/sessionStore';
import { buildApiMessages } from '@/utils/session';

export function Composer() {
  const [input, setInput] = useState('');
  const isStreaming = useSessionStore((state) => state.isStreaming);
  const activeSessionId = useSessionStore((state) => state.activeSessionId);
  const createSession = useSessionStore((state) => state.createSession);
  const appendUserMessage = useSessionStore((state) => state.appendUserMessage);
  const createAssistantPlaceholder = useSessionStore(
    (state) => state.createAssistantPlaceholder,
  );
  const appendAssistantChunk = useSessionStore(
    (state) => state.appendAssistantChunk,
  );
  const finishAssistantMessage = useSessionStore(
    (state) => state.finishAssistantMessage,
  );
  const failAssistantMessage = useSessionStore(
    (state) => state.failAssistantMessage,
  );
  const setIsStreaming = useSessionStore((state) => state.setIsStreaming);
  const defaultRolePreset = useConfigStore(
    (state) => state.config.defaultRolePreset,
  );

  const trimmedInput = input.trim();

  async function handleSend() {
    if (!trimmedInput || isStreaming) {
      return;
    }

    const sessionId = activeSessionId ?? createSession(defaultRolePreset);
    appendUserMessage(sessionId, trimmedInput);
    const assistantMessage = createAssistantPlaceholder(sessionId);
    setInput('');
    setIsStreaming(true);

    try {
      const session = useSessionStore
        .getState()
        .sessions.find((item) => item.sessionId === sessionId);

      if (!session) {
        throw new Error('当前会话不存在，请刷新后重试。');
      }

      await streamChat({
        messages: buildApiMessages(
          session,
          getRolePresetByKey(session.rolePreset).systemPrompt,
        ),
        onChunk: (chunk) => {
          appendAssistantChunk(sessionId, assistantMessage.messageId, chunk);
        },
      });

      finishAssistantMessage(sessionId, assistantMessage.messageId);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '请求失败，请稍后重试。';

      failAssistantMessage(sessionId, assistantMessage.messageId, message);
    } finally {
      setIsStreaming(false);
    }
  }

  return (
    <footer className="border-t border-slate-200/80 bg-white/85 px-4 py-4 md:px-6">
      <div className="mx-auto flex max-w-3xl items-end gap-3 rounded-[24px] border border-slate-200 bg-white p-3 shadow-sm">
        <textarea
          className="min-h-24 flex-1 resize-none border-0 bg-transparent p-2 text-sm text-slate-800 outline-none placeholder:text-slate-400"
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) {
              return;
            }

            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              void handleSend();
            }
          }}
          placeholder="输入你的问题，Shift + Enter 换行"
          value={input}
        />
        <button
          className="rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
          disabled={!trimmedInput || isStreaming}
          onClick={() => {
            void handleSend();
          }}
          type="button"
        >
          {isStreaming ? '生成中...' : '发送'}
        </button>
      </div>
    </footer>
  );
}
