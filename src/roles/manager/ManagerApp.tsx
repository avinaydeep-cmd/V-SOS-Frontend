import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileBarChart,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  ShoppingBag,
  User,
  Users,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { useTheme } from '../../context/ThemeContext';
import { RequestedSpare } from '../../types/bikesos';
import { DesktopSidebarShell, DesktopNavGroup } from '../../components/desktop/DesktopSidebarShell';
import { AdminViewMode, DataCollectionToolbar, PaginationBar, usePagination } from '../../components/common/DataTableControls';
import { ThemeSwitcherControl } from '../../components/mobile/ThemeSwitcherControl';
import { BranchCapacitySettings } from '../../components/partner/BranchCapacitySettings';
import { BranchScheduleSettings } from '../../components/partner/BranchScheduleSettings';
import { BranchServiceCatalogSettings } from '../../components/partner/BranchServiceCatalogSettings';
import { BranchSpareInventorySettings } from '../../components/partner/BranchSpareInventorySettings';
import { buildSerialLookup, formatOrgSerial } from '../../utils/serial';

type ManagerSection =
  | 'overview'
  | 'jobs'
  | 'team'
  | 'branches'
  | 'services'
  | 'spares'
  | 'subscription'
  | 'reports'
  | 'settings';

export const ManagerApp: React.FC = () => {
  const {
    demoMode,
    outlets,
    activeShowroomId,
    setActiveShowroomId,
    bookings,
    assignSupervisorToBooking,
    updateBookingStatus,
    respondToBookingSpares,
    supervisors,
    provisionSupervisorAccount,
    updateSupervisor,
    history,
    invoices,
    subscriptionPlans,
    purchaseOutletSubscription,
    updateOutlet,
    saveOutletSchedule,
    saveOutletCapacity,
    createOutletService,
    updateOutletService,
    logout,
  } = useAppState();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const showrooms = outlets.filter((o) => o.type === 'showroom' && !o.isCallOnly);
  const branch = showrooms.find((s) => s.id === activeShowroomId) || showrooms[0];

  const [section, setSection] = useState<ManagerSection>('overview');
  const [branchLogTab, setBranchLogTab] = useState<'branches' | 'customers' | 'history'>('branches');
  const [billingCadence, setBillingCadence] = useState<'Monthly' | 'Yearly'>('Monthly');
  const [newSupName, setNewSupName] = useState('');
  const [newSupPhone, setNewSupPhone] = useState('+91 ');
  const [newSupPassword, setNewSupPassword] = useState('');
  const [supSaving, setSupSaving] = useState(false);
  const [supFeedback, setSupFeedback] = useState<string | null>(null);
  const [supError, setSupError] = useState<string | null>(null);
  const [supervisorStatusSavingId, setSupervisorStatusSavingId] = useState<string | null>(null);
  const [supervisorStatusError, setSupervisorStatusError] = useState<string | null>(null);
  const [subscriptionSavingId, setSubscriptionSavingId] = useState<string | null>(null);
  const [spareEtaDrafts, setSpareEtaDrafts] = useState<Record<string, string>>({});
  const [jobSearch, setJobSearch] = useState('');
  const [jobStatusFilter, setJobStatusFilter] = useState('all');
  const [teamSearch, setTeamSearch] = useState('');
  const [branchTabSearch, setBranchTabSearch] = useState('');
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [viewMode, setViewMode] = useState<AdminViewMode>('table');

  const safeBranchId = branch?.id || '';
  const safeBranchName = branch?.name || '';

  const bookingSerials = useMemo(
    () => buildSerialLookup(bookings, 'BK', (item) => item.code),
    [bookings]
  );
  const invoiceSerials = useMemo(
    () => buildSerialLookup(invoices, 'INV', (item) => item.id),
    [invoices]
  );
  const showroomSerials = useMemo(() => buildSerialLookup(showrooms, 'SHW'), [showrooms]);
  const supSerials = useMemo(() => buildSerialLookup(supervisors, 'SUP'), [supervisors]);

  const branchBookings = useMemo(
    () => bookings.filter((b) => b.outletId === safeBranchId),
    [bookings, safeBranchId]
  );
  const filteredBranchBookings = useMemo(() => {
    const q = jobSearch.trim().toLowerCase();
    return branchBookings.filter((b) => {
      if (jobStatusFilter !== 'all' && b.status !== jobStatusFilter) return false;
      if (!q) return true;
      return (
        (bookingSerials.get(b.id) || '').toLowerCase().includes(q) ||
        b.riderName.toLowerCase().includes(q) ||
        b.vehicleLabel.toLowerCase().includes(q) ||
        b.serviceType.toLowerCase().includes(q)
      );
    });
  }, [branchBookings, jobSearch, jobStatusFilter, bookingSerials]);
  const jobsPager = usePagination(filteredBranchBookings, 10, [jobSearch, jobStatusFilter, safeBranchId]);

  const branchSupervisors = useMemo(
    () => supervisors.filter((s) => s.branchId === safeBranchId),
    [supervisors, safeBranchId]
  );
  const filteredTeamSupervisors = useMemo(() => {
    const q = teamSearch.trim().toLowerCase();
    if (!q) return branchSupervisors;
    return branchSupervisors.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        (supSerials.get(s.id) || '').toLowerCase().includes(q)
    );
  }, [branchSupervisors, teamSearch, supSerials]);
  const teamPager = usePagination(filteredTeamSupervisors, 8, [teamSearch, safeBranchId]);

  const filteredShowrooms = useMemo(() => {
    const q = branchTabSearch.trim().toLowerCase();
    if (!q) return showrooms;
    return showrooms.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.area.toLowerCase().includes(q) ||
        (b.brand || '').toLowerCase().includes(q) ||
        (showroomSerials.get(b.id) || '').toLowerCase().includes(q)
    );
  }, [showrooms, branchTabSearch, showroomSerials]);
  const branchesPager = usePagination(filteredShowrooms, 8, [branchTabSearch]);

  const filteredBranchCustomers = useMemo(() => {
    const q = branchTabSearch.trim().toLowerCase();
    if (!q) return branchBookings;
    return branchBookings.filter(
      (b) =>
        (bookingSerials.get(b.id) || '').toLowerCase().includes(q) ||
        b.riderName.toLowerCase().includes(q) ||
        b.vehicleLabel.toLowerCase().includes(q) ||
        b.serviceType.toLowerCase().includes(q)
    );
  }, [branchBookings, branchTabSearch, bookingSerials]);
  const branchCustomersPager = usePagination(filteredBranchCustomers, 10, [branchTabSearch, safeBranchId]);

  const branchHistory = useMemo(
    () => history.filter((h) => h.outletName === safeBranchName),
    [history, safeBranchName]
  );
  const filteredBranchHistory = useMemo(() => {
    const q = branchTabSearch.trim().toLowerCase();
    if (!q) return branchHistory;
    return branchHistory.filter(
      (h) =>
        formatOrgSerial('INV', 1, h.invoiceId).toLowerCase().includes(q) ||
        h.vehicleLabel.toLowerCase().includes(q) ||
        h.serviceCategory.toLowerCase().includes(q)
    );
  }, [branchHistory, branchTabSearch]);
  const historyPager = usePagination(filteredBranchHistory, 10, [branchTabSearch, safeBranchName]);

  const branchInvoices = useMemo(
    () => invoices.filter((inv) => inv.outletId === safeBranchId),
    [invoices, safeBranchId]
  );
  const filteredBranchInvoices = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    if (!q) return branchInvoices;
    return branchInvoices.filter(
      (inv) =>
        (invoiceSerials.get(inv.id) || '').toLowerCase().includes(q) ||
        inv.planName.toLowerCase().includes(q) ||
        inv.date.toLowerCase().includes(q)
    );
  }, [branchInvoices, invoiceSearch, invoiceSerials]);
  const invoicesPager = usePagination(filteredBranchInvoices, 10, [invoiceSearch, safeBranchId]);

  if (!branch) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex items-center justify-center p-6">
        <div className="max-w-sm w-full rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center space-y-4 shadow-sm">
          <Building2 className="w-8 h-8 text-[var(--primary)] mx-auto" />
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
            No Showroom Branch Linked
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            No active showroom branch is assigned to this manager account yet.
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

  const pendingBookings = branchBookings.filter((b) => b.status === 'pending' || !b.supervisorId);
  const activeJobs = branchBookings.filter((b) =>
    ['not_started', 'inspection', 'in_progress', 'waiting_for_parts', 'waiting_for_approval', 'quality_check', 'ready'].includes(
      b.status
    )
  );
  const waitingParts = branchBookings.filter((b) => b.status === 'waiting_for_parts');
  const waitingApproval = branchBookings.filter((b) => b.status === 'waiting_for_approval');
  const completedJobs = branchBookings.filter((b) => b.status === 'completed');

  const extraSupervisors = branchSupervisors.filter((supervisor) => supervisor.isExtraSeat);
  const extraSups = extraSupervisors.length;
  const monthlyBranchPlan = subscriptionPlans.find(
    (plan) => plan.ownerType === 'SHOWROOM_BRANCH' && plan.cadence === 'MONTHLY'
  );
  const yearlyBranchPlan = subscriptionPlans.find(
    (plan) => plan.ownerType === 'SHOWROOM_BRANCH' && plan.cadence === 'YEARLY'
  );
  const monthlyExtraPlan = subscriptionPlans.find(
    (plan) => plan.ownerType === 'EXTRA_SUPERVISOR' && plan.cadence === 'MONTHLY'
  );
  const yearlyExtraPlan = subscriptionPlans.find(
    (plan) => plan.ownerType === 'EXTRA_SUPERVISOR' && plan.cadence === 'YEARLY'
  );
  const monthlyBranchTotal =
    (monthlyBranchPlan?.priceInr || 0) + extraSups * (monthlyExtraPlan?.priceInr || 0);
  const yearlyBranchTotal =
    (yearlyBranchPlan?.priceInr || 0) + extraSups * (yearlyExtraPlan?.priceInr || 0);
  const selectedBranchPlan = billingCadence === 'Monthly' ? monthlyBranchPlan : yearlyBranchPlan;
  const selectedExtraPlan = billingCadence === 'Monthly' ? monthlyExtraPlan : yearlyExtraPlan;

  const handleSpareReply = (
    bookingId: string,
    idx: number,
    response: RequestedSpare['response']
  ) => {
    if (response !== 'pending') {
      respondToBookingSpares(
        bookingId,
        idx,
        response,
        response === 'ordered' ? spareEtaDrafts[`${bookingId}:${idx}`] : undefined
      );
    }
  };

  const reportingMonth = new Date().toISOString().slice(0, 7);
  const monthlyBranchBookings = branchBookings.filter((booking) => booking.date.startsWith(reportingMonth));
  const categoryChartData = Array.from(new Set(monthlyBranchBookings.map((booking) => booking.serviceType)))
    .filter(Boolean)
    .map((name) => ({
      name,
      jobs: monthlyBranchBookings.filter((booking) => booking.serviceType === name).length,
    }))
    .sort((a, b) => b.jobs - a.jobs);

  const navGroups: DesktopNavGroup[] = [
    {
      label: 'Showroom Operations',
      items: [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'jobs', label: 'Bookings & Assign', icon: ClipboardList, badge: pendingBookings.length || undefined },
        { id: 'team', label: 'Supervisors & Team', icon: Users },
        { id: 'branches', label: 'Branches & History', icon: Building2 },
      ],
    },
    {
      label: 'Catalog & Billing',
      items: [
        { id: 'services', label: 'Service Catalog', icon: Settings },
        { id: 'spares', label: 'Spare Inventory', icon: ShoppingBag },
        { id: 'subscription', label: 'Subscription & Invoices', icon: CreditCard },
        { id: 'reports', label: 'Monthly Reports', icon: FileBarChart },
        { id: 'settings', label: 'Schedule & Settings', icon: User },
      ],
    },
  ];

  const sectionMeta: Record<ManagerSection, { title: string; subtitle: string }> = {
    overview: { title: `${branch.name} — Overview`, subtitle: `${branch.brand} Showroom · ${branch.area}` },
    jobs: { title: 'Bookings & Supervisor Assignment', subtitle: `${pendingBookings.length} pending assignment · ${activeJobs.length} active in bay` },
    team: { title: 'Supervisors & Bay Team', subtitle: `${branchSupervisors.length} supervisors configured` },
    branches: { title: 'Branches, Customers & History', subtitle: `${showrooms.length} authorised showroom branch(es)` },
    services: { title: 'Showroom Service Catalog', subtitle: 'Manage active branch service packages & pricing' },
    spares: { title: 'Showroom Spare Inventory', subtitle: 'Manage genuine spares stock & rider holds' },
    subscription: { title: 'Subscription & Branch Invoices', subtitle: `Estimated total: ₹${monthlyBranchTotal.toLocaleString('en-IN')}/mo` },
    reports: { title: 'Monthly Volume Reports', subtitle: `${monthlyBranchBookings.length} bookings this month` },
    settings: { title: 'Schedule, Capacity & Settings', subtitle: 'Operating hours, bay slot capacity & theme' },
  };

  return (
    <DesktopSidebarShell
      portalName="Showroom Manager"
      title={sectionMeta[section].title}
      subtitle={sectionMeta[section].subtitle}
      navGroups={navGroups}
      activeId={section}
      onSelect={(id) => setSection(id as ManagerSection)}
      sidebarContext={
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)]/70 p-2.5 space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Active Showroom
          </div>
          <select
            aria-label="Select showroom branch"
            value={branch.id}
            onChange={(e) => setActiveShowroomId(e.target.value)}
            className="w-full h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-xs font-semibold text-[var(--text-primary)] truncate"
          >
            {showrooms.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.area})
              </option>
            ))}
          </select>
          <div className="flex items-center justify-between text-[10px] font-mono-num">
            <span className="text-[var(--text-secondary)]">{branch.brand}</span>
            <span className="font-bold text-[var(--success)]">
              ₹{monthlyBranchTotal.toLocaleString('en-IN')}/mo
            </span>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* OVERVIEW */}
        {section === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { label: 'Total Bookings', val: branchBookings.length },
                { label: 'Pending Assign', val: pendingBookings.length },
                { label: 'Active in Bay', val: activeJobs.length },
                { label: 'Waiting Parts', val: waitingParts.length },
                { label: 'Wait Approval', val: waitingApproval.length },
                { label: 'Completed', val: completedJobs.length },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
                >
                  <div className="text-[11px] text-[var(--text-secondary)]">{kpi.label}</div>
                  <div className="font-mono-num text-2xl font-bold text-[var(--text-primary)] mt-1">
                    {kpi.val}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
                  Pending Jobs Awaiting Supervisor
                </h2>
                <button
                  type="button"
                  onClick={() => setSection('jobs')}
                  className="text-xs font-semibold text-[var(--primary)]"
                >
                  Manage All →
                </button>
              </div>
              {pendingBookings.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)] py-5 text-center">
                  All bookings are currently assigned to supervisors.
                </p>
              ) : (
                pendingBookings.map((bk) => (
                  <div
                    key={bk.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3.5 space-y-2.5"
                  >
                    <div>
                      <div className="text-xs font-mono-num font-bold text-[var(--warning)]">
                        {bookingSerials.get(bk.id) || formatOrgSerial('BK', 1, bk.code)} · {bk.date} {bk.timeSlot}
                      </div>
                      <div className="font-bold text-sm text-[var(--text-primary)]">
                        {bk.riderName} · {bk.vehicleLabel}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)]">{bk.serviceType}</div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {branchSupervisors
                        .filter((s) => s.active)
                        .map((sup) => (
                          <button
                            key={sup.id}
                            type="button"
                            onClick={() => assignSupervisorToBooking(bk.id, sup.id)}
                            className="rounded-xl bg-[var(--primary)] px-3 py-2 text-xs font-semibold text-white min-h-[38px]"
                          >
                            Assign {sup.name.split(' ')[0]}
                          </button>
                        ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-2.5">
              <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
                Live Workshop Bays ({activeJobs.length})
              </h2>
              {activeJobs.map((job) => (
                <div
                  key={job.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 text-xs flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-bold text-[var(--text-primary)] truncate">
                      {job.riderName} · {job.vehicleLabel.split('·')[0]}
                    </div>
                    <div className="text-[var(--text-secondary)] truncate">
                      Sup: {job.supervisorName} · Mech: {job.mechanicName || 'Unassigned'}
                    </div>
                  </div>
                  <span className="font-mono-num font-bold uppercase text-[var(--success)] shrink-0">
                    {job.status.replace(/_/g, ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* JOBS & SPARES Q&A */}
        {section === 'jobs' && (
          <div className="space-y-4">
            <DataCollectionToolbar
              search={jobSearch}
              onSearchChange={setJobSearch}
              searchPlaceholder="Search serial no., rider, vehicle, or service..."
              totalCount={branchBookings.length}
              filteredCount={filteredBranchBookings.length}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              filters={[
                {
                  id: 'manager-job-status',
                  label: 'Status',
                  value: jobStatusFilter,
                  onChange: setJobStatusFilter,
                  options: [
                    { value: 'all', label: 'All statuses' },
                    { value: 'pending', label: 'Pending' },
                    { value: 'confirmed', label: 'Confirmed' },
                    { value: 'in_progress', label: 'In Progress' },
                    { value: 'waiting_for_parts', label: 'Waiting for Parts' },
                    { value: 'waiting_for_approval', label: 'Waiting Approval' },
                    { value: 'completed', label: 'Completed' },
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
                      <th className="px-4 py-3 font-semibold">Rider / Vehicle</th>
                      <th className="px-4 py-3 font-semibold">Service</th>
                      <th className="px-4 py-3 font-semibold">Slot</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Assign Supervisor</th>
                      <th className="px-4 py-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {jobsPager.pagedItems.map((bk) => (
                      <tr key={bk.id} className="hover:bg-[var(--surface-secondary)]/50">
                        <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)] whitespace-nowrap">
                          {bookingSerials.get(bk.id) || formatOrgSerial('BK', 1, bk.code)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[var(--text-primary)]">{bk.riderName}</div>
                          <div className="text-[var(--text-secondary)]">{bk.vehicleLabel}</div>
                        </td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{bk.serviceType}</td>
                        <td className="px-4 py-3 font-mono-num text-[var(--text-secondary)] whitespace-nowrap">
                          {bk.date} · {bk.timeSlot}
                        </td>
                        <td className="px-4 py-3 font-mono-num font-bold uppercase text-[var(--warning)] whitespace-nowrap">
                          {bk.status.replace(/_/g, ' ')}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={bk.supervisorId || ''}
                            onChange={(e) => {
                              if (e.target.value) assignSupervisorToBooking(bk.id, e.target.value);
                            }}
                            className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2 text-[11px]"
                          >
                            <option value="">Select…</option>
                            {branchSupervisors
                              .filter((s) => s.active)
                              .map((sup) => (
                                <option key={sup.id} value={sup.id}>
                                  {sup.name} ({sup.assignedJobsCount})
                                </option>
                              ))}
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {bk.status === 'pending' ? (
                            <button
                              type="button"
                              onClick={() => updateBookingStatus(bk.id, 'declined')}
                              className="rounded-lg border border-[var(--danger)]/45 px-2.5 py-1 text-[11px] font-semibold text-[var(--danger)]"
                            >
                              Decline
                            </button>
                          ) : (
                            <span className="text-[var(--text-secondary)]">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              jobsPager.pagedItems.map((bk) => (
              <div
                key={bk.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 shadow-sm space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono-num text-[var(--text-secondary)]">
                      {bookingSerials.get(bk.id) || formatOrgSerial('BK', 1, bk.code)} · {bk.date} at {bk.timeSlot} · {bk.riderPhoneMasked}
                    </div>
                    <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                      {bk.riderName} — {bk.vehicleLabel}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {bk.serviceType} · {bk.problemDescription}
                    </p>
                  </div>
                  <span className="font-mono-num text-xs font-bold uppercase text-[var(--warning)]">
                    {bk.status.replace(/_/g, ' ')}
                  </span>
                </div>

                {bk.sparesRequested.length > 0 && (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 space-y-2">
                    <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                      Rider Spare Parts Stock Enquiry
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

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {branchSupervisors
                      .filter((s) => s.active)
                      .map((sup) => (
                        <button
                          key={sup.id}
                          type="button"
                          onClick={() => assignSupervisorToBooking(bk.id, sup.id)}
                          className={`rounded-xl px-3 py-2 text-xs font-semibold min-h-[38px] ${
                            bk.supervisorId === sup.id
                              ? 'bg-[var(--success)] text-white'
                              : 'bg-[var(--primary)] text-white'
                          }`}
                        >
                          {sup.name} ({sup.assignedJobsCount})
                        </button>
                      ))}
                  </div>

                  {bk.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => updateBookingStatus(bk.id, 'declined')}
                      className="rounded-xl border border-[var(--danger)]/45 px-3 py-2 text-xs font-semibold text-[var(--danger)] min-h-[38px]"
                    >
                      Decline
                    </button>
                  )}
                </div>
              </div>
            ))
            )}
            <PaginationBar
              page={jobsPager.page}
              pageSize={jobsPager.pageSize}
              totalItems={jobsPager.totalItems}
              onPageChange={jobsPager.setPage}
              onPageSizeChange={jobsPager.setPageSize}
            />
          </div>
        )}

        {/* TEAM / SUPERVISORS */}
        {section === 'team' && (
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newSupName.trim() || !newSupPhone.trim() || newSupPassword.length < 6) {
                  setSupError('Enter full name, valid mobile number, and password (min 6 characters).');
                  return;
                }
                setSupSaving(true);
                setSupError(null);
                setSupFeedback(null);
                try {
                  const phoneTrimmed = newSupPhone.trim();
                  await provisionSupervisorAccount({
                    branchId: branch.id,
                    name: newSupName.trim(),
                    countryCode: '+91',
                    phone: phoneTrimmed,
                    password: newSupPassword,
                  });
                  setSupFeedback(
                    `Supervisor account created. They can now sign in on the login screen with ${phoneTrimmed} and their password.`
                  );
                  setNewSupName('');
                  setNewSupPhone('+91 ');
                  setNewSupPassword('');
                } catch (err) {
                  setSupError(err instanceof Error ? err.message : 'Unable to create supervisor account.');
                } finally {
                  setSupSaving(false);
                }
              }}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3 text-xs"
            >
              <div>
                <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                  Register &amp; Provision Supervisor Login
                </h3>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  Supervisors sign in from the main login screen using the mobile number and password you set here.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={newSupName}
                  onChange={(e) => setNewSupName(e.target.value)}
                  placeholder="Supervisor Full Name"
                  className="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
                />
                <input
                  type="tel"
                  required
                  value={newSupPhone}
                  onChange={(e) => setNewSupPhone(e.target.value)}
                  placeholder="+91 98490 22330"
                  className="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)] font-mono-num"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newSupPassword}
                  onChange={(e) => setNewSupPassword(e.target.value)}
                  placeholder="Initial Password (min 6 chars)"
                  className="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
                />
                <button
                  type="submit"
                  disabled={supSaving}
                  className="h-11 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] font-bold text-white disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  <span>{supSaving ? 'Creating...' : 'Create Supervisor'}</span>
                </button>
              </div>
              <p className="text-[10px] text-[var(--text-secondary)]">
                Extra supervisor licenses are purchased separately at the current plan price.
              </p>
              {supError && (
                <div className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-3 py-2 text-[var(--danger)] font-medium">
                  {supError}
                </div>
              )}
              {supFeedback && (
                <div className="rounded-xl border border-[var(--success)]/30 bg-[var(--success)]/10 px-3 py-2 text-[var(--success)] font-medium flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{supFeedback}</span>
                </div>
              )}
            </form>

            <DataCollectionToolbar
              search={teamSearch}
              onSearchChange={setTeamSearch}
              searchPlaceholder="Search supervisor serial, name, or mobile..."
              totalCount={branchSupervisors.length}
              filteredCount={filteredTeamSupervisors.length}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
            />

            {supervisorStatusError && (
              <p role="alert" className="text-xs text-[var(--danger)]">
                {supervisorStatusError}
              </p>
            )}

            {viewMode === 'table' ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Serial No.</th>
                      <th className="px-4 py-3 font-semibold">Supervisor</th>
                      <th className="px-4 py-3 font-semibold">Mobile</th>
                      <th className="px-4 py-3 font-semibold text-right">Assigned</th>
                      <th className="px-4 py-3 font-semibold text-right">Completed</th>
                      <th className="px-4 py-3 font-semibold text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {teamPager.pagedItems.map((sup) => (
                      <tr key={sup.id}>
                        <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)]">
                          {supSerials.get(sup.id) || formatOrgSerial('SUP', 1)}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">{sup.name}</td>
                        <td className="px-4 py-3 font-mono-num text-[var(--text-secondary)]">{sup.phone}</td>
                        <td className="px-4 py-3 font-mono-num text-right">{sup.assignedJobsCount}</td>
                        <td className="px-4 py-3 font-mono-num text-right">{sup.completedJobsCount}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={supervisorStatusSavingId === sup.id}
                            onClick={async () => {
                              setSupervisorStatusSavingId(sup.id);
                              setSupervisorStatusError(null);
                              try {
                                await updateSupervisor(sup.id, { active: !sup.active });
                              } catch (error) {
                                setSupervisorStatusError(
                                  error instanceof Error ? error.message : 'Unable to update supervisor status.'
                                );
                              } finally {
                                setSupervisorStatusSavingId(null);
                              }
                            }}
                            className={`rounded-xl px-2.5 py-1 text-[11px] font-bold ${
                              sup.active
                                ? 'bg-[var(--success)]/12 text-[var(--success)]'
                                : 'bg-[var(--danger)]/12 text-[var(--danger)]'
                            } disabled:opacity-50`}
                          >
                            {supervisorStatusSavingId === sup.id
                              ? 'Saving...'
                              : sup.active
                                ? 'Active'
                                : 'Inactive'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {teamPager.pagedItems.map((sup) => (
                  <div
                    key={sup.id}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-[10px] font-mono-num font-bold text-[var(--primary)]">
                          {supSerials.get(sup.id) || formatOrgSerial('SUP', 1)}
                        </div>
                        <h4 className="font-display text-base font-bold text-[var(--text-primary)]">
                          {sup.name}
                        </h4>
                        <p className="text-xs font-mono-num text-[var(--text-secondary)]">{sup.phone}</p>
                      </div>
                      <button
                        type="button"
                        disabled={supervisorStatusSavingId === sup.id}
                        onClick={async () => {
                          setSupervisorStatusSavingId(sup.id);
                          setSupervisorStatusError(null);
                          try {
                            await updateSupervisor(sup.id, { active: !sup.active });
                          } catch (error) {
                            setSupervisorStatusError(
                              error instanceof Error ? error.message : 'Unable to update supervisor status.'
                            );
                          } finally {
                            setSupervisorStatusSavingId(null);
                          }
                        }}
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold min-h-[36px] ${
                          sup.active
                            ? 'bg-[var(--success)]/12 text-[var(--success)]'
                            : 'bg-[var(--danger)]/12 text-[var(--danger)]'
                        } disabled:opacity-50`}
                      >
                        {supervisorStatusSavingId === sup.id
                          ? 'Saving...'
                          : sup.active
                            ? 'Active'
                            : 'Inactive'}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs text-[var(--text-secondary)] font-mono-num">
                      <div>
                        Assigned: <strong className="text-[var(--text-primary)]">{sup.assignedJobsCount}</strong>
                      </div>
                      <div>
                        Completed: <strong className="text-[var(--text-primary)]">{sup.completedJobsCount}</strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <PaginationBar
              compact
              page={teamPager.page}
              pageSize={teamPager.pageSize}
              totalItems={teamPager.totalItems}
              onPageChange={teamPager.setPage}
              onPageSizeChange={teamPager.setPageSize}
            />
          </div>
        )}

        {/* BRANCHES & CUSTOMER LOGS */}
        {section === 'branches' && (
          <div className="space-y-4">
            <div className="flex items-center gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-sm">
              {[
                { id: 'branches', label: 'Branches' },
                { id: 'customers', label: 'Customers' },
                { id: 'history', label: 'History' },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setBranchLogTab(st.id as typeof branchLogTab)}
                  className={`flex-1 rounded-xl py-2 text-xs font-semibold min-h-[40px] ${
                    branchLogTab === st.id ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <DataCollectionToolbar
              search={branchTabSearch}
              onSearchChange={setBranchTabSearch}
              viewMode={branchLogTab === 'branches' ? viewMode : undefined}
              onViewModeChange={branchLogTab === 'branches' ? setViewMode : undefined}
              searchPlaceholder={
                branchLogTab === 'branches'
                  ? 'Search branch serial, name, area or brand...'
                  : 'Search serial no., vehicle, or service...'
              }
            />

            {branchLogTab === 'branches' && (
              <div className="space-y-3">
                {viewMode === 'table' ? (
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Serial No.</th>
                          <th className="px-4 py-3 font-semibold">Branch</th>
                          <th className="px-4 py-3 font-semibold">Brand / Area</th>
                          <th className="px-4 py-3 font-semibold">Capacity</th>
                          <th className="px-4 py-3 font-semibold text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)]">
                        {branchesPager.pagedItems.map((b) => (
                          <tr key={b.id} className={b.id === branch.id ? 'bg-[var(--primary)]/5' : ''}>
                            <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)]">
                              {showroomSerials.get(b.id) || formatOrgSerial('SHW', 1)}
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-semibold text-[var(--text-primary)]">{b.name}</div>
                              <div className="text-[var(--text-secondary)]">{b.address}</div>
                            </td>
                            <td className="px-4 py-3 text-[var(--text-secondary)]">{b.brand} · {b.area}</td>
                            <td className="px-4 py-3 font-mono-num">
                              {b.capacityPerSlot}/slot · Extra Sups: {b.extraSupervisorsCount}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <span className="font-mono-num font-bold text-[var(--success)]">ACTIVE</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {branchesPager.pagedItems.map((b) => (
                      <div
                        key={b.id}
                        className={`rounded-2xl border p-4 shadow-sm space-y-2 bg-[var(--surface)] ${
                          b.id === branch.id ? 'border-[var(--primary)]' : 'border-[var(--border)]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[var(--warning)] font-bold">
                            {showroomSerials.get(b.id) || formatOrgSerial('SHW', 1)} · {b.brand} · {b.area}
                          </span>
                          <span className="font-mono-num font-bold text-[var(--success)]">ACTIVE</span>
                        </div>
                        <h3 className="font-display text-base font-bold text-[var(--text-primary)]">{b.name}</h3>
                        <p className="text-xs text-[var(--text-secondary)]">{b.address}</p>
                        <div className="flex items-center justify-between pt-2 border-t border-[var(--border)] text-xs">
                          <span className="font-mono-num text-[var(--text-primary)]">
                            {b.capacityPerSlot}/slot · Extra Sups: {b.extraSupervisorsCount}
                          </span>
                          {demoMode && (
                            <button
                              type="button"
                              onClick={() => setActiveShowroomId(b.id)}
                              className="text-[var(--primary)] font-bold"
                            >
                              {b.id === branch.id ? 'Active' : 'Switch'}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <PaginationBar
                  compact
                  page={branchesPager.page}
                  pageSize={branchesPager.pageSize}
                  totalItems={branchesPager.totalItems}
                  onPageChange={branchesPager.setPage}
                  onPageSizeChange={branchesPager.setPageSize}
                />
              </div>
            )}

            {(branchLogTab === 'customers' || branchLogTab === 'history') && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border)] text-[var(--text-secondary)]">
                      <tr>
                        <th className="px-4 py-3">Serial No.</th>
                        <th className="px-4 py-3">Vehicle</th>
                        <th className="px-4 py-3">Service</th>
                        <th className="px-4 py-3">Status / Date</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {branchLogTab === 'customers'
                        ? branchCustomersPager.pagedItems.map((b) => (
                            <tr key={b.id}>
                              <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)]">
                                {bookingSerials.get(b.id) || formatOrgSerial('BK', 1, b.code)}
                              </td>
                              <td className="px-4 py-3">
                                <div className="font-semibold text-[var(--text-primary)]">{b.riderName}</div>
                                <div className="text-[var(--text-secondary)]">{b.vehicleLabel}</div>
                              </td>
                              <td className="px-4 py-3 text-[var(--text-secondary)]">{b.serviceType}</td>
                              <td className="px-4 py-3 font-mono-num text-[var(--success)] uppercase">
                                {b.status.replace(/_/g, ' ')}
                              </td>
                              <td className="px-4 py-3 text-right font-mono-num font-bold">
                                ₹{b.estimatedCost}
                              </td>
                            </tr>
                          ))
                        : historyPager.pagedItems.map((h, hIdx) => (
                            <tr key={h.id}>
                              <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)]">
                                {formatOrgSerial('INV', hIdx + 1, h.invoiceId)}
                              </td>
                              <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">
                                {h.vehicleLabel}
                              </td>
                              <td className="px-4 py-3 text-[var(--text-secondary)]">{h.serviceCategory}</td>
                              <td className="px-4 py-3 font-mono-num text-[var(--text-secondary)]">{h.date}</td>
                              <td className="px-4 py-3 text-right font-mono-num font-bold text-[var(--success)]">
                                ₹{h.cost}
                              </td>
                            </tr>
                          ))}
                    </tbody>
                  </table>
                </div>
                {branchLogTab === 'customers' ? (
                  <PaginationBar
                    page={branchCustomersPager.page}
                    pageSize={branchCustomersPager.pageSize}
                    totalItems={branchCustomersPager.totalItems}
                    onPageChange={branchCustomersPager.setPage}
                    onPageSizeChange={branchCustomersPager.setPageSize}
                  />
                ) : (
                  <PaginationBar
                    page={historyPager.page}
                    pageSize={historyPager.pageSize}
                    totalItems={historyPager.totalItems}
                    onPageChange={historyPager.setPage}
                    onPageSizeChange={historyPager.setPageSize}
                  />
                )}
              </div>
            )}
          </div>
        )}

            {section === 'services' && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
                <BranchServiceCatalogSettings
                  services={branch.serviceCatalog || []}
                  onCreate={(service) => createOutletService(branch.id, service)}
                  onUpdate={(serviceId, patch) =>
                    updateOutletService(branch.id, serviceId, patch)
                  }
                />
              </div>
            )}

            {section === 'spares' && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
                {demoMode ? (
                  <p className="text-xs text-[var(--text-secondary)]">Live inventory management is available after signing in to a partner account.</p>
                ) : (
                  <BranchSpareInventorySettings branchId={branch.id} branchType="SHOWROOM" />
                )}
              </div>
            )}

            {section === 'subscription' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  {(['Monthly', 'Yearly'] as const).map((cad) => (
                    <button
                      key={cad}
                      type="button"
                      onClick={() => setBillingCadence(cad)}
                      className={`flex-1 h-11 rounded-xl text-xs font-bold ${
                        billingCadence === cad
                          ? 'bg-[var(--primary)] text-white'
                          : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {cad} Billing
                    </button>
                  ))}
                </div>

                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-3 text-xs">
                  <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                    {branch.name} — Branch Plan Breakdown
                  </h3>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">
                      Showroom Plan (1 Manager + 1 Supervisor)
                    </span>
                    <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                      {selectedBranchPlan
                        ? `₹${selectedBranchPlan.priceInr.toLocaleString('en-IN')} / ${billingCadence === 'Monthly' ? 'mo' : 'yr'}`
                        : 'Unavailable'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">
                      Extra Supervisors ({extraSups} ×{' '}
                      {selectedExtraPlan
                        ? `₹${selectedExtraPlan.priceInr.toLocaleString('en-IN')}/${billingCadence === 'Monthly' ? 'mo' : 'yr'}`
                        : 'unavailable'}
                      )
                    </span>
                    <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                      ₹{(extraSups * (selectedExtraPlan?.priceInr || 0)).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between pt-3 border-t border-[var(--border)] text-base font-bold">
                    <span>Estimated total including seats</span>
                    <span className="font-mono-num text-[var(--success)]">
                      ₹{(billingCadence === 'Monthly' ? monthlyBranchTotal : yearlyBranchTotal).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="text-[var(--text-secondary)]">
                    Extra supervisor licenses are purchased separately below; this total is not charged in one checkout.
                  </p>
                  <button
                    type="button"
                    disabled={!selectedBranchPlan || subscriptionSavingId !== null}
                    onClick={() => {
                      if (!selectedBranchPlan) return;
                      setSubscriptionSavingId('branch');
                      void purchaseOutletSubscription(branch.id, selectedBranchPlan).finally(() =>
                        setSubscriptionSavingId(null)
                      );
                    }}
                    className="w-full h-11 rounded-xl bg-[var(--primary)] text-xs font-bold text-white disabled:opacity-50"
                  >
                    {subscriptionSavingId === 'branch'
                      ? 'Opening secure checkout…'
                      : `${branch.subscriptionStatus === 'active' ? 'Renew / Switch' : 'Purchase'} ${billingCadence} Base Plan · ₹${selectedBranchPlan?.priceInr.toLocaleString('en-IN') || '—'}`}
                  </button>
                  <p className="text-[var(--text-secondary)]">
                    Payments are one-time. The branch renews manually after the displayed renewal date.
                  </p>
                </div>

                {extraSupervisors.length > 0 && (
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-2 text-xs">
                    <div className="font-bold text-[var(--text-primary)]">Extra Supervisor Licenses</div>
                    {extraSupervisors.map((supervisor) => (
                      <div
                        key={supervisor.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-2.5"
                      >
                        <div>
                          <div className="font-semibold text-[var(--text-primary)]">{supervisor.name}</div>
                          <div className="text-[var(--text-secondary)]">
                            {supervisor.subscriptionStatus === 'active' ? 'License active' : 'License not active'}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!selectedExtraPlan || subscriptionSavingId !== null}
                          onClick={() => {
                            if (!selectedExtraPlan) return;
                            setSubscriptionSavingId(supervisor.id);
                            void purchaseOutletSubscription(branch.id, selectedExtraPlan, supervisor.id).finally(() =>
                              setSubscriptionSavingId(null)
                            );
                          }}
                          className="min-h-9 rounded-lg bg-[var(--primary)] px-3 text-[10px] font-bold text-white disabled:opacity-50"
                        >
                          {subscriptionSavingId === supervisor.id
                            ? 'Opening checkout…'
                            : `${supervisor.subscriptionStatus === 'active' ? 'Renew' : 'Purchase'} ${billingCadence} License`}
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3 text-xs">
                  <div className="font-bold text-[var(--text-primary)]">Branch Invoices</div>
                  <DataCollectionToolbar
                    search={invoiceSearch}
                    onSearchChange={setInvoiceSearch}
                    searchPlaceholder="Search invoice serial, plan or date..."
                    totalCount={branchInvoices.length}
                    filteredCount={filteredBranchInvoices.length}
                    viewMode={viewMode}
                    onViewModeChange={setViewMode}
                  />
                  {filteredBranchInvoices.length === 0 ? (
                    <p className="text-[var(--text-secondary)]">
                      {branchInvoices.length === 0 ? 'No subscription invoices yet.' : 'No invoices match your search.'}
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
                                ₹{inv.amount.toLocaleString('en-IN')} · {inv.status}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {invoicesPager.pagedItems.map((inv) => (
                        <div
                          key={inv.id}
                          className="flex justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-2.5"
                        >
                          <span>
                            <strong className="font-mono-num text-[var(--primary)]">
                              {invoiceSerials.get(inv.id) || formatOrgSerial('INV', 1, inv.id)}
                            </strong>{' '}
                            · {inv.planName} · {inv.date}
                          </span>
                          <span className="font-mono-num font-bold text-[var(--success)]">
                            ₹{inv.amount.toLocaleString('en-IN')} · {inv.status} · renews {inv.renewalDate}
                          </span>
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

            {section === 'reports' && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-4">
                <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Service Categories &amp; Monthly Volume
                </h3>
                {categoryChartData.length === 0 ? (
                  <div className="h-64 flex items-center justify-center text-sm text-[var(--text-secondary)]">
                    No bookings are scheduled for this month.
                  </div>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={categoryChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#303844' : '#E5E7EB'} />
                        <XAxis dataKey="name" stroke={isDark ? '#A9B0BA' : '#68717D'} fontSize={12} />
                        <YAxis stroke={isDark ? '#A9B0BA' : '#68717D'} fontSize={12} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: isDark ? '#1D232C' : '#FFFFFF',
                            borderColor: isDark ? '#303844' : '#E5E7EB',
                            color: isDark ? '#F5F6F8' : '#222831',
                            fontSize: '12px',
                            borderRadius: '12px',
                          }}
                        />
                        <Bar dataKey="jobs" fill="#D92732" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            )}

            {section === 'settings' && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-4 text-xs">
                <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Branch Settings &amp; Appearance
                </h3>
                <BranchScheduleSettings
                  workingHours={branch.workingHours}
                  slotIntervalMins={branch.slotIntervalMins}
                  onSave={(workingHours, slotIntervalMins) =>
                    saveOutletSchedule(branch.id, workingHours, slotIntervalMins)
                  }
                />
                <BranchCapacitySettings
                  capacityPerSlot={branch.capacityPerSlot}
                  maxCapacity={12}
                  onSave={(slotsPerWindow) => saveOutletCapacity(branch.id, slotsPerWindow)}
                />
                <div className="pt-2 border-t border-[var(--border)] space-y-2">
                  <div className="font-semibold text-[var(--text-primary)]">App Theme</div>
                  <ThemeSwitcherControl />
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full h-11 flex items-center justify-center gap-2 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 font-bold text-[var(--danger)]"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
              </div>
            )}
      </div>
    </DesktopSidebarShell>
  );
};
