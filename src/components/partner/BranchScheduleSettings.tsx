import React, { FormEvent, useEffect, useState } from 'react';
import { OutletWorkingHour } from '../../types/bikesos';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SLOT_INTERVALS = [15, 30, 45, 60, 90, 120];

function normalizeHours(workingHours: OutletWorkingHour[] = []): OutletWorkingHour[] {
  return DAYS.map((_, dayOfWeek) => {
    const saved = workingHours.find((hours) => hours.dayOfWeek === dayOfWeek);
    return {
      dayOfWeek,
      openTime: saved?.openTime || '09:00',
      closeTime: saved?.closeTime || '18:00',
      isClosed: saved?.isClosed ?? true,
    };
  });
}

interface BranchScheduleSettingsProps {
  workingHours?: OutletWorkingHour[];
  slotIntervalMins?: number;
  onSave: (workingHours: OutletWorkingHour[], slotIntervalMins: number) => Promise<void>;
}

export const BranchScheduleSettings: React.FC<BranchScheduleSettingsProps> = ({
  workingHours = [],
  slotIntervalMins = 90,
  onSave,
}) => {
  const [hours, setHours] = useState(() => normalizeHours(workingHours));
  const [interval, setInterval] = useState(slotIntervalMins);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setHours(normalizeHours(workingHours));
    setInterval(slotIntervalMins);
  }, [workingHours, slotIntervalMins]);

  const updateDay = (dayOfWeek: number, patch: Partial<OutletWorkingHour>) => {
    setHours((current) =>
      current.map((item) => (item.dayOfWeek === dayOfWeek ? { ...item, ...patch } : item))
    );
    setError(null);
    setSaved(false);
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await onSave(hours, interval);
      setSaved(true);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save branch hours.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div>
        <label className="mb-1 block font-medium text-[var(--text-secondary)]">
          Time between appointment starts
        </label>
        <select
          value={interval}
          onChange={(event) => {
            setInterval(Number(event.target.value));
            setError(null);
            setSaved(false);
          }}
          className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
        >
          {SLOT_INTERVALS.map((minutes) => (
            <option key={minutes} value={minutes}>
              Every {minutes} minutes
            </option>
          ))}
        </select>
        <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
          A start time is offered only when the selected service can finish before closing.
        </p>
      </div>

      <div className="space-y-2">
        {hours.map((day) => (
          <div
            key={day.dayOfWeek}
            className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--border)] p-3 sm:grid-cols-[1fr_auto_1fr_1fr]"
          >
            <span className="self-center font-medium text-[var(--text-primary)]">
              {DAYS[day.dayOfWeek]}
            </span>
            <label className="flex items-center gap-2 text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={day.isClosed}
                onChange={(event) => updateDay(day.dayOfWeek, { isClosed: event.target.checked })}
                className="accent-[#D92732]"
              />
              Closed
            </label>
            <input
              aria-label={`${DAYS[day.dayOfWeek]} opening time`}
              type="time"
              value={day.openTime}
              disabled={day.isClosed}
              onChange={(event) => updateDay(day.dayOfWeek, { openTime: event.target.value })}
              className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2 text-[var(--text-primary)] disabled:opacity-50"
            />
            <input
              aria-label={`${DAYS[day.dayOfWeek]} closing time`}
              type="time"
              value={day.closeTime}
              disabled={day.isClosed}
              onChange={(event) => updateDay(day.dayOfWeek, { closeTime: event.target.value })}
              className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2 text-[var(--text-primary)] disabled:opacity-50"
            />
          </div>
        ))}
      </div>

      {error && (
        <p className="text-xs text-[var(--danger)]" role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p className="text-xs text-[var(--success)]" role="status">
          Branch schedule saved.
        </p>
      )}
      <button
        type="submit"
        disabled={saving}
        className="h-11 w-full rounded-xl bg-[var(--primary)] font-semibold text-white disabled:opacity-60"
      >
        {saving ? 'Saving schedule...' : 'Save operating hours'}
      </button>
    </form>
  );
};
