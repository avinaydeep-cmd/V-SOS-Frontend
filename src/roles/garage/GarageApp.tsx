import React, { useMemo, useState } from 'react';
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
import { DesktopSidebarShell, DesktopNavGroup } from '../../components/desktop/DesktopSidebarShell';
import { AdminViewMode, DataCollectionToolbar, PaginationBar, usePagination } from '../../components/common/DataTableControls';
import { ThemeSwitcherControl } from '../../components/mobile/ThemeSwitcherControl';
import { HyderabadMap } from '../../components/maps/HyderabadMap';
import { BranchCapacitySettings } from '../../components/partner/BranchCapacitySettings';
import { BranchScheduleSettings } from '../../components/partner/BranchScheduleSettings';
import { BranchServiceCatalogSettings } from '../../components/partner/BranchServiceCatalogSettings';
import { BranchSpareInventorySettings } from '../../components/partner/BranchSpareInventorySettings';
import { buildSerialLookup, formatOrgSerial } from '../../utils/serial';

type GarageSection =
  | 'dashboard'
  | 'sos'
  | 'bookings'
  | 'customers'
  | 'mechanics'
  | 'services'
  | 'spares'
  | 'subscription'
  | 'register'
  | 'settings';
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

  const [section, setSection] = useState<GarageSection>('dashboard');
  const [selectedMechForSOS, setSelectedMechForSOS] = useState('');
  const [newMechName, setNewMechName] = useState('');
  const [newMechPhone, setNewMechPhone] = useState('');
  const [newMechSkill, setNewMechSkill] = useState('General & Roadside Repair');
  const [mechanicSaving, setMechanicSaving] = useState(false);
  const [mechanicError, setMechanicError] = useState<string | null>(null);
  const [subscriptionSavingCode, setSubscriptionSavingCode] = useState<string | null>(null);
  const [subscriptionNotice, setSubscriptionNotice] = useState<string | null>(null);
  const [subscriptionError, setSubscriptionError] = useState<string | null>(null);
  const [pauseSaving, setPauseSaving] = useState(false);
  const [pauseError, setPauseError] = useState<string | null>(null);
  const [spareEtaDrafts, setSpareEtaDrafts] = useState<Record<string, string>>({});

  const [regName, setRegName] = useState('');
  const [regOwner, setRegOwner] = useState('');
  const [regPhone, setRegPhone] = useState('+91 98480 ');
  const [regArea, setRegArea] = useState('Kondapur');
  const [regAddress, setRegAddress] = useState('');
  const [regDone, setRegDone] = useState(false);
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState('all');
  const [mechSearch, setMechSearch] = useState('');
  const [mechStatusFilter, setMechStatusFilter] = useState('all');
  const [customerSearch, setCustomerSearch] = useState('');
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [viewMode, setViewMode] = useState<AdminViewMode>('table');

  const safeGarageId = garage?.id || '';
  const sosSerials = useMemo(
    () => buildSerialLookup(sosRequests, 'SOS', (item) => item.code),
    [sosRequests]
  );
  const bookingSerials = useMemo(
    () => buildSerialLookup(bookings, 'BK', (item) => item.code),
    [bookings]
  );
  const invoiceSerials = useMemo(
    () => buildSerialLookup(invoices, 'INV', (item) => item.id),
    [invoices]
  );
  const mechSerials = useMemo(() => buildSerialLookup(mechanics, 'MEC'), [mechanics]);

  const garageMechs = useMemo(
    () => mechanics.filter((m) => m.outletId === safeGarageId),
    [mechanics, safeGarageId]
  );
  const filteredMechs = useMemo(() => {
    const q = mechSearch.trim().toLowerCase();
    return garageMechs.filter((m) => {
      if (mechStatusFilter !== 'all' && m.status !== mechStatusFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.skill.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        (mechSerials.get(m.id) || '').toLowerCase().includes(q)
      );
    });
  }, [garageMechs, mechSearch, mechStatusFilter, mechSerials]);
  const mechsPager = usePagination(filteredMechs, 9, [mechSearch, mechStatusFilter, safeGarageId]);

  const garageBookings = useMemo(
    () => bookings.filter((b) => b.outletId === safeGarageId),
    [bookings, safeGarageId]
  );
  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return garageBookings.filter((b) => {
      if (bookingStatusFilter !== 'all' && b.status !== bookingStatusFilter) return false;
      if (!q) return true;
      return (
        (bookingSerials.get(b.id) || '').toLowerCase().includes(q) ||
        b.riderName.toLowerCase().includes(q) ||
        b.vehicleLabel.toLowerCase().includes(q) ||
        b.serviceType.toLowerCase().includes(q)
      );
    });
  }, [garageBookings, bookingSearch, bookingStatusFilter, bookingSerials]);
  const bookingsPager = usePagination(filteredBookings, 10, [bookingSearch, bookingStatusFilter, safeGarageId]);

  const garageInvoices = useMemo(
    () => invoices.filter((inv) => inv.outletId === safeGarageId),
    [invoices, safeGarageId]
  );
  const filteredInvoices = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    if (!q) return garageInvoices;
    return garageInvoices.filter(
      (inv) =>
        (invoiceSerials.get(inv.id) || '').toLowerCase().includes(q) ||
        inv.planName.toLowerCase().includes(q) ||
        inv.date.toLowerCase().includes(q) ||
        inv.status.toLowerCase().includes(q)
    );
  }, [garageInvoices, invoiceSearch, invoiceSerials]);
  const invoicesPager = usePagination(filteredInvoices, 10, [invoiceSearch, safeGarageId]);

  const dueReminders = useMemo(() => {
    const seen = new Set<string>();
    const items: Array<{ id: string; serial: string; name: string; bike: string; due: string }> = [];
    for (const bk of garageBookings) {
      const key = `${bk.riderName}:${bk.vehicleLabel}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        id: bk.id,
        serial: bookingSerials.get(bk.id) || formatOrgSerial('BK', items.length + 1, bk.code),
        name: bk.riderName,
        bike: bk.vehicleLabel,
        due: bk.status === 'completed' ? `Last serviced ${bk.date}` : `Scheduled ${bk.date}`,
      });
    }
    return items;
  }, [garageBookings, bookingSerials]);
  const filteredDueReminders = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return dueReminders;
    return dueReminders.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.bike.toLowerCase().includes(q) ||
        c.serial.toLowerCase().includes(q)
    );
  }, [dueReminders, customerSearch]);
  const customersPager = usePagination(filteredDueReminders, 10, [customerSearch]);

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
  const garageComplaints = complaints.filter((c) => c.outletId === garage.id);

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

  const pendingBookingsCount = garageBookings.filter((b) => b.status === 'pending').length;
  const navGroups: DesktopNavGroup[] = [
    {
      label: 'Workshop Operations',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        {
          id: 'sos',
          label: 'Live SOS Dispatch',
          icon: AlertTriangle,
          badge: incomingSOS.length + activeSOS.length || undefined,
        },
        {
          id: 'bookings',
          label: 'Service Bookings',
          icon: Calendar,
          badge: pendingBookingsCount || undefined,
        },
        { id: 'customers', label: 'Customers & Reviews', icon: UserCheck },
      ],
    },
    {
      label: 'Workshop Setup',
      items: [
        { id: 'mechanics', label: `Mechanics (${garageMechs.length})`, icon: Users },
        { id: 'services', label: 'Service Catalog', icon: Wrench },
        { id: 'spares', label: 'Spare Inventory', icon: ShoppingBag },
        { id: 'subscription', label: 'Subscription & Billing', icon: CreditCard },
        { id: 'register', label: 'Register New Branch', icon: UserPlus },
        { id: 'settings', label: 'Schedule & Settings', icon: User },
      ],
    },
  ];

  const sectionMeta: Record<GarageSection, { title: string; subtitle: string }> = {
    dashboard: { title: `${garage.name} — Dashboard`, subtitle: `Garage Partner · ${garage.area}` },
    sos: { title: 'Live SOS Dispatch', subtitle: `${incomingSOS.length} incoming · ${activeSOS.length} active` },
    bookings: { title: 'Service Bookings', subtitle: `${pendingBookingsCount} pending confirmation` },
    customers: { title: 'Customers & Quality Feedback', subtitle: `${garage.reviewCount} reviews · ${garage.rating.toFixed(1)}★` },
    mechanics: { title: 'Workshop Mechanics', subtitle: `${garageMechs.filter((m) => m.status === 'available').length} of ${garageMechs.length} available` },
    services: { title: 'Service Catalog', subtitle: 'Manage workshop services, pricing, and duration' },
    spares: { title: 'Spare Parts Inventory', subtitle: 'Manage branch spare stock & rider holds' },
    subscription: { title: 'Subscription & Invoices', subtitle: `Current plan: ${garage.subscriptionPlan.replace(/_/g, ' ')}` },
    register: { title: 'Register New Branch', subtitle: 'Submit an additional workshop for Admin verification' },
    settings: { title: 'Schedule, Capacity & Settings', subtitle: 'Weekly operating hours, slot capacity & availability' },
  };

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
                Incoming SOS · {sosSerials.get(sos.id) || formatOrgSerial('SOS', 1, sos.code)} · Attempt #{sos.attemptNumber}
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
                {sosSerials.get(sos.id) || formatOrgSerial('SOS', 1, sos.code)} · {sos.status.replace(/_/g, ' ')}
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
                    {sosSerials.get(sos.id) || formatOrgSerial('SOS', 1, sos.code)} · {sos.status.replace(/_/g, ' ')}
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
    <DesktopSidebarShell
      portalName="Garage Console"
      title={sectionMeta[section].title}
      subtitle={sectionMeta[section].subtitle}
      navGroups={navGroups}
      activeId={section}
      onSelect={(id) => setSection(id as GarageSection)}
      sidebarContext={
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)]/70 p-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-[var(--text-primary)] truncate">{garage.name}</span>
            <span
              className={`shrink-0 font-bold ${
                garage.verificationStatus === 'approved'
                  ? 'text-[var(--success)]'
                  : 'text-[var(--warning)]'
              }`}
            >
              {garage.verificationStatus.toUpperCase()}
            </span>
          </div>
          <div className="text-[10px] text-[var(--text-secondary)] truncate">
            {garage.area} · {garage.rating.toFixed(1)}★ ({garage.reviewCount})
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Online availability */}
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
                ? 'Online · Eligible for nearby rider requests.'
                : 'Offline · Hidden from nearby rider searches and SOS dispatch.'}
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={garage.sosEnabled}
            disabled={garage.verificationStatus !== 'approved'}
            onClick={() => toggleGarageSOS(garage.id)}
            className={`inline-flex w-full sm:w-auto items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-xs font-bold min-h-[46px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] disabled:opacity-45 ${
              garage.sosEnabled
                ? 'bg-[var(--success)] text-white shadow-sm'
                : 'bg-[var(--surface-secondary)] border border-[var(--border)] text-[var(--text-secondary)]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Power className="w-4 h-4" />
              <span>{garage.sosEnabled ? 'Go offline' : 'Go online'}</span>
            </span>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                garage.sosEnabled ? 'bg-white/30' : 'bg-[var(--border)]'
              }`}
            >
              <span
                className={`absolute left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  garage.sosEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </button>
        </div>

        {/* DASHBOARD */}
        {section === 'dashboard' && (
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
                onClick={() => setSection('bookings')}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left shadow-sm hover:border-[var(--primary)]/40 transition-colors"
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
                onClick={() => setSection('mechanics')}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left shadow-sm hover:border-[var(--primary)]/40 transition-colors"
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

        {/* SOS */}
        {section === 'sos' && (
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
                    ? `When a rider requests help near ${garage.area}, a 60-second response alert appears here.`
                    : 'Go online to receive nearby service and SOS requests.'}
                </p>
              </div>
            )}
          </div>
        )}

        {/* BOOKINGS */}
        {section === 'bookings' && (
          <div className="space-y-3">
            <DataCollectionToolbar
              search={bookingSearch}
              onSearchChange={setBookingSearch}
              searchPlaceholder="Search serial no., rider, bike or service..."
              totalCount={garageBookings.length}
              filteredCount={filteredBookings.length}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              filters={[
                {
                  id: 'booking-status',
                  label: 'Status',
                  value: bookingStatusFilter,
                  onChange: setBookingStatusFilter,
                  options: [
                    { value: 'all', label: 'All statuses' },
                    { value: 'pending', label: 'Pending' },
                    { value: 'confirmed', label: 'Confirmed' },
                    { value: 'in_progress', label: 'In Progress' },
                    { value: 'completed', label: 'Completed' },
                  ],
                },
              ]}
            />
            {filteredBookings.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-xs text-[var(--text-secondary)]">
                {garageBookings.length === 0
                  ? `No service bookings for ${garage.name} yet.`
                  : 'No bookings match your search filters.'}
              </div>
            ) : viewMode === 'table' ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Serial No.</th>
                      <th className="px-4 py-3 font-semibold">Rider / Vehicle</th>
                      <th className="px-4 py-3 font-semibold">Service</th>
                      <th className="px-4 py-3 font-semibold">Slot</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {bookingsPager.pagedItems.map((bk) => (
                      <tr key={bk.id} className="hover:bg-[var(--surface-secondary)]/50">
                        <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)] whitespace-nowrap">
                          {bookingSerials.get(bk.id) || formatOrgSerial('BK', 1, bk.code)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[var(--text-primary)]">{bk.riderName}</div>
                          <div className="text-[var(--text-secondary)]">{bk.vehicleLabel}</div>
                        </td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">
                          <div>{bk.serviceType}</div>
                          {bk.sparesRequested.length > 0 && (
                            <div className="text-[11px] text-[var(--warning)]">
                              {bk.sparesRequested.length} spare req.
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono-num text-[var(--text-secondary)] whitespace-nowrap">
                          {bk.date} · {bk.timeSlot}
                        </td>
                        <td className="px-4 py-3 font-mono-num font-bold uppercase text-[var(--success)] whitespace-nowrap">
                          {bk.status.replace(/_/g, ' ')}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {bk.status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => updateBookingStatus(bk.id, 'confirmed')}
                                  className="rounded-lg bg-[var(--success)] px-2.5 py-1.5 text-[11px] font-bold text-white"
                                >
                                  Accept
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateBookingStatus(bk.id, 'declined')}
                                  className="rounded-lg border border-[var(--danger)]/45 px-2.5 py-1.5 text-[11px] font-semibold text-[var(--danger)]"
                                >
                                  Decline
                                </button>
                              </>
                            )}
                            {bk.status === 'confirmed' && (
                              <button
                                type="button"
                                onClick={() => updateBookingStatus(bk.id, 'inspection')}
                                className="rounded-lg bg-[var(--primary)] px-2.5 py-1.5 text-[11px] font-semibold text-white"
                              >
                                Start Inspection
                              </button>
                            )}
                            {bk.status === 'inspection' && (
                              <button
                                type="button"
                                onClick={() => updateBookingStatus(bk.id, 'in_progress')}
                                className="rounded-lg bg-[var(--primary)] px-2.5 py-1.5 text-[11px] font-semibold text-white"
                              >
                                Start Repair
                              </button>
                            )}
                            {bk.status === 'in_progress' && (
                              <button
                                type="button"
                                onClick={() => updateBookingStatus(bk.id, 'quality_check')}
                                className="rounded-lg bg-[var(--success)] px-2.5 py-1.5 text-[11px] font-bold text-white"
                              >
                                QC
                              </button>
                            )}
                            {bk.status === 'quality_check' && (
                              <button
                                type="button"
                                onClick={() => updateBookingStatus(bk.id, 'ready')}
                                className="rounded-lg bg-[var(--success)] px-2.5 py-1.5 text-[11px] font-bold text-white"
                              >
                                Pass QC
                              </button>
                            )}
                            {bk.status === 'ready' && (
                              <button
                                type="button"
                                onClick={() => updateBookingStatus(bk.id, 'completed')}
                                className="rounded-lg bg-[var(--success)] px-2.5 py-1.5 text-[11px] font-bold text-white"
                              >
                                Handover
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              bookingsPager.pagedItems.map((bk) => (
                <div
                  key={bk.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-mono-num text-[var(--text-secondary)]">
                        {bookingSerials.get(bk.id) || formatOrgSerial('BK', 1, bk.code)} · {bk.date} at {bk.timeSlot}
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
            <PaginationBar
              page={bookingsPager.page}
              pageSize={bookingsPager.pageSize}
              totalItems={bookingsPager.totalItems}
              onPageChange={bookingsPager.setPage}
              onPageSizeChange={bookingsPager.setPageSize}
            />
          </div>
        )}

        {/* CUSTOMERS */}
        {section === 'customers' && (
          <div className="space-y-4">
            <DataCollectionToolbar
              search={customerSearch}
              onSearchChange={setCustomerSearch}
              searchPlaceholder="Search rider serial, name, or vehicle..."
              totalCount={dueReminders.length}
              filteredCount={filteredDueReminders.length}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
            />
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3">
              <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                Customers Due for 90-Day / 3,000 km Service
              </h3>
              {viewMode === 'table' ? (
                <div className="rounded-xl border border-[var(--border)] overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Serial No.</th>
                        <th className="px-4 py-2.5 font-semibold">Customer</th>
                        <th className="px-4 py-2.5 font-semibold">Vehicle</th>
                        <th className="px-4 py-2.5 font-semibold text-right">Service Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {customersPager.pagedItems.map((c) => (
                        <tr key={c.id}>
                          <td className="px-4 py-2.5 font-mono-num font-bold text-[var(--primary)]">{c.serial}</td>
                          <td className="px-4 py-2.5 font-semibold text-[var(--text-primary)]">{c.name}</td>
                          <td className="px-4 py-2.5 text-[var(--text-secondary)]">{c.bike}</td>
                          <td className="px-4 py-2.5 text-right font-semibold text-[var(--warning)]">{c.due}</td>
                        </tr>
                      ))}
                      {customersPager.pagedItems.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-4 py-6 text-center text-[var(--text-secondary)]">
                            No customers found for this branch yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                  {customersPager.pagedItems.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 py-3"
                    >
                      <div>
                        <div className="font-mono-num text-[10px] font-bold text-[var(--primary)]">{c.serial}</div>
                        <div className="font-bold text-[var(--text-primary)]">{c.name}</div>
                        <div className="text-[var(--text-secondary)]">{c.bike}</div>
                      </div>
                      <span className="text-[var(--warning)] font-bold">{c.due}</span>
                    </div>
                  ))}
                </div>
              )}
              <PaginationBar
                compact
                page={customersPager.page}
                pageSize={customersPager.pageSize}
                totalItems={customersPager.totalItems}
                onPageChange={customersPager.setPage}
                onPageSizeChange={customersPager.setPageSize}
              />
              {garageComplaints.length > 0 && (
                <div className="pt-2 border-t border-[var(--border)] text-xs font-semibold text-[var(--danger)]">
                  Active Quality Complaints: {garageComplaints.length} (Free rework policy applies)
                </div>
              )}
            </div>
          </div>
        )}

            {section === 'services' && (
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

            {section === 'spares' && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
                {demoMode ? (
                  <p className="text-xs text-[var(--text-secondary)]">Live inventory management is available after signing in to a partner account.</p>
                ) : (
                  <BranchSpareInventorySettings branchId={garage.id} branchType="GARAGE" />
                )}
              </div>
            )}

            {section === 'mechanics' && (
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

                <DataCollectionToolbar
                  search={mechSearch}
                  onSearchChange={setMechSearch}
                  searchPlaceholder="Search mechanic serial, name, skill, or phone..."
                  totalCount={garageMechs.length}
                  filteredCount={filteredMechs.length}
                  viewMode={viewMode}
                  onViewModeChange={setViewMode}
                  filters={[
                    {
                      id: 'mech-status',
                      label: 'Status',
                      value: mechStatusFilter,
                      onChange: setMechStatusFilter,
                      options: [
                        { value: 'all', label: 'All statuses' },
                        { value: 'available', label: 'Available' },
                        { value: 'busy', label: 'Busy' },
                      ],
                    },
                  ]}
                />

                {viewMode === 'table' ? (
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Serial No.</th>
                          <th className="px-4 py-3 font-semibold">Name</th>
                          <th className="px-4 py-3 font-semibold">Skill</th>
                          <th className="px-4 py-3 font-semibold">Phone</th>
                          <th className="px-4 py-3 font-semibold text-right">Completed</th>
                          <th className="px-4 py-3 font-semibold text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)]">
                        {mechsPager.pagedItems.map((m) => (
                          <tr key={m.id}>
                            <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)]">
                              {mechSerials.get(m.id) || formatOrgSerial('MEC', 1)}
                            </td>
                            <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">{m.name}</td>
                            <td className="px-4 py-3 text-[var(--text-secondary)]">{m.skill}</td>
                            <td className="px-4 py-3 font-mono-num text-[var(--text-secondary)]">{m.phone}</td>
                            <td className="px-4 py-3 font-mono-num text-right">{m.completedJobsCount}</td>
                            <td className="px-4 py-3 text-right">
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
                                className={`rounded-xl px-2.5 py-1 text-[11px] font-bold ${
                                  m.status === 'available'
                                    ? 'bg-[var(--success)]/12 text-[var(--success)]'
                                    : 'bg-[var(--warning)]/15 text-[var(--warning)]'
                                }`}
                              >
                                {m.status.toUpperCase()}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {mechsPager.pagedItems.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-[10px] font-mono-num font-bold text-[var(--primary)]">
                              {mechSerials.get(m.id) || formatOrgSerial('MEC', 1)}
                            </div>
                            <h4 className="font-display text-base font-bold text-[var(--text-primary)]">
                              {m.name}
                            </h4>
                          </div>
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
                )}
                <PaginationBar
                  compact
                  page={mechsPager.page}
                  pageSize={mechsPager.pageSize}
                  totalItems={mechsPager.totalItems}
                  onPageChange={mechsPager.setPage}
                  onPageSizeChange={mechsPager.setPageSize}
                />
              </div>
            )}

            {section === 'subscription' && (
              <div className="space-y-4">
                {subscriptionNotice && (
                  <p role="status" className="rounded-xl bg-[var(--success)]/10 px-4 py-3 text-sm text-[var(--success)]">
                    {subscriptionNotice}
                  </p>
                )}
                {subscriptionError && (
                  <p role="alert" className="rounded-xl bg-[var(--danger)]/10 px-4 py-3 text-sm text-[var(--danger)]">
                    {subscriptionError}
                  </p>
                )}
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
                            setSubscriptionNotice(null);
                            setSubscriptionError(null);
                            void purchaseOutletSubscription(garage.id, plan)
                              .then((enabled) => {
                                if (enabled) {
                                  setSubscriptionNotice(`${plan.name} subscription enabled successfully.`);
                                } else {
                                  setSubscriptionError('Unable to enable the subscription. Please try again.');
                                }
                              })
                              .finally(() => setSubscriptionSavingCode(null));
                          }}
                          className={`w-full h-11 rounded-xl text-xs font-bold ${
                            isCurrent
                              ? 'bg-[var(--success)]/12 text-[var(--success)] border border-[var(--success)]/35'
                              : 'bg-[var(--primary)] text-white'
                          }`}
                        >
                          {subscriptionSavingCode === plan.code
                            ? 'Processing subscription…'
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

                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-display text-sm font-bold text-[var(--text-primary)]">
                      Payment History
                    </h4>
                  </div>
                  <DataCollectionToolbar
                    search={invoiceSearch}
                    onSearchChange={setInvoiceSearch}
                    searchPlaceholder="Search invoice serial, plan or date..."
                    totalCount={garageInvoices.length}
                    filteredCount={filteredInvoices.length}
                    viewMode={viewMode}
                    onViewModeChange={setViewMode}
                  />
                  {filteredInvoices.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">
                      {garageInvoices.length === 0 ? 'No subscription invoices yet.' : 'No invoices match your search.'}
                    </p>
                  ) : viewMode === 'table' ? (
                    <div className="rounded-xl border border-[var(--border)] overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]">
                          <tr>
                            <th className="px-4 py-2.5 font-semibold">Invoice Serial</th>
                            <th className="px-4 py-2.5 font-semibold">Plan</th>
                            <th className="px-4 py-2.5 font-semibold">Date</th>
                            <th className="px-4 py-2.5 font-semibold">Renewal</th>
                            <th className="px-4 py-2.5 font-semibold text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)]">
                          {invoicesPager.pagedItems.map((inv) => (
                            <tr key={inv.id}>
                              <td className="px-4 py-2.5 font-mono-num font-bold text-[var(--primary)]">
                                {invoiceSerials.get(inv.id) || formatOrgSerial('INV', 1, inv.id)}
                              </td>
                              <td className="px-4 py-2.5 font-semibold text-[var(--text-primary)]">{inv.planName}</td>
                              <td className="px-4 py-2.5 font-mono-num text-[var(--text-secondary)]">{inv.date}</td>
                              <td className="px-4 py-2.5 font-mono-num text-[var(--text-secondary)]">{inv.renewalDate}</td>
                              <td className="px-4 py-2.5 text-right font-mono-num font-bold text-[var(--success)]">
                                ₹{inv.amount.toLocaleString('en-IN')} · {inv.status.toUpperCase()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                      {invoicesPager.pagedItems.map((inv) => (
                        <div
                          key={inv.id}
                          className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-2.5"
                        >
                          <div>
                            <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                              {invoiceSerials.get(inv.id) || formatOrgSerial('INV', 1, inv.id)}
                            </span>{' '}
                            · {inv.planName} · {inv.date}
                          </div>
                          <div className="font-mono-num font-bold text-[var(--success)]">
                            ₹{inv.amount.toLocaleString('en-IN')} · {inv.status.toUpperCase()} · renews {inv.renewalDate}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <PaginationBar
                    compact
                    page={invoicesPager.page}
                    pageSize={invoicesPager.pageSize}
                    totalItems={invoicesPager.totalItems}
                    onPageChange={invoicesPager.setPage}
                    onPageSizeChange={invoicesPager.setPageSize}
                  />
                </div>
              </div>
            )}

            {section === 'register' && (
              <form
                onSubmit={handleRegisterGarage}
                className="max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-4"
              >
                <div>
                  <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                    Garage Partner Registration
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Requires BIKE SOS Admin verification before enabling online requests. Subscription pricing is loaded from the server.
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

            {section === 'settings' && (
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
    </DesktopSidebarShell>
  );
};
