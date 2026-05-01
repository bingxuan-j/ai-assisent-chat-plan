import { rolePresets } from '@/constants/rolePresets';
import { useConfigStore } from '@/stores/configStore';
import { useSessionStore } from '@/stores/sessionStore';

export function RoleSelector() {
  const sessions = useSessionStore((state) => state.sessions);
  const activeSessionId = useSessionStore((state) => state.activeSessionId);
  const setSessionRolePreset = useSessionStore(
    (state) => state.setSessionRolePreset,
  );
  const defaultRolePreset = useConfigStore(
    (state) => state.config.defaultRolePreset,
  );
  const updateConfig = useConfigStore((state) => state.updateConfig);

  const activeSession = sessions.find(
    (session) => session.sessionId === activeSessionId,
  );
  const selectedRole = activeSession?.rolePreset ?? defaultRolePreset;

  return (
    <select
      className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none"
      onChange={(event) => {
        const nextRole = event.target.value as (typeof rolePresets)[number]['key'];

        if (activeSessionId) {
          setSessionRolePreset(activeSessionId, nextRole);
          return;
        }

        updateConfig({ defaultRolePreset: nextRole });
      }}
      title="当前会话角色"
      value={selectedRole}
    >
      {rolePresets.map((preset) => (
        <option key={preset.key} value={preset.key}>
          {preset.label}
        </option>
      ))}
    </select>
  );
}
