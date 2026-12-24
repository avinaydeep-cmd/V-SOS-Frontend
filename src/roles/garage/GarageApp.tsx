import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Plus,
  Power,
  ShoppingBag,
  User,
  UserCheck,
  UserPlus,
  Users,
  Wrench,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { HYDERABAD_AREAS } from '../../data/seedData';
import { RequestedSpare, SOSStatus } from '../../types/bikesos';
import { MobileAppShell, MobileNavItem } from '../../components/mobile/MobileAppShell';
import { ThemeSwitcherControl } from '../../components/mobile/ThemeSwitcherControl';
import { HyderabadMap } from '../../components/maps/HyderabadMap';
import { BranchCapacitySettings } from '../../components/partner/BranchCapacitySettings';
import { BranchScheduleSettings } from '../../components/partner/BranchScheduleSettings';
import { BranchServiceCatalogSettings } from '../../components/partner/BranchServiceCatalogSettings';
import { BranchSpareInventorySettings } from '../../components/partner/BranchSpareInventorySettings';

type GarageTab = 'dashboard' | 'sos' | 'bookings' | 'customers' | 'profile';
type GarageProfileSub = 'mechanics' | 'services' | 'spares' | 'subscription' | 'register' | 'settings';
const DEMO_PLAN_IDS: Record<string, string> = {
  GARAGE_LAUNCH_49_MO: 'garage_launch_49',
  GARAGE_STD_499_MO: 'garage_monthly_499',
  GARAGE_PRO_4999_YR: 'garage_yearly_4999',
};

