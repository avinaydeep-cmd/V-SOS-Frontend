import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  Megaphone,
  MoreHorizontal,
  Plus,
  Receipt,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Users,
  Wrench,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { RefundStatus } from '../../types/bikesos';
import { MobileAppShell, MobileNavItem } from '../../components/mobile/MobileAppShell';
import { ThemeSwitcherControl } from '../../components/mobile/ThemeSwitcherControl';
import { HyderabadMap } from '../../components/maps/HyderabadMap';
import { SmartImage } from '../../components/common/SmartImage';
import { AdminRiderDirectoryPage, apiClient } from '../../services/apiClient';
import { AdminAIIntelligence, AdminOverviewCharts } from './AdminAIAndCharts';

type AdminPrimaryTab = 'dashboard' | 'sos_ops' | 'partners' | 'bookings' | 'more';
type AdminSubView =
  | 'menu'
  | 'riders'
  | 'garages'
  | 'showrooms'
  | 'branches'
  | 'subscriptions'
  | 'refunds'
  | 'complaints'
  | 'marketplace'
  | 'reports'
  | 'team'
  | 'audit'
  | 'settings';

export const AdminApp: React.FC = () => {
  const {
    outlets,
    verifyOutlet,
    toggleCallOnlyOutlet,
    sosRequests,
    refunds,
    updateRefundStatus,
    complaints,
    updateComplaintStatus,
    marketplaceVehicles,
    moderateMarketplaceVehicle,
    bookings,
    invoices,
    subscriptionPlans,
    supervisors,
    adminTeam,
    provisionAdminStaff,
    auditLogs,
    sparesCatalog,
    adminKpis,
    adminAnalytics,
    createAdminAnnouncement,
    demoMode,
    logout,
  } = useAppState();

  const [tab, setTab] = useState<AdminPrimaryTab>('dashboard');
  const [partnerSub, setPartnerSub] = useState<'garages' | 'showrooms'>('garages');
  const [moreView, setMoreView] = useState<AdminSubView>('menu');
  const [auditSearch, setAuditSearch] = useState('');
  const [promoTitle, setPromoTitle] = useState('');
  const [promoMsg, setPromoMsg] = useState('');
  const [promoSent, setPromoSent] = useState<number | null>(null);
  const [promoSending, setPromoSending] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [riderSearch, setRiderSearch] = useState('');
  const [riderPage, setRiderPage] = useState(1);
  const [riderDirectory, setRiderDirectory] = useState<AdminRiderDirectoryPage | null>(null);
  const [riderDirectoryLoading, setRiderDirectoryLoading] = useState(false);
  const [riderDirectoryError, setRiderDirectoryError] = useState<string | null>(null);
  const [riderDirectoryRetry, setRiderDirectoryRetry] = useState(0);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminPhone, setNewAdminPhone] = useState('+91 ');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [adminStaffSaving, setAdminStaffSaving] = useState(false);
  const [adminStaffMsg, setAdminStaffMsg] = useState<string | null>(null);
  const [adminStaffError, setAdminStaffError] = useState<string | null>(null);
  const [callOnlySavingId, setCallOnlySavingId] = useState<string | null>(null);
  const [callOnlyError, setCallOnlyError] = useState<string | null>(null);
  const [callOnlyErrorId, setCallOnlyErrorId] = useState<string | null>(null);
  const [marketplaceModerationNotes, setMarketplaceModerationNotes] = useState<Record<string, string>>({});
  const [marketplaceModerationSavingId, setMarketplaceModerationSavingId] = useState<string | null>(null);
  const [marketplaceModerationError, setMarketplaceModerationError] = useState<string | null>(null);

  useEffect(() => {
    if (moreView !== 'riders') return;
    if (demoMode) {
      setRiderDirectory(null);
      setRiderDirectoryError('Rider directory data is unavailable in demo mode.');
      setRiderDirectoryLoading(false);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      setRiderDirectoryLoading(true);
      setRiderDirectoryError(null);
      setRiderDirectory(null);
      apiClient
        .adminRiders({ page: riderPage, limit: 20, search: riderSearch.trim() || undefined })
        .then((response) => {
          if (active) setRiderDirectory(response);
        })
        .catch((error: unknown) => {
          if (active) {
            setRiderDirectoryError(
              error instanceof Error ? error.message : 'Unable to load the rider directory.'
            );
          }
        })
        .finally(() => {
          if (active) setRiderDirectoryLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [demoMode, moreView, riderPage, riderSearch, riderDirectoryRetry]);

  const garages = outlets.filter((o) => o.type === 'garage');
  const activeSOSGarages = garages.filter((g) => g.sosEnabled && g.verificationStatus === 'approved');
  const pendingGarages = garages.filter((g) => g.verificationStatus === 'pending');
  const showrooms = outlets.filter((o) => o.type === 'showroom');
  const subscribedShowrooms = showrooms.filter((s) => s.subscriptionStatus === 'active');
  const callOnlyShowrooms = showrooms.filter((s) => s.isCallOnly);
  const failedSOS = sosRequests.filter((s) => ['failed_no_garage', 'unable_to_service'].includes(s.status));
  const activeSOSStatuses = new Set([
    'searching',
    'offered',
    'accepted',
    'en_route',
    'arrived',
    'inspecting',
    'repair_possible',
    'towing_required',
  ]);
  const activeSOSCount = demoMode
    ? sosRequests.filter((request) => activeSOSStatuses.has(request.status)).length
    : adminKpis.activeSosCount;
  const failedSOSCount = demoMode ? failedSOS.length : adminKpis.failedSosCount;

  const pendingRefundsCount = refunds.filter((r) => r.status !== 'refunded').length;
  const openComplaintsCount = complaints.filter((c) => c.status !== 'resolved').length;

  const monthlyEquivalent = (planCode?: string) => {
    const plan = subscriptionPlans.find((candidate) => candidate.code === planCode);
    if (!plan) return 0;
    return Math.round(plan.priceInr / (plan.cadence === 'YEARLY' ? 12 : 1));
  };
  const activeExtraSupervisors = supervisors.filter(
    (supervisor) => supervisor.isExtraSeat && supervisor.subscriptionStatus === 'active'
  );
  const showroomMonthlyRevenue = subscribedShowrooms.reduce(
    (sum, showroom) =>
      sum +
      monthlyEquivalent(showroom.subscriptionPlanCode) +
      activeExtraSupervisors
        .filter((supervisor) => supervisor.branchId === showroom.id)
        .reduce((seatSum, supervisor) => seatSum + monthlyEquivalent(supervisor.subscriptionPlanCode), 0),
    0
  );

  const moderateListing = async (listingId: string, status: 'approved' | 'rejected') => {
    setMarketplaceModerationSavingId(listingId);
    setMarketplaceModerationError(null);
    try {
      await moderateMarketplaceVehicle(listingId, status, marketplaceModerationNotes[listingId]?.trim());
    } catch (error) {
      setMarketplaceModerationError(
        error instanceof Error ? error.message : 'Unable to update marketplace listing.'
      );
    } finally {
      setMarketplaceModerationSavingId(null);
    }
  };
  const monthlySubRevenue =
    subscribedShowrooms.reduce((sum, showroom) => sum + monthlyEquivalent(showroom.subscriptionPlanCode), 0) +
    garages.reduce(
      (sum, garage) =>
        sum +
        (garage.subscriptionStatus === 'active' ? monthlyEquivalent(garage.subscriptionPlanCode) : 0),
      0
    ) +
    activeExtraSupervisors.reduce((sum, supervisor) => sum + monthlyEquivalent(supervisor.subscriptionPlanCode), 0);

  const navItems: MobileNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'sos_ops', label: 'SOS', icon: MapPin, badge: failedSOSCount || undefined },
    { id: 'partners', label: 'Partners', icon: Wrench, badge: pendingGarages.length || undefined },
    { id: 'bookings', label: 'Bookings', icon: Calendar },
    { id: 'more', label: 'More', icon: MoreHorizontal, badge: pendingRefundsCount + openComplaintsCount || undefined },
  ];

  const renderGaragesSection = () => (
    <div className="space-y-3">
      <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
        Garage Verification &amp; Quality Oversight
      </h2>
      {garages.map((g) => (
        <div
          key={g.id}
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-[var(--text-primary)] text-sm">{g.name}</span>
              <span className="text-[var(--text-secondary)]">
                · {g.area} · Owner: {g.ownerName}
              </span>
              {g.qualityFlagged && (
                <span className="text-[var(--danger)] font-bold flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" /> Flagged ({g.complaintsCount})
                </span>
              )}
            </div>
            <div className="text-xs text-[var(--text-secondary)] font-mono-num">
              Status:{' '}
              <strong
                className={
                  g.verificationStatus === 'approved' ? 'text-[var(--success)]' : 'text-[var(--warning)]'
                }
              >
                {g.verificationStatus.toUpperCase()}
              </strong>{' '}
              · SOS: {g.sosEnabled ? 'ON' : 'OFF'} · {g.subscriptionPlan}
            </div>
            {g.documents && (
              <div className="text-[11px] text-[var(--text-secondary)]">Docs: {g.documents.join(', ')}</div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {g.verificationStatus !== 'approved' && (
              <button
                type="button"
                onClick={() => verifyOutlet(g.id, 'approved')}
                className="rounded-xl bg-[var(--success)] px-4 py-2 text-xs font-bold text-white min-h-[40px]"
              >
                Approve &amp; Verify
              </button>
            )}
            {g.verificationStatus === 'pending' && (
              <button
                type="button"
                onClick={() => verifyOutlet(g.id, 'rejected')}
                className="rounded-xl border border-[var(--danger)]/45 px-3.5 py-2 text-xs font-semibold text-[var(--danger)] min-h-[40px]"
              >
                Reject
              </button>
            )}
            {g.verificationStatus === 'approved' && (
              <button
                type="button"
                onClick={() => verifyOutlet(g.id, 'suspended')}
                className="rounded-xl border border-[var(--danger)]/45 px-3.5 py-2 text-xs font-semibold text-[var(--danger)] min-h-[40px]"
              >
                Suspend
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );

  const renderShowroomsSection = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
          <div className="text-xs text-[var(--text-secondary)]">Subscribed</div>
          <div className="font-mono-num text-2xl font-bold mt-1">{subscribedShowrooms.length}</div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
          <div className="text-xs text-[var(--text-secondary)]">Call-Only</div>
          <div className="font-mono-num text-2xl font-bold mt-1">{callOnlyShowrooms.length}</div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
          <div className="text-xs text-[var(--text-secondary)]">Extra Sups</div>
          <div className="font-mono-num text-2xl font-bold mt-1">
            {activeExtraSupervisors.filter((supervisor) =>
              subscribedShowrooms.some((showroom) => showroom.id === supervisor.branchId)
            ).length}
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
          <div className="text-xs text-[var(--text-secondary)]">Showroom MRR</div>
          <div className="font-mono-num text-xl font-bold text-[var(--success)] mt-1">
            ₹{showroomMonthlyRevenue.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border)] text-[var(--text-secondary)]">
            <tr>
              <th className="px-4 py-3">Showroom Branch</th>
              <th className="px-4 py-3">Brand</th>
              <th className="px-4 py-3">Mode</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {showrooms.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3">
                  <div className="font-bold text-[var(--text-primary)]">{s.name}</div>
                  <div className="text-[var(--text-secondary)]">{s.area}</div>
                </td>
                <td className="px-4 py-3 text-[var(--text-secondary)]">{s.brand}</td>
                <td className="px-4 py-3 font-mono-num font-semibold">
                  {s.isCallOnly ? (
                    <span className="text-[var(--warning)]">Call-Only</span>
                  ) : (
                    <span className="text-[var(--success)]">Subscribed</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    disabled={callOnlySavingId === s.id}
                    onClick={async () => {
                      setCallOnlySavingId(s.id);
                      setCallOnlyError(null);
                      setCallOnlyErrorId(null);
                      try {
                        await toggleCallOnlyOutlet(s.id);
                      } catch (error) {
                        setCallOnlyErrorId(s.id);
                        setCallOnlyError(
                          error instanceof Error ? error.message : 'Unable to update showroom mode.'
                        );
                      } finally {
                        setCallOnlySavingId(null);
                      }
                    }}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] min-h-[36px] disabled:opacity-50"
                  >
                    {callOnlySavingId === s.id ? 'Saving...' : 'Toggle Call-Only'}
                  </button>
                  {callOnlyError && callOnlyErrorId === s.id && (
                    <p role="alert" className="mt-1 text-[11px] text-[var(--danger)]">{callOnlyError}</p>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderMoreSubView = () => {
    if (moreView === 'riders') {
      return (
        <div className="space-y-4">
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
            Rider Directory
          </h2>
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
            <input
              type="search"
              value={riderSearch}
              maxLength={100}
              onChange={(event) => {
                setRiderSearch(event.target.value);
                setRiderPage(1);
              }}
              placeholder="Search rider name or phone"
              aria-label="Search rider name or phone"
              className="h-11 w-full sm:max-w-sm rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 text-xs text-[var(--text-primary)]"
            />
            {riderDirectory && (
              <span className="text-xs text-[var(--text-secondary)]">
                {riderDirectory.total.toLocaleString('en-IN')} riders
              </span>
            )}
          </div>
          {riderDirectoryError && !demoMode && (
            <div role="alert" className="rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)]">
              <div>{riderDirectoryError}</div>
              <button
                type="button"
                onClick={() => setRiderDirectoryRetry((retry) => retry + 1)}
                className="mt-2 font-bold underline"
              >
                Retry
              </button>
            </div>
          )}
          {riderDirectoryError && demoMode && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-xs text-[var(--text-secondary)]">
              {riderDirectoryError}
            </div>
          )}
          {riderDirectoryLoading && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-xs text-[var(--text-secondary)]">
              Loading riders...
            </div>
          )}
          {!riderDirectoryLoading && riderDirectory && riderDirectory.riders.length === 0 && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-xs text-[var(--text-secondary)]">
              No riders match this search.
            </div>
          )}
          {riderDirectory?.riders.map((rider) => (
            <div
              key={rider.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-2 text-xs"
            >
              <div className="flex flex-wrap justify-between gap-2 items-start">
                <div>
                  <div className="font-bold text-sm text-[var(--text-primary)]">{rider.name}</div>
                  <div className="text-[var(--text-secondary)]">
                    {rider.phone}{rider.area ? ` · ${rider.area}` : ''}
                  </div>
                </div>
                <span className="font-mono-num font-bold text-[var(--success)]">
                  {rider.vehicleCount} {rider.vehicleCount === 1 ? 'vehicle' : 'vehicles'}
                </span>
              </div>
              <div className="pt-2 border-t border-[var(--border)] text-[var(--text-secondary)]">
                {rider.vehicles.length > 0
                  ? `Vehicles: ${rider.vehicles
                      .map((vehicle) => `${vehicle.brand} ${vehicle.model} (${vehicle.regNumber})`)
                      .join(' · ')}${
                      rider.vehicleCount > rider.vehicles.length
                        ? ` · +${rider.vehicleCount - rider.vehicles.length} more`
                        : ''
                    }`
                  : 'No registered vehicles'}
              </div>
            </div>
          ))}
          {riderDirectory && riderDirectory.totalPages > 1 && (
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                disabled={riderPage <= 1 || riderDirectoryLoading}
                onClick={() => setRiderPage((page) => page - 1)}
                className="rounded-xl border border-[var(--border)] px-3 py-2 font-semibold text-[var(--text-primary)] disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-[var(--text-secondary)]">
                Page {riderDirectory.page} of {riderDirectory.totalPages}
              </span>
              <button
                type="button"
                disabled={riderPage >= riderDirectory.totalPages || riderDirectoryLoading}
                onClick={() => setRiderPage((page) => page + 1)}
                className="rounded-xl border border-[var(--border)] px-3 py-2 font-semibold text-[var(--text-primary)] disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      );
    }

    if (moreView === 'garages') return renderGaragesSection();
    if (moreView === 'showrooms' || moreView === 'branches') return renderShowroomsSection();

    if (moreView === 'subscriptions') {
      return (
        <div className="space-y-4">
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
            Subscriptions &amp; Pricing Ledger
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {subscriptionPlans.map((plan) => (
              <div
                key={plan.code}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
              >
                <div className="font-bold text-[var(--text-primary)]">{plan.name}</div>
                <div className="text-[var(--text-secondary)] mt-1">
                  {plan.ownerType.replace(/_/g, ' ')} · {plan.cadence.toLowerCase()}
                </div>
                <div className="font-mono-num font-bold text-[var(--success)] mt-1">
                  ₹{plan.priceInr.toLocaleString('en-IN')}
                </div>
                {plan.description && <p className="text-[var(--text-secondary)] mt-1">{plan.description}</p>}
              </div>
            ))}
            {subscriptionPlans.length === 0 && (
              <p className="text-[var(--text-secondary)]">No subscription plans are configured.</p>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border)] text-[var(--text-secondary)]">
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Outlet</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="px-4 py-3 font-mono-num">{inv.id}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[var(--text-primary)]">{inv.outletName}</div>
                      <div className="text-[var(--text-secondary)]">{inv.planName}</div>
                    </td>
                    <td className="px-4 py-3 font-mono-num uppercase font-bold text-[var(--success)]">
                      {inv.status}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num font-bold">
                      ₹{inv.amount.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    if (moreView === 'refunds') {
      return (
        <div className="space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              BIKE SOS Fee Refund Queue
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Eligible dispatch fees are recorded for processing when no garage accepts or the mechanic cannot service on site.
            </p>
          </div>
          {refunds.map((ref) => (
            <div
              key={ref.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            >
              <div>
                <div className="font-mono-num font-bold text-[var(--text-primary)]">
                  {ref.id} · SOS {ref.sosRequestId} · ₹{ref.amount}
                </div>
                <div className="text-[var(--text-primary)] mt-0.5">
                  {ref.riderName} — {ref.eligibility}
                </div>
                <div className="text-[var(--text-secondary)]">
                  {ref.reason} · {ref.paymentRef}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['initiated', 'processing', 'refunded', 'failed_support'] as RefundStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateRefundStatus(ref.id, st)}
                    className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold capitalize min-h-[36px] ${
                      ref.status === st
                        ? 'bg-[var(--success)] text-white'
                        : 'border border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {st.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (moreView === 'complaints') {
      return (
        <div className="space-y-4">
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
            Customer Complaints &amp; Quality Policy
          </h2>
          {complaints.map((c) => (
            <div
              key={c.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-2.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono-num font-bold text-[var(--text-primary)]">{c.id}</span> ·{' '}
                  <strong className="text-[var(--primary)]">{c.type}</strong> · {c.outletName}
                </div>
                <span className="font-mono-num uppercase font-bold text-[var(--warning)]">{c.status}</span>
              </div>
              <p className="text-[var(--text-secondary)]">
                Rider: {c.riderName} — {c.description}
              </p>
              {c.resolutionNote && (
                <div className="text-[var(--success)] font-medium">Resolution: {c.resolutionNote}</div>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    updateComplaintStatus(c.id, 'investigating', 'Evidence requested from garage.')
                  }
                  className="rounded-xl border border-[var(--warning)]/45 px-3 py-2 font-semibold text-[var(--warning)] min-h-[38px]"
                >
                  Investigate
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateComplaintStatus(c.id, 'resolved', 'Resolved via free rework / fee adjustment.')
                  }
                  className="rounded-xl bg-[var(--success)] px-3 py-2 font-bold text-white min-h-[38px]"
                >
                  Resolve (Free Rework)
                </button>
                <button
                  type="button"
                  onClick={() => updateComplaintStatus(c.id, 'rejected', 'Insufficient evidence.')}
                  className="rounded-xl border border-[var(--border)] px-3 py-2 text-[var(--text-secondary)] min-h-[38px]"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (moreView === 'marketplace') {
      return (
        <div className="space-y-4">
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
            Marketplace Listings &amp; Spares
          </h2>
          {marketplaceModerationError && (
            <p role="alert" className="rounded-xl bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)]">
              {marketplaceModerationError}
            </p>
          )}
          {marketplaceVehicles.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm flex flex-wrap items-start justify-between gap-3 text-xs"
            >
              <div className="flex min-w-[220px] flex-1 items-start gap-3">
                {m.imageUrl && (
                  <SmartImage src={m.imageUrl} alt={`${m.brand} ${m.model}`} className="h-20 w-24 shrink-0 rounded-lg object-cover" />
                )}
                <div>
                <div className="font-bold text-[var(--text-primary)] text-sm">
                  {m.brand} {m.model} ({m.year}) — ₹{m.price.toLocaleString('en-IN')}
                </div>
                <div className="text-[var(--text-secondary)]">
                  {m.code ? `${m.code} · ` : ''}{m.sellerName} ({m.sellerType}) · {m.area} ·{' '}
                  <strong
                    className={m.status === 'approved' ? 'text-[var(--success)]' : 'text-[var(--warning)]'}
                  >
                    {m.status.toUpperCase()}
                  </strong>
                </div>
                <p className="mt-1 text-[var(--text-secondary)]">{m.description}</p>
                </div>
              </div>
              <div className="flex flex-col gap-2 sm:min-w-[220px]">
                {m.status !== 'approved' && (
                  <button
                    type="button"
                    disabled={marketplaceModerationSavingId === m.id}
                    onClick={() => void moderateListing(m.id, 'approved')}
                    className="rounded-xl bg-[var(--success)] px-3.5 py-2 font-bold text-white min-h-[38px] disabled:opacity-50"
                  >
                    {marketplaceModerationSavingId === m.id ? 'Saving…' : 'Approve'}
                  </button>
                )}
                {m.status !== 'rejected' && (
                  <button
                    type="button"
                    disabled={marketplaceModerationSavingId === m.id}
                    onClick={() => void moderateListing(m.id, 'rejected')}
                    className="rounded-xl border border-[var(--danger)]/45 px-3 py-2 font-semibold text-[var(--danger)] min-h-[38px] disabled:opacity-50"
                  >
                    Reject
                  </button>
                )}
                <textarea
                  rows={2}
                  maxLength={400}
                  value={marketplaceModerationNotes[m.id] ?? m.moderationNote ?? ''}
                  onChange={(event) =>
                    setMarketplaceModerationNotes((current) => ({ ...current, [m.id]: event.target.value }))
                  }
                  placeholder="Optional note for the seller"
                  aria-label={`Moderation note for ${m.brand} ${m.model}`}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] p-2 text-[var(--text-primary)]"
                />
              </div>
            </div>
          ))}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-2 text-xs">
            <div className="font-bold text-[var(--text-primary)]">
              Spares Catalogue ({sparesCatalog.length})
            </div>
            {sparesCatalog.map((sp) => (
              <div
                key={sp.id}
                className="flex justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-2"
              >
                <span>
                  {sp.name} · {sp.shopName}
                </span>
                <span className="font-mono-num font-bold text-[var(--success)]">₹{sp.price}</span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (moreView === 'reports') {
      return (
        <div className="space-y-4">
          <AdminOverviewCharts analytics={adminAnalytics} />
          <AdminAIIntelligence />
        </div>
      );
    }

    if (moreView === 'team') {
      return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-[var(--text-primary)]">
              <ShieldCheck className="w-4 h-4 text-[var(--success)]" /> Admin Accounts
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Accounts assigned the persisted ADMIN role.
            </p>
            {adminTeam.length === 0 && (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 text-xs text-[var(--text-secondary)]">
                No Admin accounts were returned by the server.
              </div>
            )}
            {adminTeam.map((tm) => (
              <div
                key={tm.id}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 text-xs"
              >
                <div className="flex justify-between font-bold text-[var(--text-primary)]">
                  <span>
                    {tm.name} ({tm.adminRole})
                  </span>
                  <span className={tm.active ? 'text-[var(--success)]' : 'text-[var(--danger)]'}>
                    {tm.active ? 'ACTIVE' : 'INACTIVE'}
                  </span>
                </div>
                <div className="text-[var(--text-secondary)] mt-1">
                  {tm.phone}{tm.email ? ` · ${tm.email}` : ''}
                </div>
              </div>
            ))}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newAdminName.trim() || !newAdminPhone.trim() || newAdminPassword.length < 6) {
                  setAdminStaffError('Enter full name, mobile number, and password (min 6 characters).');
                  return;
                }
                setAdminStaffSaving(true);
                setAdminStaffError(null);
                setAdminStaffMsg(null);
                try {
                  const phoneTrimmed = newAdminPhone.trim();
                  await provisionAdminStaff({
                    fullName: newAdminName.trim(),
                    countryCode: '+91',
                    phone: phoneTrimmed,
                    password: newAdminPassword,
                  });
                  setAdminStaffMsg(
                    `Admin account provisioned. Sign in from the login screen with ${phoneTrimmed} and their password.`
                  );
                  setNewAdminName('');
                  setNewAdminPhone('+91 ');
                  setNewAdminPassword('');
                } catch (err) {
                  setAdminStaffError(
                    err instanceof Error ? err.message : 'Unable to create admin staff account.'
                  );
                } finally {
                  setAdminStaffSaving(false);
                }
              }}
              className="border-t border-[var(--border)] pt-3 space-y-2.5 text-xs"
            >
              <div className="font-bold text-[var(--text-primary)]">Add Admin Account</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="Admin Full Name"
                  className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
                />
                <input
                  type="tel"
                  required
                  value={newAdminPhone}
                  onChange={(e) => setNewAdminPhone(e.target.value)}
                  placeholder="+91 90000 88888"
                  className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)] font-mono-num"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  placeholder="Initial Password (min 6 chars)"
                  className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
                />
              </div>
              <button
                type="submit"
                disabled={adminStaffSaving}
                className="h-10 w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 font-bold text-white disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                <span>{adminStaffSaving ? 'Creating...' : 'Create Admin Login'}</span>
              </button>
              {adminStaffError && (
                <div className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-3 py-2 text-[var(--danger)] font-medium">
                  {adminStaffError}
                </div>
              )}
              {adminStaffMsg && (
                <div className="rounded-xl border border-[var(--success)]/30 bg-[var(--success)]/10 px-3 py-2 text-[var(--success)] font-medium flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{adminStaffMsg}</span>
                </div>
              )}
            </form>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3 text-xs">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-[var(--text-primary)]">
              <Megaphone className="w-4 h-4 text-[var(--primary)]" /> Rider Announcement
            </div>
            <input
              type="text"
              value={promoTitle}
              onChange={(e) => {
                setPromoTitle(e.target.value);
                setPromoSent(null);
                setPromoError(null);
              }}
              maxLength={120}
              placeholder="Announcement title"
              className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
            />
            <textarea
              rows={3}
              value={promoMsg}
              onChange={(e) => {
                setPromoMsg(e.target.value);
                setPromoSent(null);
                setPromoError(null);
              }}
              maxLength={800}
              placeholder="Write the announcement to send to riders..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 text-[var(--text-primary)]"
            />
            <button
              type="button"
              disabled={demoMode || promoSending || promoTitle.trim().length < 3 || promoMsg.trim().length < 5}
              onClick={async () => {
                setPromoSending(true);
                setPromoSent(null);
                setPromoError(null);
                try {
                  const recipientCount = await createAdminAnnouncement({
                    title: promoTitle.trim(),
                    body: promoMsg.trim(),
                    targetRole: 'RIDER',
                  });
                  setPromoTitle('');
                  setPromoMsg('');
                  setPromoSent(recipientCount);
                } catch (error) {
                  setPromoError(
                    error instanceof Error ? error.message : 'Unable to create the announcement.'
                  );
                } finally {
                  setPromoSending(false);
                }
              }}
              className="h-11 rounded-xl bg-[var(--primary)] px-4 font-bold text-white disabled:opacity-50"
            >
              {promoSending ? 'Sending...' : 'Broadcast In-App Notification'}
            </button>
            {demoMode && (
              <div className="text-[var(--text-secondary)]">
                Broadcasts are disabled in demo mode.
              </div>
            )}
            {promoError && (
              <div role="alert" className="text-[var(--danger)]">
                {promoError}
              </div>
            )}
            {promoSent !== null && (
              <div className="text-[var(--success)] font-medium flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                {promoSent > 0
                  ? `Announcement saved and delivered to ${promoSent} rider notification centre${promoSent === 1 ? '' : 's'}.`
                  : 'Announcement saved, but no active rider accounts were found.'}
              </div>
            )}
          </div>
        </div>
      );
    }

    if (moreView === 'audit') {
      return (
        <div className="space-y-3">
          <input
            type="text"
            value={auditSearch}
            onChange={(e) => setAuditSearch(e.target.value)}
            placeholder="Filter audit logs by actor, module, or entity..."
            className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs text-[var(--text-primary)]"
          />
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border)] text-[var(--text-secondary)]">
                <tr>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {auditLogs
                  .filter(
                    (a) =>
                      !auditSearch.trim() ||
                      `${a.actor} ${a.action} ${a.entity} ${a.module}`
                        .toLowerCase()
                        .includes(auditSearch.toLowerCase())
                  )
                  .map((log) => (
                    <tr key={log.id}>
                      <td className="px-4 py-3 font-mono-num text-[var(--text-secondary)]">
                        {log.timestamp}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">
                        {log.actor} ({log.role})
                      </td>
                      <td className="px-4 py-3 text-[var(--text-primary)]">{log.action}</td>
                      <td className="px-4 py-3 font-mono-num font-semibold text-[var(--success)]">
                        {log.previousValue} → {log.updatedValue}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    // settings
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-4 text-xs">
        <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
          Platform Settings &amp; Appearance
        </h2>
        <div className="space-y-2">
          <div className="font-semibold text-[var(--text-primary)]">App Theme</div>
          <ThemeSwitcherControl />
        </div>
        <button
          type="button"
          onClick={logout}
          className="w-full h-11 flex items-center justify-center gap-2 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 font-bold text-[var(--danger)]"
        >
          <LogOut className="w-4 h-4" /> Sign Out Super Admin
        </button>
      </div>
    );
  };

  return (
    <MobileAppShell
      title="BIKE SOS Admin"
      subtitle="Hyderabad Operations Command"
      navItems={navItems}
      activeTab={tab}
      onTabChange={(t) => {
        setTab(t as AdminPrimaryTab);
        if (t === 'more') setMoreView('menu');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}
    >
      <div className="px-3.5 sm:px-5 py-4 space-y-5">
        {/* 1. DASHBOARD */}
        {tab === 'dashboard' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                {
                  label: 'Registered Riders',
                  val: demoMode ? '—' : adminKpis.ridersCount.toLocaleString('en-IN'),
                },
                { label: 'SOS Garages', val: `${activeSOSGarages.length}/${garages.length}` },
                { label: 'Showrooms', val: adminKpis.showroomsCount },
                { label: 'SOS Requests', val: demoMode ? sosRequests.length : adminKpis.totalSosCount },
                { label: 'Failed SOS', val: failedSOSCount },
                { label: 'Monthly MRR', val: `₹${monthlySubRevenue.toLocaleString('en-IN')}` },
              ].map((k) => (
                <div
                  key={k.label}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
                >
                  <div className="text-[11px] text-[var(--text-secondary)]">{k.label}</div>
                  <div className="font-mono-num text-xl font-bold text-[var(--text-primary)] mt-1">
                    {k.val}
                  </div>
                </div>
              ))}
            </div>

            <AdminOverviewCharts analytics={adminAnalytics} />
            <AdminAIIntelligence />
          </div>
        )}

        {/* 2. SOS OPERATIONS */}
        {tab === 'sos_ops' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                Hyderabad SOS Operations
              </h2>
              <span className="text-xs text-[var(--text-secondary)] font-mono-num">
                {activeSOSCount} Active · {failedSOSCount} Failed
              </span>
            </div>

            <HyderabadMap outlets={outlets} allSOS={sosRequests} showHeatmap className="h-72" />

            <div className="space-y-2.5">
              {sosRequests.map((s) => (
                <div
                  key={s.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-1.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono-num font-bold text-[var(--text-primary)]">{s.id}</span> ·{' '}
                      <span className="font-semibold text-[var(--text-primary)]">{s.riderName}</span> ·{' '}
                      <span className="text-[var(--text-secondary)]">{s.area}</span>
                    </div>
                    <span
                      className={`font-mono-num font-bold uppercase ${
                        s.status === 'failed_no_garage' || s.status === 'unable_to_service'
                          ? 'text-[var(--danger)]'
                          : s.status === 'repair_completed'
                          ? 'text-[var(--success)]'
                          : 'text-[var(--warning)]'
                      }`}
                    >
                      {s.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="text-[var(--text-secondary)]">
                    {s.vehicleLabel} · {s.issueSummary} · Attempts: {s.attemptNumber} · Refund: {s.refundStatus}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 3. PARTNERS (Garages & Showrooms) */}
        {tab === 'partners' && (
          <div className="space-y-4">
            <div className="flex items-center gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-sm">
              <button
                type="button"
                onClick={() => setPartnerSub('garages')}
                className={`flex-1 rounded-xl py-2.5 text-xs font-semibold min-h-[42px] ${
                  partnerSub === 'garages'
                    ? 'bg-[var(--primary)] text-white'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Garages ({pendingGarages.length} pending)
              </button>
              <button
                type="button"
                onClick={() => setPartnerSub('showrooms')}
                className={`flex-1 rounded-xl py-2.5 text-xs font-semibold min-h-[42px] ${
                  partnerSub === 'showrooms'
                    ? 'bg-[var(--primary)] text-white'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Showrooms ({showrooms.length})
              </button>
            </div>
            {partnerSub === 'garages' ? renderGaragesSection() : renderShowroomsSection()}
          </div>
        )}

        {/* 4. BOOKINGS */}
        {tab === 'bookings' && (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border)] text-[var(--text-secondary)]">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Rider &amp; Bike</th>
                  <th className="px-4 py-3">Outlet</th>
                  <th className="px-4 py-3">Slot</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-mono-num">{b.id}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[var(--text-primary)]">{b.riderName}</div>
                      <div className="text-[var(--text-secondary)]">{b.vehicleLabel}</div>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{b.outletName}</td>
                    <td className="px-4 py-3 font-mono-num">{b.date} {b.timeSlot}</td>
                    <td className="px-4 py-3 font-mono-num font-bold uppercase text-[var(--success)]">
                      {b.status.replace(/_/g, ' ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 5. MORE MENU (Riders, Garages, Showrooms, Branches, Subscriptions, Refunds, Complaints, Marketplace, Reports, Team, Audit, Settings) */}
        {tab === 'more' && (
          <div className="space-y-4">
            {moreView !== 'menu' && (
              <button
                type="button"
                onClick={() => setMoreView('menu')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--text-primary)] min-h-[42px]"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Admin Modules</span>
              </button>
            )}

            {moreView === 'menu' ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm divide-y divide-[var(--border)] overflow-hidden">
                {[
                  { id: 'riders', label: 'Riders', sub: 'Registered riders & fleet', icon: Users },
                  { id: 'garages', label: 'Garages', sub: `${pendingGarages.length} pending verification`, icon: Wrench },
                  { id: 'showrooms', label: 'Showrooms', sub: `${subscribedShowrooms.length} subscribed · ${callOnlyShowrooms.length} call-only`, icon: Building2 },
                  { id: 'branches', label: 'Branches', sub: 'Multi-branch capacity overview', icon: Building2 },
                  { id: 'subscriptions', label: 'Subscriptions', sub: `₹${monthlySubRevenue.toLocaleString('en-IN')} monthly MRR`, icon: CreditCard },
                  { id: 'refunds', label: '₹50 Refunds Queue', sub: `${pendingRefundsCount} awaiting action`, icon: Receipt },
                  { id: 'complaints', label: 'Complaints', sub: `${openComplaintsCount} open quality reports`, icon: ShieldAlert },
                  { id: 'marketplace', label: 'Marketplace & Spares', sub: 'Moderate rider & dealer listings', icon: ShoppingBag },
                  { id: 'reports', label: 'Reports & AI BI', sub: 'Hyderabad demand analytics', icon: Bot },
                  { id: 'team', label: 'Team & Broadcast', sub: 'RBAC & in-app notifications', icon: ShieldCheck },
                  { id: 'audit', label: 'Audit Logs', sub: `${auditLogs.length} verified records`, icon: History },
                  { id: 'settings', label: 'Settings & Theme', sub: 'Light / Dark / System & Sign Out', icon: Settings },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setMoreView(item.id as AdminSubView)}
                      className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[var(--surface-secondary)] transition-colors min-h-[58px]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-secondary)] text-[var(--primary)]">
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[var(--text-primary)] truncate">
                            {item.label}
                          </div>
                          <div className="text-xs text-[var(--text-secondary)] truncate">
                            {item.sub}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
                    </button>
                  );
                })}
              </div>
            ) : (
              renderMoreSubView()
            )}
          </div>
        )}
      </div>
    </MobileAppShell>
  );
};
