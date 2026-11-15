import type { CelebrationPreference } from "@/shared/dailyCelebration";

export function CelebrationSettings(
  { value, busy, onChange, onReset }: {
    value: CelebrationPreference;
    busy: boolean;
    onChange: (patch: Partial<CelebrationPreference>) => void;
    onReset: () => void;
  },
) {
  return (
    <div className="space-y-4 text-sm">
      <label className="flex min-h-11 items-center justify-between gap-4">
        Automatic evening moments<input
          type="checkbox"
          checked={value.enabled}
          disabled={busy}
          onChange={(e) => onChange({ enabled: e.target.checked })}
        />
      </label>
      <label className="flex min-h-11 items-center justify-between gap-4">
        Evening time<input
          aria-label="Evening time"
          type="time"
          min="12:00"
          max="23:59"
          value={value.evening_time.slice(0, 5)}
          disabled={busy}
          className="rounded-lg border border-white/20 bg-white/10 p-2"
          onChange={(e) => {
            if (/^(1[2-9]|2[0-3]):[0-5]\d$/.test(e.target.value)) {
              onChange({
                evening_time: e.target.value,
              });
            }
          }}
        />
      </label>
      <p className="text-xs text-white/50">
        Uses your account timezone. Your evening moment includes progress synced
        by that time, even when Cosmiq is closed. Later wins stay in your
        agenda.
      </p>
      <label className="flex min-h-11 items-center justify-between gap-4">
        Learn from my feedback<input
          type="checkbox"
          checked={value.personalization}
          disabled={busy}
          onChange={(e) => onChange({ personalization: e.target.checked })}
        />
      </label>
      {value.ai_messages !== undefined && <>
      <label className="flex min-h-11 items-center justify-between gap-4">
        Personalized recap text<input
          type="checkbox"
          checked={value.ai_messages === true}
          disabled={busy}
          aria-describedby="celebration-ai-privacy"
          onChange={(e) => onChange({ ai_messages: e.target.checked })}
        />
      </label>
      <p id="celebration-ai-privacy" className="text-xs text-white/50">
        When enabled with learning, OpenAI receives your progress totals and up to
        two short completed task and goal descriptions to write a neutral evening
        recap. Journal text is never sent. Off by default; turn it off anytime.
      </p>
      </>}
      <label className="flex min-h-11 items-center justify-between gap-4">
        Mood of the scene<select
          aria-label="Mood of the scene"
          value={value.preferred_style}
          disabled={busy}
          className="rounded-lg bg-slate-800 p-2"
          onChange={(e) =>
            onChange({
              preferred_style: e.target
                .value as CelebrationPreference["preferred_style"],
            })}
        >
          <option value="auto">Surprise me</option>
          <option value="calm">Calm</option>
          <option value="playful">Playful</option>
          <option value="energetic">Energetic</option>
          <option value="sincere">Tender</option>
        </select>
      </label>
      <label className="flex min-h-11 items-center justify-between gap-4">
        Quiet music<input
          type="checkbox"
          checked={value.sound}
          disabled={busy}
          onChange={(e) => onChange({ sound: e.target.checked })}
        />
      </label>
      <label className="flex min-h-11 items-center justify-between gap-4">
        Notify me when ready<input
          type="checkbox"
          checked={value.notifications}
          disabled={busy}
          onChange={(e) => onChange({ notifications: e.target.checked })}
        />
      </label>
      <p className="text-xs text-white/50">
        Notifications also need permission in your phone settings. Nothing plays
        automatically or gets shared.
      </p>
      <button
        className="min-h-11 text-white/70 underline"
        disabled={busy}
        onClick={onReset}
      >
        Reset learned preferences
      </button>
      <p className="text-xs text-white/50">
        Keeps your saved moments. Ordinary scenes reuse animation with a fresh
        daily recap and effects.
      </p>
    </div>
  );
}