export const GarageApp: React.FC = () => {
  const {
    demoMode,
    outlets,
    activeGarageId,
    setActiveGarageId,
    toggleGarageSOS,
    updateOutlet,
    createOutletService,
    updateOutletService,
    saveOutletSchedule,
    saveOutletCapacity,
    saveOutletTemporaryPause,
    registerGarage,
    sosRequests,
    acceptSOSRequest,
    rejectSOSRequest,
    updateSOSStatus,
    bookings,
    updateBookingStatus,
    respondToBookingSpares,
    mechanics,
    addMechanic,
    updateMechanic,
    invoices,
    subscriptionPlans,
    purchaseOutletSubscription,
    complaints,
    logout,
  } = useAppState();

  const garages = outlets.filter((o) => o.type === 'garage');
  const garage = garages.find((g) => g.id === activeGarageId) || garages[0];

  const [tab, setTab] = useState<GarageTab>('dashboard');
  const [profileSub, setProfileSub] = useState<GarageProfileSub>('mechanics');
  const [selectedMechForSOS, setSelectedMechForSOS] = useState('');
  const [newMechName, setNewMechName] = useState('');
  const [newMechPhone, setNewMechPhone] = useState('');
  const [newMechSkill, setNewMechSkill] = useState('General & Roadside Repair');
  const [mechanicSaving, setMechanicSaving] = useState(false);
  const [mechanicError, setMechanicError] = useState<string | null>(null);
  const [subscriptionSavingCode, setSubscriptionSavingCode] = useState<string | null>(null);
  const [pauseSaving, setPauseSaving] = useState(false);
  const [pauseError, setPauseError] = useState<string | null>(null);
  const [spareEtaDrafts, setSpareEtaDrafts] = useState<Record<string, string>>({});

  const [regName, setRegName] = useState('');
  const [regOwner, setRegOwner] = useState('');
  const [regPhone, setRegPhone] = useState('+91 98480 ');
  const [regArea, setRegArea] = useState('Kondapur');
  const [regAddress, setRegAddress] = useState('');
  const [regDone, setRegDone] = useState(false);

  if (!garage) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex items-center justify-center p-6">
        <div className="max-w-sm w-full rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center space-y-4 shadow-sm">
          <Wrench className="w-8 h-8 text-[var(--primary)] mx-auto" />
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
            No Garage Branch Linked
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            No active garage partner branch is currently assigned to this account.
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full h-11 rounded-xl bg-[var(--primary)] text-xs font-bold text-white"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const garageMechs = mechanics.filter((m) => m.outletId === garage.id);
  const incomingSOS = sosRequests.filter(
    (s) => s.status === 'offered' && s.currentGarageId === garage.id
  );
  const activeSOS = sosRequests.filter(
    (s) =>
      s.currentGarageId === garage.id &&
      ['accepted', 'en_route', 'arrived', 'inspecting', 'repair_possible', 'towing_required'].includes(s.status)
  );
  const completedSOS = sosRequests.filter(
    (s) => s.currentGarageId === garage.id && ['repair_completed', 'unable_to_service'].includes(s.status)
  );
  const garageBookings = bookings.filter((b) => b.outletId === garage.id);
  const garageComplaints = complaints.filter((c) => c.outletId === garage.id);
  const garageInvoices = invoices.filter((inv) => inv.outletId === garage.id);

  const handleSpareReply = (
    bookingId: string,
    idx: number,
    response: RequestedSpare['response']
  ) => {
    if (response !== 'pending') {
      respondToBookingSpares(bookingId, idx, response, response === 'ordered' ? spareEtaDrafts[`${bookingId}:${idx}`] : undefined);
    }
  };

  const handleRegisterGarage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim()) return;
    registerGarage({
      name: regName.trim(),
      ownerName: regOwner.trim() || 'Partner Owner',
      phone: regPhone.trim(),
      area: regArea,
      address: regAddress.trim() || `Main Road, ${regArea}, Hyderabad`,
      supportedBrands: ['Honda', 'Hero', 'TVS', 'Bajaj', 'Royal Enfield'],
      servicesOffered: ['Puncture & Tyre', 'General Service', 'Battery Replacement', 'Oil Change'],
    });
    setRegDone(true);
    setRegName('');
  };

  const navItems: MobileNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    {
      id: 'sos',
      label: 'SOS',
      icon: AlertTriangle,
      badge: incomingSOS.length + activeSOS.length || undefined,
    },
    { id: 'bookings', label: 'Bookings', icon: Calendar, badge: garageBookings.filter((b) => b.status === 'pending').length || undefined },
    { id: 'customers', label: 'Customers', icon: UserCheck },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const renderIncomingAndActiveSOS = () => (
    <div className="space-y-4">
      {incomingSOS.map((sos) => (
        <div
          key={sos.id}
          className="rounded-3xl border-2 border-[var(--primary)] bg-[var(--surface)] p-4 sm:p-5 space-y-4 shadow-lg"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider">
                Incoming SOS · Attempt #{sos.attemptNumber}
              </span>
              <h3 className="font-display text-lg font-bold text-[var(--text-primary)] mt-0.5">
                {sos.riderName} — {sos.vehicleLabel}
              </h3>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono-num text-2xl font-bold text-[var(--primary)]">
                {sos.countdownSeconds}s
              </div>
              <div className="text-[10px] text-[var(--text-secondary)]">
                {sos.countdownSeconds > 0 ? 'Respond now' : 'Offer expired · updating'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-6 space-y-3 text-xs">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3.5 space-y-1.5">
                <div>
                  <strong className="text-[var(--text-primary)]">Location:</strong> {sos.address}
                </div>
                <div>
                  <strong className="text-[var(--text-primary)]">Issue:</strong> {sos.issueSummary}
                </div>
                <div className="font-mono-num">
                  <strong className="text-[var(--text-primary)]">Distance:</strong> {sos.garageDistanceKm} km ·{' '}
                  <strong className="text-[var(--success)]">Fee: ₹{sos.totalGarageFee}</strong> (₹250 + ₹{sos.extraKmFee} extra)
                </div>
              </div>

              <div>
                <label className="block text-[var(--text-secondary)] font-medium mb-1">
                  Assign Mechanic
                </label>
                <select
                  value={selectedMechForSOS || garageMechs[0]?.id || ''}
                  onChange={(e) => setSelectedMechForSOS(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)]"
                >
                  {garageMechs.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.status}) — {m.skill}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={sos.countdownSeconds <= 0}
                  onClick={() =>
                    acceptSOSRequest(sos.id, garage.id, selectedMechForSOS || garageMechs[0]?.id)
                  }
                  className="h-12 rounded-xl bg-[var(--success)] text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Accept &amp; Dispatch
                </button>
                <button
                  type="button"
                  disabled={sos.countdownSeconds <= 0}
                  onClick={() => rejectSOSRequest(sos.id, garage.id, 'Rejected by garage partner')}
                  className="h-12 rounded-xl border border-[var(--danger)]/45 bg-[var(--danger)]/10 text-xs font-semibold text-[var(--danger)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Decline (Skip)
                </button>
              </div>
            </div>

            <div className="md:col-span-6">
              <HyderabadMap activeSOS={sos} outlets={[garage]} className="h-48" />
            </div>
          </div>
        </div>
      ))}

      {activeSOS.map((sos) => (
        <div
          key={sos.id}
          className="rounded-2xl border border-[var(--success)]/50 bg-[var(--surface)] p-4 sm:p-5 shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-mono-num text-[var(--success)] font-bold uppercase">
                {sos.id} · {sos.status.replace(/_/g, ' ')}
              </div>
              <h4 className="font-display text-lg font-bold text-[var(--text-primary)]">
                {sos.riderName} · {sos.vehicleLabel}
              </h4>
              <p className="text-xs text-[var(--text-secondary)]">
                Mechanic: <strong className="text-[var(--text-primary)]">{sos.assignedMechanicName}</strong> · {sos.address}
              </p>
            </div>
            <div className="text-right font-mono-num">
              <div className="text-base font-bold text-[var(--text-primary)]">₹{sos.totalGarageFee}</div>
              <div className="text-[11px] text-[var(--text-secondary)]">Direct Fee</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { st: 'en_route', label: 'En Route' },
                { st: 'arrived', label: 'Arrived' },
                { st: 'inspecting', label: 'Inspecting' },
                { st: 'repair_possible', label: 'Repair Possible' },
                { st: 'towing_required', label: 'Towing Needed' },
                { st: 'repair_completed', label: 'Completed' },
                { st: 'unable_to_service', label: 'Unable (₹50 Refund)' },
              ] as { st: SOSStatus; label: string }[]
            ).map((btn) => (
              <button
                key={btn.st}
                type="button"
                onClick={() => updateSOSStatus(sos.id, btn.st)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold min-h-[40px] transition-colors ${
                  sos.status === btn.st
                    ? 'bg-[var(--primary)] text-white'
                    : btn.st === 'repair_completed'
                    ? 'bg-[var(--success)] text-white'
                    : btn.st === 'unable_to_service'
                    ? 'border border-[var(--danger)]/45 text-[var(--danger)]'
                    : 'border border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-primary)]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      ))}

      {completedSOS.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">Completed SOS History</h3>
          {completedSOS.map((sos) => (
            <article key={sos.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-2">
              <div className="flex flex-wrap justify-between gap-2">
                <div>
                  <div className="text-xs font-mono-num font-bold uppercase text-[var(--success)]">
                    {sos.id} · {sos.status.replace(/_/g, ' ')}
                  </div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    {sos.riderName} · {sos.vehicleLabel}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Mechanic: {sos.assignedMechanicName || 'Not assigned'} · {sos.issueSummary}
                  </div>
                </div>
                <div className="text-xs text-[var(--text-secondary)]">{sos.address}</div>
              </div>
              {sos.timeline.length > 0 && (
                <div className="border-t border-[var(--border)] pt-2 space-y-1">
                  {sos.timeline.map((event, index) => (
                    <div key={`${sos.id}-${index}`} className="flex gap-2 text-[11px]">
                      <span className="shrink-0 font-mono-num text-[var(--text-secondary)]">{event.time}</span>
                      <span className="font-medium text-[var(--text-primary)]">{event.label}</span>
                      {event.detail && <span className="text-[var(--text-secondary)]">· {event.detail}</span>}
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}
        </section>
      )}
    </div>
  );

  return (
    <MobileAppShell
      title={garage.name}
      subtitle={`Garage Partner · ${garage.area}`}
      navItems={navItems}
      activeTab={tab}
      onTabChange={(t) => {
        setTab(t as GarageTab);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}
    >
      <div className="px-3.5 sm:px-5 py-4 space-y-5">
        {/* Prominent 24/7 SOS Status Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
          <div>
            <div className="flex items-center gap-2 text-xs">
              <span
                className={`font-bold ${
                  garage.verificationStatus === 'approved'
                    ? 'text-[var(--success)]'
                    : 'text-[var(--warning)]'
                }`}
              >
                {garage.verificationStatus.toUpperCase()}
              </span>
              <span className="text-[var(--text-secondary)]">·</span>
              <span className="font-mono-num text-[var(--text-secondary)]">
                {garage.rating.toFixed(1)}★ ({garage.reviewCount})
              </span>
            </div>
            <div className="text-xs text-[var(--text-secondary)] mt-0.5">
              {garage.verificationStatus !== 'approved'
                ? 'Requires Admin approval before accepting SOS requests.'
                : garage.sosEnabled
                ? 'Online · Nearest riders see you for 24/7 SOS dispatch.'
                : 'Offline · Excluded from SOS dispatch until turned ON.'}
            </div>
          </div>

          <button
            type="button"
            disabled={garage.verificationStatus !== 'approved'}
            onClick={() => toggleGarageSOS(garage.id)}
            className={`flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold min-h-[46px] transition-colors disabled:opacity-45 shrink-0 ${
              garage.sosEnabled
                ? 'bg-[var(--success)] text-white shadow-sm'
                : 'bg-[var(--surface-secondary)] border border-[var(--border)] text-[var(--text-secondary)]'
            }`}
          >
            <Power className="w-4 h-4" />
            <span>{garage.sosEnabled ? '24/7 SOS ON' : '24/7 SOS OFF'}</span>
          </button>
        </div>

        {/* DASHBOARD TAB */}
        {tab === 'dashboard' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                {
                  label: 'Incoming SOS',
                  value: incomingSOS.length,
                  accent: incomingSOS.length > 0 ? 'text-[var(--primary)]' : 'text-[var(--text-primary)]',
                },
                { label: 'Active SOS', value: activeSOS.length, accent: 'text-[var(--success)]' },
                { label: 'Bookings', value: garageBookings.length, accent: 'text-[var(--text-primary)]' },
                { label: 'Completed SOS', value: completedSOS.length, accent: 'text-[var(--warning)]' },
              ].map((k) => (
                <div
                  key={k.label}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
                >
                  <div className="text-xs text-[var(--text-secondary)]">{k.label}</div>
                  <div className={`font-mono-num text-2xl font-bold mt-1 ${k.accent}`}>{k.value}</div>
                </div>
              ))}
            </div>

            {(incomingSOS.length > 0 || activeSOS.length > 0) && renderIncomingAndActiveSOS()}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setTab('bookings')}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left shadow-sm"
              >
                <div className="text-xs font-semibold text-[var(--primary)]">Service Bookings</div>
                <div className="font-display text-base font-bold text-[var(--text-primary)] mt-1">
                  {garageBookings.filter((b) => b.status === 'pending').length} Pending Confirmations
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Respond to rider spare-parts questions and accept time slots.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setProfileSub('mechanics');
                  setTab('profile');
                }}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left shadow-sm"
              >
                <div className="text-xs font-semibold text-[var(--success)]">Workshop Roster</div>
                <div className="font-display text-base font-bold text-[var(--text-primary)] mt-1">
                  {garageMechs.filter((m) => m.status === 'available').length} of {garageMechs.length} Mechanics Free
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Manage mechanic availability, subscription plan ({garage.subscriptionPlan.replace(/_/g, ' ')}), or new outlet registration.
                </p>
              </button>
            </div>
          </div>
        )}

        {/* SOS TAB */}
        {tab === 'sos' && (
          <div className="space-y-4">
            {renderIncomingAndActiveSOS()}
            {incomingSOS.length === 0 && activeSOS.length === 0 && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center space-y-2 shadow-sm">
                <Wrench className="w-8 h-8 text-[var(--success)] mx-auto" />
                <div className="font-display text-base font-bold text-[var(--text-primary)]">
                  {garage.sosEnabled ? 'Waiting for Nearby SOS Requests' : 'SOS Mode is Currently OFF'}
                </div>
                <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
                  {garage.sosEnabled
                    ? `When a rider presses SOS near ${garage.area}, the 30-second dispatch alert appears here.`
                    : 'Turn ON 24/7 SOS above to receive emergency breakdown requests.'}
                </p>
              </div>
            )}
          </div>
        )}

        {/* BOOKINGS TAB */}
        {tab === 'bookings' && (
          <div className="space-y-3">
            {garageBookings.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-xs text-[var(--text-secondary)]">
                No service bookings for {garage.name} yet.
              </div>
            ) : (
              garageBookings.map((bk) => (
                <div
                  key={bk.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-mono-num text-[var(--text-secondary)]">
                        {bk.id} · {bk.date} at {bk.timeSlot}
                      </div>
                      <h4 className="font-display text-base font-bold text-[var(--text-primary)]">
                        {bk.riderName} — {bk.vehicleLabel}
                      </h4>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {bk.serviceType} · {bk.problemDescription}
                      </p>
                    </div>
                    <span className="font-mono-num text-xs font-bold uppercase text-[var(--success)]">
                      {bk.status.replace(/_/g, ' ')}
                    </span>
                  </div>

                  {bk.sparesRequested.length > 0 && (
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 space-y-2">
                      <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Respond to Rider Spare Parts Question
                      </div>
                      {bk.sparesRequested.map((sp, i) => (
                        <div key={i} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-[var(--text-primary)] font-medium">{sp.partName}</span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {(['in_stock', 'ordered', 'not_available'] as const).map((resp) => (
                              <button
                                key={resp}
                                type="button"
                                onClick={() => handleSpareReply(bk.id, i, resp)}
                                disabled={['waiting_for_approval', 'quality_check', 'ready', 'completed', 'declined', 'cancelled'].includes(bk.status)}
                                className={`rounded-xl px-2.5 py-1.5 text-[11px] font-semibold min-h-[34px] ${
                                  sp.response === resp
                                    ? 'bg-[var(--success)] text-white'
                                    : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] disabled:opacity-45'
                                }`}
                              >
                                {resp === 'in_stock' ? 'In Stock' : resp === 'ordered' ? 'Order' : 'N/A'}
                              </button>
                            ))}
                            <label className="flex items-center gap-1 text-[var(--text-secondary)]">
                              ETA
                              <input
                                type="date"
                                min={new Date().toISOString().slice(0, 10)}
                                value={spareEtaDrafts[`${bk.id}:${i}`] ?? sp.expectedDate ?? ''}
                                onChange={(event) =>
                                  setSpareEtaDrafts((drafts) => ({
                                    ...drafts,
                                    [`${bk.id}:${i}`]: event.target.value,
                                  }))
                                }
                                disabled={['waiting_for_approval', 'quality_check', 'ready', 'completed', 'declined', 'cancelled'].includes(bk.status)}
                                className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-[var(--text-primary)] disabled:opacity-45"
                              />
                            </label>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border)]">
                    {bk.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => updateBookingStatus(bk.id, 'confirmed')}
                          className="rounded-xl bg-[var(--success)] px-4 py-2 text-xs font-bold text-white min-h-[42px]"
                        >
                          Accept Booking
                        </button>
                        <button
                          type="button"
                          onClick={() => updateBookingStatus(bk.id, 'declined')}
                          className="rounded-xl border border-[var(--danger)]/45 px-4 py-2 text-xs font-semibold text-[var(--danger)] min-h-[42px]"
                        >
                          Decline
                        </button>
                      </>
                    )}
                    {bk.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => updateBookingStatus(bk.id, 'inspection')}
                        className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white min-h-[42px]"
                      >
                        Start Inspection
                      </button>
                    )}
                    {bk.status === 'inspection' && (
                      <button
                        type="button"
                        onClick={() => updateBookingStatus(bk.id, 'in_progress')}
                        className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white min-h-[42px]"
                      >
                        Start Repair
                      </button>
                    )}
                    {bk.status === 'in_progress' && (
                      <button
                        type="button"
                        onClick={() => updateBookingStatus(bk.id, 'quality_check')}
                        className="rounded-xl bg-[var(--success)] px-4 py-2 text-xs font-bold text-white min-h-[42px]"
                      >
                        Submit for Quality Check
                      </button>
                    )}
                    {bk.status === 'quality_check' && (
                      <button
                        type="button"
                        onClick={() => updateBookingStatus(bk.id, 'ready')}
                        className="rounded-xl bg-[var(--success)] px-4 py-2 text-xs font-bold text-white min-h-[42px]"
                      >
                        Pass Quality Check
                      </button>
                    )}
                    {bk.status === 'ready' && (
                      <button
                        type="button"
                        onClick={() => updateBookingStatus(bk.id, 'completed')}
                        className="rounded-xl bg-[var(--success)] px-4 py-2 text-xs font-bold text-white min-h-[42px]"
                      >
                        Complete Handover
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* CUSTOMERS TAB */}
        {tab === 'customers' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3">
              <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                Customers Due for 90-Day / 3,000 km Service
              </h3>
              <div className="space-y-2 text-xs">
                {[
                  { name: 'Ananya Reddy', bike: 'Honda Activa 6G', due: 'Due Now (11,420 km)' },
                  { name: 'Deepika Nair', bike: 'Honda Activa 6G', due: 'Due in 6 days' },
                  { name: 'Sandeep Kumar', bike: 'Bajaj Pulsar 150', due: 'Overdue by 180 km' },
                ].map((c) => (
                  <div
                    key={c.name}
                    className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 py-3"
                  >
                    <div>
                      <div className="font-bold text-[var(--text-primary)]">{c.name}</div>
                      <div className="text-[var(--text-secondary)]">{c.bike}</div>
                    </div>
                    <span className="text-[var(--warning)] font-bold">{c.due}</span>
                  </div>
                ))}
              </div>
              {garageComplaints.length > 0 && (
                <div className="pt-2 border-t border-[var(--border)] text-xs font-semibold text-[var(--danger)]">
                  Active Quality Complaints: {garageComplaints.length} (Free rework policy applies)
                </div>
              )}
            </div>
          </div>
        )}

        {/* PROFILE TAB (Mechanics, Services, Subscription, Register, Settings) */}
        {tab === 'profile' && (
          <div className="space-y-4">
            <div className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-sm">
              {[
                { id: 'mechanics', label: `Mechanics (${garageMechs.length})`, icon: Users },
                { id: 'services', label: 'Services', icon: Wrench },
                { id: 'spares', label: 'Spare Stock', icon: ShoppingBag },
                { id: 'subscription', label: 'Subscription', icon: CreditCard },
                { id: 'register', label: 'Register New', icon: UserPlus },
                { id: 'settings', label: 'Settings', icon: Wrench },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setProfileSub(s.id as GarageProfileSub)}
                  className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap min-h-[40px] ${
                    profileSub === s.id
                      ? 'bg-[var(--primary)] text-white'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {profileSub === 'services' && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
                <BranchServiceCatalogSettings
                  services={garage.serviceCatalog || []}
                  onCreate={(service) => createOutletService(garage.id, service)}
                  onUpdate={(serviceId, patch) =>
                    updateOutletService(garage.id, serviceId, patch)
                  }
                />
              </div>
            )}

            {profileSub === 'spares' && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
                {demoMode ? (
                  <p className="text-xs text-[var(--text-secondary)]">Live inventory management is available after signing in to a partner account.</p>
                ) : (
                  <BranchSpareInventorySettings branchId={garage.id} branchType="GARAGE" />
                )}
              </div>
            )}

            {profileSub === 'mechanics' && (
              <div className="space-y-4">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newMechName.trim() || !newMechPhone.trim() || mechanicSaving) return;
                    setMechanicSaving(true);
                    setMechanicError(null);
                    try {
                      await addMechanic({
                        outletId: garage.id,
                        name: newMechName.trim(),
                        phone: newMechPhone.trim(),
                        skill: newMechSkill,
                        status: 'available',
                      });
                      setNewMechName('');
                      setNewMechPhone('');
                    } catch (error) {
                      setMechanicError(error instanceof Error ? error.message : 'Unable to add mechanic.');
                    } finally {
                      setMechanicSaving(false);
                    }
                  }}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs"
                >
                  <input
                    type="text"
                    required
                    value={newMechName}
                    onChange={(e) => setNewMechName(e.target.value)}
                    placeholder="Mechanic Name"
                    className="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
                  />
                  <input
                    type="tel"
                    required
                    value={newMechPhone}
                    onChange={(e) => setNewMechPhone(e.target.value)}
                    placeholder="Mechanic mobile number"
                    className="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)] font-mono-num"
                  />
                  <input
                    type="text"
                    value={newMechSkill}
                    onChange={(e) => setNewMechSkill(e.target.value)}
                    placeholder="Skill Specialty"
                    className="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
                  />
                  <button
                    type="submit"
                    disabled={mechanicSaving}
                    className="h-11 inline-flex items-center justify-center gap-1 rounded-xl bg-[var(--primary)] font-bold text-white"
                  >
                    <Plus className="w-4 h-4" /> {mechanicSaving ? 'Saving...' : 'Add Mechanic'}
                  </button>
                  {mechanicError && (
                    <p role="alert" className="sm:col-span-4 text-xs text-[var(--danger)]">
                      {mechanicError}
                    </p>
                  )}
                </form>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {garageMechs.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="font-display text-base font-bold text-[var(--text-primary)]">
                          {m.name}
                        </h4>
                        <button
                          type="button"
                          onClick={async () => {
                            setMechanicError(null);
                            try {
                              await updateMechanic(m.id, {
                              status: m.status === 'available' ? 'busy' : 'available',
                              });
                            } catch (error) {
                              setMechanicError(error instanceof Error ? error.message : 'Unable to update mechanic.');
                            }
                          }}
                          className={`rounded-xl px-2.5 py-1 text-[11px] font-bold min-h-[32px] ${
                            m.status === 'available'
                              ? 'bg-[var(--success)]/12 text-[var(--success)]'
                              : 'bg-[var(--warning)]/15 text-[var(--warning)]'
                          }`}
                        >
                          {m.status.toUpperCase()}
                        </button>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">{m.skill}</p>
                      <p className="text-xs font-mono-num text-[var(--text-secondary)]">
                        {m.phone} · {m.completedJobsCount} completed jobs
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {profileSub === 'subscription' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {subscriptionPlans
                    .filter((plan) => plan.ownerType === 'GARAGE_BRANCH')
                    .map((plan) => {
                    const isCurrent =
                      garage.subscriptionPlanCode === plan.code || garage.subscriptionPlan === DEMO_PLAN_IDS[plan.code];
                    return (
                      <div
                        key={plan.code}
                        className={`rounded-2xl border p-5 shadow-sm flex flex-col justify-between bg-[var(--surface)] ${
                          isCurrent ? 'border-[var(--success)]' : 'border-[var(--border)]'
                        }`}
                      >
                        <div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            {plan.cadence === 'YEARLY' ? 'Yearly' : 'Monthly'} Plan
                          </div>
                          <h4 className="font-display text-lg font-bold text-[var(--text-primary)] mt-0.5">
                            {plan.name}
                          </h4>
                          <div className="font-mono-num text-2xl font-bold text-[var(--text-primary)] my-2">
                            ₹{plan.priceInr.toLocaleString('en-IN')}
                            <span className="text-xs font-normal text-[var(--text-secondary)]">
                              /{plan.cadence === 'YEARLY' ? 'yr' : 'mo'}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--text-secondary)] mb-4">{plan.description}</p>
                        </div>
                        <button
                          type="button"
                          disabled={subscriptionSavingCode !== null}
                          onClick={() => {
                            setSubscriptionSavingCode(plan.code);
                            void purchaseOutletSubscription(garage.id, plan).finally(() =>
                              setSubscriptionSavingCode(null)
                            );
                          }}
                          className={`w-full h-11 rounded-xl text-xs font-bold ${
                            isCurrent
                              ? 'bg-[var(--success)]/12 text-[var(--success)] border border-[var(--success)]/35'
                              : 'bg-[var(--primary)] text-white'
                          }`}
                        >
                          {subscriptionSavingCode === plan.code
                            ? 'Opening secure checkout…'
                            : isCurrent
                              ? `Renew Current Plan · ${garage.renewalDate || ''}`
                              : 'Purchase / Switch Plan'}
                        </button>
                      </div>
                    );
                  })}
                </div>
                {subscriptionPlans.every((plan) => plan.ownerType !== 'GARAGE_BRANCH') && (
                  <p className="text-xs text-[var(--text-secondary)]">Subscription plans are currently unavailable.</p>
                )}

                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
                  <h4 className="font-display text-sm font-bold text-[var(--text-primary)] mb-3">
                    Payment History
                  </h4>
                  <div className="space-y-2 text-xs">
                    {garageInvoices.length === 0 && (
                      <p className="text-[var(--text-secondary)]">No subscription invoices yet.</p>
                    )}
                    {garageInvoices.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-2.5"
                      >
                        <div>
                          <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                            {inv.id}
                          </span>{' '}
                          · {inv.planName} · {inv.date}
                        </div>
                        <div className="font-mono-num font-bold text-[var(--success)]">
                          ₹{inv.amount.toLocaleString('en-IN')} · {inv.status.toUpperCase()} · renews {inv.renewalDate}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {profileSub === 'register' && (
              <form
                onSubmit={handleRegisterGarage}
                className="max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-4"
              >
                <div>
                  <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                    Garage Partner Registration
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Requires BIKE SOS Admin verification before activating 24/7 SOS dispatch. Subscription pricing is loaded from the server.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Garage Business Name"
                    className="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
                  />
                  <input
                    type="text"
                    required
                    value={regOwner}
                    onChange={(e) => setRegOwner(e.target.value)}
                    placeholder="Owner Full Name"
                    className="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
                  />
                  <input
                    type="tel"
                    required
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="Mobile Number"
                    className="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)] font-mono-num"
                  />
                  <select
                    value={regArea}
                    onChange={(e) => setRegArea(e.target.value)}
                    className="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
                  >
                    {HYDERABAD_AREAS.map((a) => (
                      <option key={a.name} value={a.name}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  value={regAddress}
                  onChange={(e) => setRegAddress(e.target.value)}
                  placeholder="Full Workshop Street Address"
                  className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)]"
                />
                <button
                  type="submit"
                  className="w-full h-12 rounded-xl bg-[var(--primary)] text-xs font-bold text-white"
                >
                  Submit Application for Admin Verification
                </button>
                {regDone && (
                  <div className="rounded-xl bg-[var(--success)]/12 border border-[var(--success)]/35 p-3 text-xs font-medium text-[var(--success)] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Application submitted! Pending Super Admin approval.</span>
                  </div>
                )}
              </form>
            )}

            {profileSub === 'settings' && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-4">
                {demoMode && (
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Preview Active Garage Outlet
                    </label>
                    <select
                      value={garage.id}
                      onChange={(e) => setActiveGarageId(e.target.value)}
                      className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs font-semibold text-[var(--text-primary)]"
                    >
                      {garages.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name} ({g.area})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <BranchScheduleSettings
                  workingHours={garage.workingHours}
                  slotIntervalMins={garage.slotIntervalMins}
                  onSave={(workingHours, slotIntervalMins) =>
                    saveOutletSchedule(garage.id, workingHours, slotIntervalMins)
                  }
                />

                <BranchCapacitySettings
                  capacityPerSlot={garage.capacityPerSlot}
                  maxCapacity={10}
                  onSave={(slotsPerWindow) => saveOutletCapacity(garage.id, slotsPerWindow)}
                />

                <label className="flex items-center gap-2.5 text-xs text-[var(--text-primary)] cursor-pointer min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={Boolean(garage.temporaryPause)}
                    disabled={pauseSaving}
                    onChange={async (e) => {
                      setPauseSaving(true);
                      setPauseError(null);
                      try {
                        await saveOutletTemporaryPause(garage.id, e.target.checked);
                      } catch (error) {
                        setPauseError(
                          error instanceof Error ? error.message : 'Unable to update garage availability.'
                        );
                      } finally {
                        setPauseSaving(false);
                      }
                    }}
                    className="accent-[#D92732] w-4 h-4"
                  />
                  <span>Temporarily pause new bookings and SOS dispatches</span>
                </label>
                {pauseError && <p role="alert" className="text-xs text-[var(--danger)]">{pauseError}</p>}

                <div className="pt-2 border-t border-[var(--border)] space-y-2">
                  <div className="text-xs font-semibold text-[var(--text-primary)]">App Theme</div>
                  <ThemeSwitcherControl />
                </div>

                <button
                  type="button"
                  onClick={logout}
                  className="w-full h-11 flex items-center justify-center gap-2 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 text-xs font-bold text-[var(--danger)]"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </MobileAppShell>
  );
};
