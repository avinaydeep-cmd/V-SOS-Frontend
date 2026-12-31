import React, { useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  Bike,
  Check,
  ChevronRight,
  Download,
  FileText,
  Pencil,
  Plus,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { BRAND_MODELS, IMAGES } from '../../data/seedData';
import { SOSRequest, Vehicle } from '../../types/bikesos';
import { DataCollectionToolbar, PaginationBar, usePagination } from '../../components/common/DataTableControls';
import { formatOrgSerial } from '../../utils/serial';

export const RiderVehiclesAndHistory: React.FC<{
  onBookService: () => void;
  onSubpageChange?: (isOpen: boolean) => void;
  initialTab?: 'history-menu' | 'history' | 'sos' | 'vehicles' | 'reminders';
}> = ({
  onBookService,
  onSubpageChange,
  initialTab = 'history-menu',
}) => {
  const {
    vehicles,
    selectedVehicleId,
    setSelectedVehicleId,
    addVehicle,
    updateVehicle,
    deleteVehicle,
    setPrimaryVehicle,
    history,
    sosRequests,
    riderProfile,
  } = useAppState();

  const [tab, setTab] = useState<'history-menu' | 'history' | 'sos' | 'vehicles' | 'reminders'>(initialTab);
  const [historySearch, setHistorySearch] = useState('');
  const [sosSearch, setSosSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);
  const [brand, setBrand] = useState('Honda');
  const [model, setModel] = useState('Shine 125');
  const [regNumber, setRegNumber] = useState('TS09 MN 2045');
  const [year, setYear] = useState(2024);
  const [odometer, setOdometer] = useState(4200);
  const [invoicePreview, setInvoicePreview] = useState<string | null>(null);
  const [reminderDrafts, setReminderDrafts] = useState<
    Record<string, { days?: string; km?: string }>
  >({});
  const [reminderErrors, setReminderErrors] = useState<Record<string, string>>({});

  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0];
  const editingVehicle = vehicles.find((v) => v.id === editingVehicleId);
  const vehicleHistory = selectedVehicle ? history.filter((h) => h.vehicleId === selectedVehicle.id) : [];
  const filteredHistory = vehicleHistory.filter((rec) => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return true;
    return `${rec.serviceCategory} ${rec.outletName} ${rec.invoiceId} ${rec.date}`.toLowerCase().includes(q);
  });
  const historyPager = usePagination(filteredHistory, 5, [historySearch, selectedVehicle?.id]);
  const riderSosRequests = sosRequests
    .filter((request) => request.riderId === riderProfile.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const filteredSosRequests = riderSosRequests.filter((request) => {
    const query = sosSearch.trim().toLowerCase();
    return !query || [
      request.code,
      request.issueSummary,
      request.area,
      request.address,
      request.status,
      request.vehicleLabel,
      request.currentGarageName,
    ].join(' ').toLowerCase().includes(query);
  });
  const sosPager = usePagination(filteredSosRequests, 5, [sosSearch]);

  const saveReminderIntervals = (vehicle: Vehicle) => {
    const draft = reminderDrafts[vehicle.id];
    if (!draft) return;

    const days = Number(draft.days ?? vehicle.reminderDaysInterval);
    const km = Number(draft.km ?? vehicle.reminderKmInterval);
    if (!Number.isInteger(days) || days < 30 || days > 365 || !Number.isInteger(km) || km < 500 || km > 15000) {
      setReminderErrors((current) => ({
        ...current,
        [vehicle.id]: 'Use 30-365 days and 500-15,000 km for reminder intervals.',
      }));
      return;
    }

    const patch: Partial<Vehicle> = {};
    if (days !== vehicle.reminderDaysInterval) patch.reminderDaysInterval = days;
    if (km !== vehicle.reminderKmInterval) {
      patch.reminderKmInterval = km;
      patch.nextServiceDueOdo = vehicle.lastServiceOdo + km;
    }
    if (Object.keys(patch).length > 0) updateVehicle(vehicle.id, patch);
    setReminderErrors((current) => {
      const remaining = { ...current };
      delete remaining[vehicle.id];
      return remaining;
    });
    setReminderDrafts((current) => {
      const remaining = { ...current };
      delete remaining[vehicle.id];
      return remaining;
    });
  };

  const handleSaveVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    const meta = BRAND_MODELS[brand]?.find((m) => m.name === model);
    const category = meta?.category || editingVehicle?.category || 'sport';
    if (editingVehicleId) {
      updateVehicle(editingVehicleId, {
        brand,
        model,
        category,
        regNumber: regNumber.toUpperCase(),
        year,
        odometer,
      });
      setShowAddForm(false);
      setEditingVehicleId(null);
      return;
    }

    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + 90);

    addVehicle({
      brand,
      model,
      category,
      regNumber: regNumber.toUpperCase(),
      year,
      odometer,
      lastServiceDate: new Date().toISOString().slice(0, 10),
      lastServiceOdo: odometer,
      nextServiceDueDate: nextDate.toISOString().slice(0, 10),
      nextServiceDueOdo: odometer + 3000,
      reminderDaysInterval: 90,
      reminderKmInterval: 3000,
      isPrimary: false,
      imageUrl: category === 'scooter' || category === 'ev' ? IMAGES.scooter : category === 'cruiser' ? IMAGES.cruiser : IMAGES.sport,
    });
    setShowAddForm(false);
  };

  const startAddVehicle = () => {
    if (showAddForm) {
      setShowAddForm(false);
      setEditingVehicleId(null);
      return;
    }
    setEditingVehicleId(null);
    setBrand('Honda');
    setModel(BRAND_MODELS.Honda[0].name);
    setRegNumber('');
    setYear(new Date().getFullYear());
    setOdometer(0);
    setShowAddForm(true);
  };

  const startEditVehicle = (vehicle: Vehicle) => {
    setEditingVehicleId(vehicle.id);
    setBrand(vehicle.brand);
    setModel(vehicle.model);
    setRegNumber(vehicle.regNumber);
    setYear(vehicle.year);
    setOdometer(vehicle.odometer);
    setShowAddForm(true);
  };

  const brandOptions = Array.from(new Set([
    ...Object.keys(BRAND_MODELS),
    ...vehicles.map((vehicle) => vehicle.brand),
  ]));
  const modelOptions = Array.from(new Set([
    ...(BRAND_MODELS[brand] || []).map((item) => item.name),
    ...(editingVehicle && editingVehicle.brand === brand ? [editingVehicle.model] : []),
  ]));

  const downloadInvoiceText = (rec: typeof history[number]) => {
    const content = `BIKE SOS DIGITAL INVOICE\nInvoice ID: ${rec.invoiceId}\nDate: ${rec.date}\nOutlet: ${rec.outletName}\nVehicle: ${rec.vehicleLabel}\nCategory: ${rec.serviceCategory}\nParts: ${rec.partsReplaced.join(', ') || 'None'}\nLabour: ${rec.labourDetails}\nTotal Paid to Outlet: ₹${rec.cost}\nBIKE SOS Commission: ₹0`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${rec.invoiceId}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    setInvoicePreview(rec.invoiceId);
  };

  return (
    <div className="space-y-4">
      {tab === 'history-menu' && (
        <nav
          aria-label="Rides and service history"
          className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 shadow-sm"
        >
          {[
            { id: 'history' as const, label: 'Service history', detail: `${history.length} service records`, icon: Wrench },
            { id: 'sos' as const, label: 'SOS requests', detail: `${riderSosRequests.length} requests`, icon: Bike },
            { id: 'reminders' as const, label: 'Maintenance reminders', detail: `${vehicles.length} vehicles`, icon: BellRing },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  onSubpageChange?.(true);
                }}
                className="flex min-h-[76px] w-full items-center gap-4 border-b border-[var(--border)] py-3 text-left last:border-b-0"
              >
                <Icon className="h-5 w-5 shrink-0 text-[var(--text-secondary)]" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-[var(--text-primary)]">{item.label}</span>
                  <span className="mt-1 block text-xs text-[var(--text-secondary)]">{item.detail}</span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-[var(--text-secondary)]" />
              </button>
            );
          })}
        </nav>
      )}

      {['history', 'sos', 'reminders'].includes(tab) && (
        <>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setTab('history-menu');
                onSubpageChange?.(false);
              }}
              aria-label="Back to rides and service history"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--primary)]"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
              {tab === 'history' ? 'Service history' : tab === 'sos' ? 'SOS requests' : 'Maintenance reminders'}
            </h3>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {vehicles.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedVehicleId(v.id)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap min-h-[40px] transition-colors ${
                  v.id === selectedVehicle?.id
                    ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]'
                }`}
              >
                {v.brand} {v.model} ({v.regNumber})
              </button>
            ))}
          </div>
        </>
      )}

      {/* SERVICE HISTORY TAB */}
      {tab === 'history' && (
        <div className="space-y-3">
          {invoicePreview && (
            <div className="rounded-xl border border-[var(--success)]/35 bg-[var(--success)]/12 px-4 py-2.5 text-xs font-medium text-[var(--success)]">
              Downloaded digital invoice {invoicePreview}.
            </div>
          )}

          {vehicleHistory.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center space-y-3 shadow-sm">
              <Wrench className="w-8 h-8 text-[var(--text-secondary)] mx-auto" />
              <div className="font-display text-base font-bold text-[var(--text-primary)]">
                {selectedVehicle
                  ? `No service records for ${selectedVehicle.brand} ${selectedVehicle.model} yet`
                  : 'Add a two-wheeler under Vehicles to track service records'}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (selectedVehicle) onBookService();
                  else {
                    setTab('vehicles');
                    setShowAddForm(true);
                  }
                }}
                className="rounded-xl bg-[var(--primary)] px-5 py-2.5 text-xs font-semibold text-white min-h-[42px]"
              >
                {selectedVehicle ? 'Book First Service' : '+ Add Vehicle'}
              </button>
            </div>
          ) : (
            <>
              <DataCollectionToolbar
                search={historySearch}
                onSearchChange={setHistorySearch}
                searchPlaceholder="Search history by service, outlet, or invoice..."
                totalCount={vehicleHistory.length}
                filteredCount={filteredHistory.length}
              />
              {historyPager.pagedItems.map((rec, idx) => (
              <div
                key={rec.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                      <span className="font-mono-num font-semibold text-[var(--text-primary)]">{rec.date}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">{rec.odometer.toLocaleString('en-IN')} km</span>
                      <span aria-hidden="true">·</span>
                      <span className="uppercase">{rec.source}</span>
                    </div>
                    <h4 className="font-display text-base font-bold text-[var(--text-primary)] mt-0.5">
                      {rec.serviceCategory} — {rec.outletName}
                    </h4>
                  </div>
                  <div className="text-right">
                    <div className="font-mono-num text-base font-bold text-[var(--text-primary)]">
                      ₹{rec.cost.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] font-mono-num">
                      {formatOrgSerial('INV', (historyPager.page - 1) * historyPager.pageSize + idx + 1, rec.invoiceId)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-t border-[var(--border)] pt-3">
                  <div>
                    <span className="text-[var(--text-secondary)]">Parts Replaced:</span>{' '}
                    <span className="text-[var(--text-primary)] font-medium">
                      {rec.partsReplaced.length ? rec.partsReplaced.join(', ') : 'Inspection / Labour only'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)]">Technician Notes:</span>{' '}
                    <span className="text-[var(--text-primary)]">{rec.technicianNotes}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5" /> {rec.labourDetails}
                  </span>
                  <button
                    type="button"
                    onClick={() => downloadInvoiceText(rec)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] shrink-0 min-h-[38px]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Invoice</span>
                  </button>
                </div>
              </div>
              ))}
              <PaginationBar
                compact
                page={historyPager.page}
                pageSize={historyPager.pageSize}
                totalItems={historyPager.totalItems}
                onPageChange={historyPager.setPage}
              />
            </>
          )}
        </div>
      )}

      {/* SOS REQUEST HISTORY TAB */}
      {tab === 'sos' && (
        <div className="space-y-3">
          {riderSosRequests.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center space-y-2 shadow-sm">
              <Wrench className="w-8 h-8 text-[var(--text-secondary)] mx-auto" />
              <div className="font-display text-base font-bold text-[var(--text-primary)]">
                No SOS requests yet
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Requests you create will appear here with their live status and timeline.
              </p>
            </div>
          ) : (
            <>
              <DataCollectionToolbar
                search={sosSearch}
                onSearchChange={setSosSearch}
                searchPlaceholder="Search SOS by code, issue, area, or status..."
                totalCount={riderSosRequests.length}
                filteredCount={filteredSosRequests.length}
              />
              {sosPager.pagedItems.map((request: SOSRequest) => (
                <article
                  key={request.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono-num text-xs font-bold text-[var(--primary)]">
                        {request.code || request.id}
                      </div>
                      <h4 className="mt-1 font-display text-base font-bold text-[var(--text-primary)]">
                        {request.issueSummary || 'Roadside assistance'}
                      </h4>
                    </div>
                    <span className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2.5 py-1 text-[11px] font-semibold capitalize text-[var(--text-primary)]">
                      {request.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 text-xs text-[var(--text-secondary)] sm:grid-cols-2">
                    <div>{request.vehicleLabel || 'Vehicle details unavailable'}</div>
                    <div>{request.createdAt ? new Date(request.createdAt).toLocaleString('en-IN') : 'Date unavailable'}</div>
                    <div>{[request.area, request.address].filter(Boolean).join(' · ') || 'Location unavailable'}</div>
                    <div>
                      {request.currentGarageName
                        ? `Assigned garage: ${request.currentGarageName}`
                        : request.assignedMechanicName
                          ? `Mechanic: ${request.assignedMechanicName}`
                          : 'No garage assigned'}
                    </div>
                    <div>BIKE SOS fee: ₹{request.bikeSosFee.toLocaleString('en-IN')}</div>
                    {request.totalGarageFee > 0 && (
                      <div>Garage fee: ₹{request.totalGarageFee.toLocaleString('en-IN')}</div>
                    )}
                    {request.refundStatus !== 'none' && (
                      <div className="capitalize">SOS fee refund: {request.refundStatus.replace(/_/g, ' ')}</div>
                    )}
                  </div>
                  {request.timeline.length > 0 && (
                    <details className="border-t border-[var(--border)] pt-2">
                      <summary className="cursor-pointer text-xs font-semibold text-[var(--primary)]">
                        Status timeline ({request.timeline.length})
                      </summary>
                      <ol className="mt-2 space-y-2">
                        {request.timeline.map((event, index) => (
                          <li key={`${request.id}-${index}`} className="text-xs text-[var(--text-secondary)]">
                            <span className="font-mono-num">{event.time}</span>
                            {' · '}
                            <span className="font-semibold capitalize">{event.label}</span>
                            {event.detail ? ` — ${event.detail}` : ''}
                          </li>
                        ))}
                      </ol>
                    </details>
                  )}
                </article>
              ))}
              {filteredSosRequests.length === 0 && (
                <p className="rounded-xl border border-[var(--border)] p-4 text-center text-xs text-[var(--text-secondary)]">
                  No SOS requests match your search.
                </p>
              )}
              <PaginationBar
                compact
                page={sosPager.page}
                pageSize={sosPager.pageSize}
                totalItems={sosPager.totalItems}
                onPageChange={sosPager.setPage}
              />
            </>
          )}
        </div>
      )}

      {/* REMINDERS TAB */}
      {tab === 'reminders' && (
        <div className="grid grid-cols-1 gap-4">
          {vehicles.map((v: Vehicle) => {
            const kmLeft = v.nextServiceDueOdo - v.odometer;
            const isDueSoon = kmLeft <= 300;
            return (
              <div
                key={v.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-4"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-display text-base font-bold text-[var(--text-primary)]">
                      {v.brand} {v.model}
                    </h4>
                    <p className="text-xs text-[var(--text-secondary)] font-mono-num">
                      {v.regNumber} · {v.odometer.toLocaleString('en-IN')} km
                    </p>
                  </div>
                  <span
                    className={`text-xs font-bold ${
                      isDueSoon ? 'text-[var(--warning)]' : 'text-[var(--success)]'
                    }`}
                  >
                    {isDueSoon ? 'Service Due Soon' : 'On Schedule'}
                  </span>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Next Due Date</span>
                    <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                      {v.nextServiceDueDate}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Next Due Odometer</span>
                    <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                      {v.nextServiceDueOdo.toLocaleString('en-IN')} km
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Remaining Distance</span>
                    <span className="font-mono-num font-bold text-[var(--primary)]">
                      {Math.max(0, kmLeft)} km
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                      Day Interval
                    </label>
                    <input
                      type="number"
                      min={30}
                      max={365}
                      value={reminderDrafts[v.id]?.days ?? v.reminderDaysInterval}
                      onChange={(e) =>
                        setReminderDrafts((current) => ({
                          ...current,
                          [v.id]: { ...current[v.id], days: e.target.value },
                        }))
                      }
                      onBlur={() => saveReminderIntervals(v)}
                      className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 font-mono-num text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                      KM Interval
                    </label>
                    <input
                      type="number"
                      min={500}
                      max={15000}
                      value={reminderDrafts[v.id]?.km ?? v.reminderKmInterval}
                      onChange={(e) =>
                        setReminderDrafts((current) => ({
                          ...current,
                          [v.id]: { ...current[v.id], km: e.target.value },
                        }))
                      }
                      onBlur={() => saveReminderIntervals(v)}
                      className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 font-mono-num text-[var(--text-primary)]"
                    />
                  </div>
                </div>
                {reminderErrors[v.id] && (
                  <p role="alert" className="text-xs text-[var(--danger)]">
                    {reminderErrors[v.id]}
                  </p>
                )}

                <button
                  type="button"
                  onClick={onBookService}
                  className="w-full h-11 flex items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] text-xs font-bold text-white"
                >
                  <BellRing className="w-4 h-4" />
                  <span>Book Maintenance Now</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* VEHICLES TAB */}
      {tab === 'vehicles' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
              Garage Fleet ({vehicles.length})
            </h3>
            <button
              type="button"
              onClick={startAddVehicle}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white min-h-[42px]"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddForm ? 'Cancel' : 'Add Vehicle'}</span>
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleSaveVehicle}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm grid grid-cols-1 gap-3 text-xs"
            >
              <h4 className="font-display text-base font-bold text-[var(--text-primary)]">
                {editingVehicleId ? 'Edit vehicle' : 'Add vehicle'}
              </h4>
              <div>
                <label className="block text-[var(--text-secondary)] font-medium mb-1">Brand</label>
                <select
                  value={brand}
                  required
                  onChange={(e) => {
                    setBrand(e.target.value);
                    setModel(BRAND_MODELS[e.target.value]?.[0]?.name || '');
                  }}
                  className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
                >
                  {brandOptions.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] font-medium mb-1">Model</label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  required
                  maxLength={80}
                  list="rider-vehicle-model-options"
                  className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
                />
                <datalist id="rider-vehicle-model-options">
                  {modelOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] font-medium mb-1">
                  Registration No.
                </label>
                <input
                  type="text"
                  required
                  minLength={4}
                  value={regNumber}
                  onChange={(e) => setRegNumber(e.target.value)}
                  maxLength={24}
                  className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)] font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] font-medium mb-1">Year</label>
                <input
                  type="number"
                  required
                  min={1980}
                  max={2030}
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)] font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] font-medium mb-1">Odometer (km)</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={odometer}
                  onChange={(e) => setOdometer(Number(e.target.value))}
                  className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)] font-mono-num"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full h-11 rounded-xl bg-[var(--success)] text-xs font-bold text-white"
                >
                  {editingVehicleId ? 'Save Changes' : 'Save Vehicle'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 gap-4">
            {vehicles.map((v) => (
              <div
                key={v.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)]/10 text-[var(--primary)]">
                    <Bike className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold text-[var(--text-primary)] truncate">
                      {v.brand} {v.model}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] font-mono-num truncate">
                      {v.regNumber} · {v.year} · {v.odometer.toLocaleString('en-IN')} km
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {v.isPrimary ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--success)]">
                      <Check className="w-4 h-4" /> Primary
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPrimaryVehicle(v.id)}
                      className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] min-h-[38px]"
                    >
                      Set Primary
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startEditVehicle(v)}
                    aria-label={`Edit ${v.brand} ${v.model}`}
                    className="h-9 w-9 flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:text-[var(--primary)]"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteVehicle(v.id)}
                    disabled={vehicles.length <= 1}
                    title={vehicles.length <= 1 ? 'At least one vehicle must remain registered' : 'Delete vehicle'}
                    aria-label={`Delete ${v.brand} ${v.model}`}
                    className="h-9 w-9 flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:text-[var(--danger)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
