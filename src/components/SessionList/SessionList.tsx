import dayjs from 'dayjs';
import { useConfigStore } from '@/stores/configStore';
import { useSessionStore } from '@/stores/sessionStore';

type SessionListProps = {
  onSelectSession?: () => void;
};

export function SessionList({ onSelectSession }: SessionListProps) {
  const sessions = useSessionStore((state) => state.sessions);
  const activeSessionId = useSessionStore((state) => state.activeSessionId);
  const createSession = useSessionStore((state) => state.createSession);
  const switchSession = useSessionStore((state) => state.switchSession);
  const defaultRolePreset = useConfigStore(
    (state) => state.config.defaultRolePreset,
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-slate-200/80 px-4 py-4">
        <button
          className="w-full rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-slate-800"
          onClick={() => {
            createSession(defaultRolePreset);
            onSelectSession?.();
          }}
          type="button"
        >
          + 新建会话
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {sessions.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="m-0 text-sm font-medium text-slate-800">欢迎开始</p>
            <p className="mb-0 mt-2 text-sm text-slate-500">
              历史会话列表会显示在这里。
            </p>
          </div>
        ) : null}

        {sessions.map((session) => {
          const isActive = session.sessionId === activeSessionId;
          return (
            <button
              key={session.sessionId}
              className={`w-full rounded-2xl border px-4 py-3 text-left transition ${
                isActive
                  ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
              }`}
              onClick={() => {
                switchSession(session.sessionId);
                onSelectSession?.();
              }}
              type="button"
            >
              <div className="truncate text-sm font-medium">{session.title}</div>
              <div
                className={`mt-2 text-xs ${
                  isActive ? 'text-slate-200' : 'text-slate-400'
                }`}
              >
                {dayjs(session.updatedAt).format('MM-DD HH:mm')}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
