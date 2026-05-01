import { useEffect, useMemo, useState } from 'react';
import { ChatWindow } from '@/components/ChatWindow/ChatWindow';
import { Composer } from '@/components/Composer/Composer';
import { RoleSelector } from '@/components/RoleSelector/RoleSelector';
import { SessionList } from '@/components/SessionList/SessionList';
import { loadAppData, saveAppData } from '@/services/storageService';
import { useConfigStore } from '@/stores/configStore';
import { useSessionStore } from '@/stores/sessionStore';

type PageNotice = {
  type: 'info' | 'warning' | 'error';
  message: string;
};

export function ChatPage() {
  const [isMobileSessionsOpen, setIsMobileSessionsOpen] = useState(false);
  const [notice, setNotice] = useState<PageNotice | null>(null);
  const sessions = useSessionStore((state) => state.sessions);
  const activeSessionId = useSessionStore((state) => state.activeSessionId);
  const clearSession = useSessionStore((state) => state.clearSession);
  const hydrateSessions = useSessionStore((state) => state.hydrate);
  const hydrateConfig = useConfigStore((state) => state.hydrate);

  const activeSession = useMemo(
    () => sessions.find((session) => session.sessionId === activeSessionId),
    [activeSessionId, sessions],
  );

  useEffect(() => {
    const persisted = loadAppData();

    if (persisted.error) {
      setNotice({
        type: 'error',
        message: persisted.error,
      });
    }

    if (!persisted.data) {
      return;
    }

    hydrateSessions(
      persisted.data.sessions,
      persisted.data.config.lastSelectedSessionId ??
        persisted.data.sessions[0]?.sessionId ??
        undefined,
    );
    hydrateConfig(persisted.data.config);

    if (persisted.interruptedMessageCount > 0) {
      setNotice({
        type: 'warning',
        message: `检测到 ${persisted.interruptedMessageCount} 条未完成回复，已恢复为中断状态，你可以继续提问。`,
      });
    }
  }, [hydrateConfig, hydrateSessions]);

  useEffect(() => {
    let timer: number | undefined;
    let hasReportedSaveFailure = false;

    const schedulePersist = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const result = saveAppData({
          version: '1.0.0',
          sessions: useSessionStore.getState().sessions,
          config: {
            ...useConfigStore.getState().config,
            lastSelectedSessionId: useSessionStore.getState().activeSessionId,
          },
        });

        if (!result.ok && !hasReportedSaveFailure) {
          hasReportedSaveFailure = true;
          setNotice({
            type: 'error',
            message: result.error ?? '本地保存失败，刷新后记录可能丢失。',
          });
        }
      }, 300);
    };

    schedulePersist();
    const unsubscribeSessions = useSessionStore.subscribe(schedulePersist);
    const unsubscribeConfig = useConfigStore.subscribe(schedulePersist);

    return () => {
      window.clearTimeout(timer);
      unsubscribeSessions();
      unsubscribeConfig();
    };
  }, []);

  return (
    <main className="h-dvh overflow-hidden p-4 text-slate-900 md:p-6">
      <div className="mx-auto flex h-full max-w-7xl overflow-hidden rounded-[28px] border border-white/70 bg-white/80 shadow-[0_18px_60px_rgba(35,53,87,0.12)] backdrop-blur">
        <aside className="hidden w-80 flex-col border-r border-slate-200/80 bg-slate-50/70 md:flex">
          <SessionList />
        </aside>

        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-slate-200/80 px-4 py-4 md:px-6">
            <div>
              <p className="m-0 text-xs uppercase tracking-[0.28em] text-slate-400">
                AI Chat Assistant
              </p>
              <h1 className="m-0 text-lg font-semibold text-slate-900">
                {activeSession?.title ?? '新会话'}
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <button
                className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 md:hidden"
                onClick={() => setIsMobileSessionsOpen(true)}
                type="button"
              >
                会话
              </button>
              <RoleSelector />
              <button
                className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                onClick={() => {
                  if (!activeSessionId) {
                    return;
                  }

                  const confirmed = window.confirm(
                    '确认清空当前会话内容吗？此操作不可撤销。',
                  );

                  if (confirmed) {
                    clearSession(activeSessionId);
                  }
                }}
                type="button"
              >
                清空对话
              </button>
            </div>
          </header>

          {notice ? (
            <div className="border-b border-slate-200/80 bg-white/90 px-4 py-3 md:px-6">
              <div
                className={`flex items-start justify-between gap-3 rounded-2xl px-4 py-3 text-sm ${
                  notice.type === 'error'
                    ? 'bg-rose-50 text-rose-700'
                    : notice.type === 'warning'
                      ? 'bg-amber-50 text-amber-800'
                      : 'bg-sky-50 text-sky-700'
                }`}
              >
                <span>{notice.message}</span>
                <button
                  className="shrink-0 rounded-lg px-2 py-1 text-xs text-current/80 transition hover:bg-black/5"
                  onClick={() => setNotice(null)}
                  type="button"
                >
                  知道了
                </button>
              </div>
            </div>
          ) : null}

          <ChatWindow />
          <Composer />
        </section>
      </div>

      {isMobileSessionsOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            aria-label="关闭会话列表"
            className="absolute inset-0 bg-slate-950/25 backdrop-blur-[2px]"
            onClick={() => setIsMobileSessionsOpen(false)}
            type="button"
          />
          <div className="relative flex h-full w-80 max-w-[85vw] flex-col bg-slate-50 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-4">
              <div>
                <p className="m-0 text-xs uppercase tracking-[0.24em] text-slate-400">
                  Sessions
                </p>
                <h2 className="mb-0 mt-1 text-base font-semibold text-slate-900">
                  历史会话
                </h2>
              </div>
              <button
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600"
                onClick={() => setIsMobileSessionsOpen(false)}
                type="button"
              >
                关闭
              </button>
            </div>
            <SessionList
              onSelectSession={() => {
                setIsMobileSessionsOpen(false);
              }}
            />
          </div>
        </div>
      ) : null}
    </main>
  );
}
