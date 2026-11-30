import React, { FormEvent, useState } from 'react';
import { OutletService } from '../../types/bikesos';

type ServiceDraft = Pick<OutletService, 'name' | 'category' | 'basePriceInr' | 'durationMins'>;

interface BranchServiceCatalogSettingsProps {
  services: OutletService[];
  onCreate: (service: ServiceDraft) => Promise<void>;
  onUpdate: (serviceId: string, patch: Partial<ServiceDraft & { isActive: boolean }>) => Promise<void>;
}

const EMPTY_DRAFT: ServiceDraft = {
  name: '',
  category: '',
  basePriceInr: 0,
  durationMins: 60,
};

const ServiceFields: React.FC<{
  value: ServiceDraft;
  onChange: (patch: Partial<ServiceDraft>) => void;
}> = ({ value, onChange }) => (
  <>
    <input
      required
      minLength={2}
      maxLength={100}
      value={value.name}
      onChange={(event) => onChange({ name: event.target.value })}
      placeholder="Service name"
      aria-label="Service name"
      className="h-10 min-w-0 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
    />
    <input
      required
      minLength={2}
      maxLength={80}
      value={value.category}
      onChange={(event) => onChange({ category: event.target.value })}
      placeholder="Category"
      aria-label="Service category"
      className="h-10 min-w-0 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
    />
    <input
      required
      type="number"
      min={0}
      max={1000000}
      step={1}
      value={value.basePriceInr}
      onChange={(event) => onChange({ basePriceInr: Number(event.target.value) })}
      placeholder="Price (INR)"
      aria-label="Service price in rupees"
      className="h-10 min-w-0 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
    />
    <input
      required
      type="number"
      min={15}
      max={1440}
      step={5}
      value={value.durationMins}
      onChange={(event) => onChange({ durationMins: Number(event.target.value) })}
      placeholder="Duration (minutes)"
      aria-label="Service duration in minutes"
      className="h-10 min-w-0 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
    />
  </>
);

const ServiceCatalogItem: React.FC<{
  service: OutletService;
  onUpdate: BranchServiceCatalogSettingsProps['onUpdate'];
}> = ({ service, onUpdate }) => {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ServiceDraft>({
    name: service.name,
    category: service.category,
    basePriceInr: service.basePriceInr,
    durationMins: service.durationMins,
  });
  const isActive = service.isActive !== false;

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onUpdate(service.id, draft);
      setEditing(false);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to update service.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async () => {
    setSaving(true);
    setError(null);
    try {
      await onUpdate(service.id, { isActive: !isActive });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to update service status.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl border border-[var(--border)] p-3">
      {editing ? (
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ServiceFields value={draft} onChange={(patch) => setDraft((current) => ({ ...current, ...patch }))} />
          </div>
          {error && <p className="text-xs text-[var(--danger)]" role="alert">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="rounded-lg bg-[var(--primary)] px-3 py-2 font-semibold text-white disabled:opacity-60">
              {saving ? 'Saving...' : 'Save changes'}
            </button>
            <button type="button" onClick={() => setEditing(false)} className="rounded-lg border border-[var(--border)] px-3 py-2 text-[var(--text-secondary)]">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[var(--text-primary)]">{service.name}</span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] ${isActive ? 'bg-[var(--success)]/12 text-[var(--success)]' : 'bg-[var(--surface-secondary)] text-[var(--text-secondary)]'}`}>
                {isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
              {service.category} · ₹{service.basePriceInr} · {service.durationMins} min
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setEditing(true)} disabled={saving} className="rounded-lg border border-[var(--border)] px-3 py-2 text-[11px] font-semibold text-[var(--text-primary)] disabled:opacity-60">
              Edit
            </button>
            <button type="button" onClick={() => void toggleActive()} disabled={saving} className="rounded-lg border border-[var(--border)] px-3 py-2 text-[11px] font-semibold text-[var(--text-secondary)] disabled:opacity-60">
              {isActive ? 'Deactivate' : 'Reactivate'}
            </button>
          </div>
        </div>
      )}
      {!editing && error && <p className="mt-2 text-xs text-[var(--danger)]" role="alert">{error}</p>}
    </div>
  );
};

export const BranchServiceCatalogSettings: React.FC<BranchServiceCatalogSettingsProps> = ({
  services,
  onCreate,
  onUpdate,
}) => {
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await onCreate(draft);
      setDraft(EMPTY_DRAFT);
      setSaved(true);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Unable to create service.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleCreate} className="space-y-3 rounded-xl border border-[var(--border)] p-3">
        <h4 className="font-semibold text-[var(--text-primary)]">Add bookable service</h4>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <ServiceFields value={draft} onChange={(patch) => setDraft((current) => ({ ...current, ...patch }))} />
        </div>
        {error && <p className="text-xs text-[var(--danger)]" role="alert">{error}</p>}
        {saved && <p className="text-xs text-[var(--success)]" role="status">Service added.</p>}
        <button type="submit" disabled={saving} className="h-10 rounded-lg bg-[var(--primary)] px-4 font-semibold text-white disabled:opacity-60">
          {saving ? 'Adding...' : 'Add service'}
        </button>
      </form>

      <div className="space-y-2">
        <h4 className="font-semibold text-[var(--text-primary)]">Published services</h4>
        {services.length ? (
          services.map((service) => (
            <ServiceCatalogItem key={service.id} service={service} onUpdate={onUpdate} />
          ))
        ) : (
          <p className="rounded-xl border border-[var(--border)] p-4 text-xs text-[var(--text-secondary)]">
            No services are configured for this branch. Add one to allow riders to book.
          </p>
        )}
      </div>
    </div>
  );
};
