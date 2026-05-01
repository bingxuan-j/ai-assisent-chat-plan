import { useEffect, useMemo, useRef } from 'react';
import { MessageBubble } from '@/components/MessageBubble/MessageBubble';
import { useSessionStore } from '@/stores/sessionStore';

export function ChatWindow() {
  const sessions = useSessionStore((state) => state.sessions);
  const activeSessionId = useSessionStore((state) => state.activeSessionId);
  const activeSession = useMemo(
    () => sessions.find((session) => session.sessionId === activeSessionId),
    [activeSessionId, sessions],
  );
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeSession]);

  return (
    <section className="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-6">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        {!activeSession || activeSession.messages.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-slate-300 bg-slate-50/80 px-6 py-8 text-center">
            <p className="m-0 text-sm uppercase tracking-[0.24em] text-slate-400">
              Ready
            </p>
            <h2 className="mb-2 mt-3 text-2xl font-semibold text-slate-900">
              你好，我是你的 AI 聊天助手
            </h2>
            <p className="m-0 text-sm text-slate-500">
              你可以问我问题、让我翻译文本，或者帮你解释代码。
            </p>
          </div>
        ) : null}

        {activeSession?.messages.map((message) => (
          <MessageBubble key={message.messageId} message={message} />
        ))}

        <div ref={bottomRef} />
      </div>
    </section>
  );
}
