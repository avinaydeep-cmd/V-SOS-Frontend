import React, { FormEvent, useEffect, useState } from 'react';

interface BranchCapacitySettingsProps {
  capacityPerSlot: number;
  maxCapacity: number;
  onSave: (slotsPerWindow: number) => Promise<void>;
}

export const BranchCapacitySettings: React.FC<BranchCapacitySettingsProps> = ({
  capacityPerSlot,
  maxCapacity,
  onSave,
}) => {
  const [capacity, setCapacity] = useState(String(capacityPerSlot));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedCapacity, setSavedCapacity] = useState<number | null>(null);
  const saved = savedCapacity === capacityPerSlot && capacity === String(capacityPerSlot);

  useEffect(() => {
    setCapacity(String(capacityPerSlot));
  }, [capacityPerSlot]);

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    const slotsPerWindow = Number(capacity);
    if (!Number.isInteger(slotsPerWindow) || slotsPerWindow < 1 || slotsPerWindow > maxCapacity) {
      setError(`Enter a whole number from 1 to ${maxCapacity}.`);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(slotsPerWindow);
      setSavedCapacity(slotsPerWindow);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save booking capacity.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-2">
      <label className="block text-xs font-medium text-[var(--text-secondary)]">
        Appointment capacity per time slot
        <input
          type="number"
          min={1}
          max={maxCapacity}
          step={1}
          required
          value={capacity}
          onChange={(event) => {
            setCapacity(event.target.value);
            setError(null);
          }}
          className="mt-1 h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 font-mono-num text-[var(--text-primary)]"
        />
      </label>
      <p className="text-[11px] text-[var(--text-secondary)]">
        Maximum simultaneous bookings for a start time.
      </p>
      <button
        type="submit"
        disabled={saving || capacity === String(capacityPerSlot)}
        className="h-10 rounded-xl bg-[var(--primary)] px-4 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {saving ? 'Saving...' : saved ? 'Saved' : 'Save Capacity'}
      </button>
      {error && <p role="alert" className="text-xs text-[var(--danger)]">{error}</p>}
      {saved && <p role="status" className="text-xs text-[var(--success)]">Capacity updated.</p>}
    </form>
  );
};
