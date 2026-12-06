import { useState } from 'react';

const ToggleSwitch = ({ id, label, description, checked, disabled, onChange }) => (
  <div className="flex items-center justify-between gap-4 py-3.5 border-b border-[#E7EAF1] last:border-b-0">
    <div className="min-w-0">
      <label htmlFor={id} className="text-sm font-semibold text-[#17233D] block cursor-pointer">
        {label}
      </label>
      <p className="text-xs text-[#7D8AA3] mt-0.5">{description}</p>
    </div>

    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#E84535]/30 disabled:opacity-60 ${
        checked ? 'bg-[#E84535]' : 'bg-slate-300'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  </div>
);

const PreferencesCard = ({ preferences, workspaces = [], isWorkspaceDeactivated, onUpdatePreferences }) => {
  const [savingKey, setSavingKey] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const availableWorkspaces = workspaces.filter(
    (w) => !(isWorkspaceDeactivated && isWorkspaceDeactivated(w.id))
  );

  const handlePrefChange = async (key, partialUpdate) => {
    if (savingKey) return;
    setSavingKey(key);
    setFeedback({ type: '', text: '' });
    try {
      await onUpdatePreferences(partialUpdate);
      setFeedback({ type: 'success', text: 'Preferences saved.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Unable to save preference.',
      });
    } finally {
      setSavingKey('');
    }
  };

  return (
    <section
      aria-label="Preferences"
      className="bg-white rounded-2xl border border-[#E7EAF1] p-6 shadow-sm flex flex-col justify-between space-y-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#17233D]">Preferences</h2>
          <p className="text-xs text-[#7D8AA3] mt-0.5">
            Active application defaults persisted to your profile.
          </p>
        </div>

        {feedback.text && (
          <span
            className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
              feedback.type === 'error'
                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
            }`}
          >
            {feedback.text}
          </span>
        )}
      </div>

      <div className="space-y-4">
        {/* Default Workspace Selector */}
        <div>
          <label
            htmlFor="pref-default-workspace"
            className="block text-xs font-bold uppercase tracking-wider text-[#17233D] mb-1.5"
          >
            Default Startup Workspace
          </label>
          <select
            id="pref-default-workspace"
            value={preferences?.defaultWorkspaceId || ''}
            disabled={Boolean(savingKey)}
            onChange={(e) =>
              handlePrefChange('defaultWorkspace', { defaultWorkspaceId: e.target.value })
            }
            className="w-full px-3.5 py-2.5 text-sm bg-[#F7F8FC] border border-[#E7EAF1] rounded-xl text-[#17233D] font-medium focus:outline-none focus:ring-2 focus:ring-[#E84535]/30 focus:border-[#E84535] disabled:opacity-60"
          >
            <option value="">Remember last active workspace</option>
            {availableWorkspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name} ({ws.type === 'personal' ? 'Personal' : 'Shared'})
              </option>
            ))}
          </select>
          <p className="text-xs text-[#7D8AA3] mt-1">
            Opens this workspace automatically when signing into TaskFlow.
          </p>
        </div>

        <div className="pt-1">
          <ToggleSwitch
            id="pref-due-alerts"
            label="Overdue & Due-Today Task Alerts"
            description="Show deadline reminders in your top navigation notification bell."
            checked={preferences?.dueAlertsEnabled !== false}
            disabled={Boolean(savingKey)}
            onChange={(nextVal) =>
              handlePrefChange('dueAlerts', { dueAlertsEnabled: nextVal })
            }
          />

          <ToggleSwitch
            id="pref-comment-alerts"
            label="Shared Workspace Comment Alerts"
            description="Notify you when teammates post messages on shared tasks."
            checked={preferences?.commentAlertsEnabled !== false}
            disabled={Boolean(savingKey)}
            onChange={(nextVal) =>
              handlePrefChange('commentAlerts', { commentAlertsEnabled: nextVal })
            }
          />
        </div>
      </div>
    </section>
  );
};

export default PreferencesCard;
