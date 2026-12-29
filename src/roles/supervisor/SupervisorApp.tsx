import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Plus,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { SERVICE_TYPES } from '../../data/seedData';
import { BookingStatus } from '../../types/bikesos';
import { DesktopSidebarShell, DesktopNavGroup } from '../../components/desktop/DesktopSidebarShell';
import { AdminViewMode, DataCollectionToolbar, PaginationBar, usePagination } from '../../components/common/DataTableControls';
import { BottomSheet } from '../../components/mobile/BottomSheet';
import { ThemeSwitcherControl } from '../../components/mobile/ThemeSwitcherControl';
import { buildSerialLookup, formatOrgSerial } from '../../utils/serial';

type SupTab = 'dashboard' | 'my_jobs' | 'mechanics' | 'walk_ins' | 'profile';

const STATUS_FLOW: { status: BookingStatus; label: string }[] = [
  { status: 'not_started', label: 'Not Started' },
  { status: 'inspection', label: 'Inspection' },
  { status: 'in_progress', label: 'In Progress' },
  { status: 'waiting_for_parts', label: 'Wait Parts' },
  { status: 'waiting_for_approval', label: 'Wait Approval' },
  { status: 'quality_check', label: 'Quality Check' },
  { status: 'ready', label: 'Ready' },
  { status: 'completed', label: 'Completed' },
];

const NEXT_BOOKING_STATUSES: Partial<Record<BookingStatus, BookingStatus[]>> = {
  pending: ['confirmed', 'declined'],
  confirmed: ['not_started', 'inspection', 'in_progress', 'cancelled'],
  not_started: ['inspection', 'in_progress', 'cancelled'],
  inspection: ['in_progress', 'waiting_for_parts', 'quality_check'],
  in_progress: ['waiting_for_parts', 'quality_check'],
  waiting_for_parts: ['in_progress', 'cancelled'],
  waiting_for_approval: [],
  quality_check: ['ready', 'in_progress'],
  ready: ['completed', 'in_progress'],
  completed: [],
  declined: [],
  cancelled: [],
};

export const SupervisorApp: React.FC = () => {
  const {
    demoMode,
    supervisors,
    activeSupervisorId,
    setActiveSupervisorId,
    outlets,
    bookings,
    mechanics,
    addMechanic,
    updateMechanic,
    assignMechanicToBooking,
    updateBookingStatus,
    requestAdditionalWorkApproval,
    createBooking,
    logout,
  } = useAppState();

  const supervisor = supervisors.find((s) => s.id === activeSupervisorId) || supervisors[0];
  const branch = outlets.find((o) => o.id === supervisor?.branchId) || outlets[0];
  const teamMechanics = useMemo(
    () => (branch ? mechanics.filter((m) => m.outletId === branch.id) : []),
    [branch?.id, mechanics]
  );
  const walkInServices = useMemo(
    () => {
      const catalog = branch?.serviceCatalog?.filter((service) => service.isActive !== false) || [];
      if (catalog.length > 0 || !demoMode) return catalog;
      return SERVICE_TYPES.map((name, index) => ({
        id: `demo-service-${index}`,
        name,
        category: 'Service',
        basePriceInr: 850,
        durationMins: 90,
      }));
    },
    [branch?.serviceCatalog, demoMode]
  );
  const availableMechanics = useMemo(
    () => teamMechanics.filter((mechanic) => mechanic.status === 'available'),
    [teamMechanics]
  );

  const [tab, setTab] = useState<SupTab>('dashboard');
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [approvalJobId, setApprovalJobId] = useState<string | null>(null);
  const [approvalDesc, setApprovalDesc] = useState('');
  const [approvalCost, setApprovalCost] = useState(650);

  const [walkCustomer, setWalkCustomer] = useState('');
  const [walkBike, setWalkBike] = useState('');
  const [walkServiceId, setWalkServiceId] = useState('');
  const [walkMech, setWalkMech] = useState('');
  const [walkDone, setWalkDone] = useState(false);
  const [walkSaving, setWalkSaving] = useState(false);
  const [walkError, setWalkError] = useState<string | null>(null);

  const [newMechName, setNewMechName] = useState('');
  const [newMechPhone, setNewMechPhone] = useState('');
  const [newMechSkill, setNewMechSkill] = useState('General Service');
  const [mechanicSaving, setMechanicSaving] = useState(false);
  const [mechanicError, setMechanicError] = useState<string | null>(null);
  const [jobSearch, setJobSearch] = useState('');
  const [jobStatusFilter, setJobStatusFilter] = useState('all');
  const [mechSearch, setMechSearch] = useState('');
  const [mechStatusFilter, setMechStatusFilter] = useState('all');
  const [historySearch, setHistorySearch] = useState('');
  const [viewMode, setViewMode] = useState<AdminViewMode>('table');

  useEffect(() => {
    if (!walkInServices.some((service) => service.id === walkServiceId)) {
      setWalkServiceId(walkInServices[0]?.id || '');
    }
    if (!availableMechanics.some((mechanic) => mechanic.id === walkMech)) {
      setWalkMech(availableMechanics[0]?.id || '');
    }
  }, [walkInServices, walkServiceId, availableMechanics, walkMech]);

  const selectedWalkInService = walkInServices.find((service) => service.id === walkServiceId);

  const safeSupId = supervisor?.id || '';
  const bookingSerials = useMemo(
    () => buildSerialLookup(bookings, 'BK', (item) => item.code),
    [bookings]
  );
  const mechSerials = useMemo(() => buildSerialLookup(mechanics, 'MEC'), [mechanics]);

  const myJobs = useMemo(
    () =>
      bookings.filter(
        (b) => b.supervisorId === safeSupId && b.status !== 'completed' && b.status !== 'declined'
      ),
    [bookings, safeSupId]
  );
  const filteredMyJobs = useMemo(() => {
    const q = jobSearch.trim().toLowerCase();
    return myJobs.filter((j) => {
      if (jobStatusFilter !== 'all' && j.status !== jobStatusFilter) return false;
      if (!q) return true;
      return (
        (bookingSerials.get(j.id) || '').toLowerCase().includes(q) ||
        j.riderName.toLowerCase().includes(q) ||
        j.vehicleLabel.toLowerCase().includes(q) ||
        j.serviceType.toLowerCase().includes(q)
      );
    });
  }, [myJobs, jobSearch, jobStatusFilter, bookingSerials]);
  const jobsPager = usePagination(filteredMyJobs, 8, [jobSearch, jobStatusFilter, safeSupId]);

  const filteredTeamMechanics = useMemo(() => {
    const q = mechSearch.trim().toLowerCase();
    return teamMechanics.filter((m) => {
      if (mechStatusFilter !== 'all' && m.status !== mechStatusFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.skill.toLowerCase().includes(q) ||
        (mechSerials.get(m.id) || '').toLowerCase().includes(q)
      );
    });
  }, [teamMechanics, mechSearch, mechStatusFilter, mechSerials]);
  const mechsPager = usePagination(filteredTeamMechanics, 9, [mechSearch, mechStatusFilter, branch?.id]);

  const completedJobs = useMemo(
    () => bookings.filter((b) => b.supervisorId === safeSupId && b.status === 'completed'),
    [bookings, safeSupId]
  );
  const filteredCompletedJobs = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return completedJobs;
    return completedJobs.filter(
      (j) =>
        (bookingSerials.get(j.id) || '').toLowerCase().includes(q) ||
        j.riderName.toLowerCase().includes(q) ||
        j.vehicleLabel.toLowerCase().includes(q) ||
        (j.mechanicName || '').toLowerCase().includes(q)
    );
  }, [completedJobs, historySearch, bookingSerials]);
  const completedPager = usePagination(filteredCompletedJobs, 10, [historySearch, safeSupId]);

  if (!supervisor || !branch) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex items-center justify-center p-6">
        <div className="max-w-sm w-full rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center space-y-4 shadow-sm">
          <ClipboardCheck className="w-8 h-8 text-[var(--primary)] mx-auto" />
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
            No Supervisor Assignment
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            No showroom supervisor bay is assigned to this account yet.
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

  const handleWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkCustomer.trim() || !selectedWalkInService || !walkMech || walkSaving) return;
    setWalkSaving(true);
    setWalkError(null);
    try {
      await createBooking({
        outletId: branch.id,
        serviceId: selectedWalkInService.id,
        serviceType: selectedWalkInService.name,
        problemDescription: 'Walk-in showroom bay intake',
        date: new Date().toISOString().slice(0, 10),
        timeSlot: 'Walk-In',
        sparesRequested: [],
        estimatedCost: selectedWalkInService.basePriceInr,
        isWalkIn: true,
        riderName: walkCustomer.trim(),
        vehicleLabel: walkBike,
        mechanicId: walkMech || teamMechanics[0]?.id,
      });
      setWalkCustomer('');
      setWalkDone(true);
    } catch (error) {
      setWalkError(error instanceof Error ? error.message : 'Unable to create the walk-in job.');
    } finally {
      setWalkSaving(false);
    }
  };

  const navGroups: DesktopNavGroup[] = [
    {
      label: 'Service Bay',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'my_jobs', label: 'My Assigned Jobs', icon: ClipboardCheck, badge: myJobs.length || undefined },
        { id: 'walk_ins', label: 'Walk-In Intake', icon: Wrench },
        { id: 'mechanics', label: 'Bay Mechanics', icon: Users },
      ],
    },
    {
      label: 'Account',
      items: [{ id: 'profile', label: 'History & Profile', icon: User }],
    },
  ];

  const tabMeta: Record<SupTab, { title: string; subtitle: string }> = {
    dashboard: { title: `${supervisor.name} — Bay Dashboard`, subtitle: `Supervisor · ${branch.name}` },
    my_jobs: { title: 'My Assigned Bay Jobs', subtitle: `${myJobs.length} active jobs in progress` },
    walk_ins: { title: 'Walk-In Bay Intake', subtitle: 'Register walk-in customers & assign available mechanics' },
    mechanics: { title: 'Bay Mechanics', subtitle: `${availableMechanics.length} of ${teamMechanics.length} mechanics available` },
    profile: { title: 'Completed History & Settings', subtitle: `${completedJobs.length} completed jobs` },
  };

  return (
    <DesktopSidebarShell
      portalName="Bay Supervisor"
      title={tabMeta[tab].title}
      subtitle={tabMeta[tab].subtitle}
      navGroups={navGroups}
      activeId={tab}
      onSelect={(t) => setTab(t as SupTab)}
      sidebarContext={
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)]/70 p-2.5 space-y-1">
          <div className="text-xs font-semibold text-[var(--text-primary)] truncate">{branch.name}</div>
          <div className="text-[10px] text-[var(--text-secondary)]">
            {myJobs.length} active · {availableMechanics.length} mechanics free
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* DASHBOARD TAB */}
        {tab === 'dashboard' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Active Jobs', value: myJobs.length, accent: 'text-[var(--primary)]' },
                {
                  label: 'Free Mechanics',
                  value: teamMechanics.filter((m) => m.status === 'available').length,
                  accent: 'text-[var(--success)]',
                },
                {
                  label: 'Waiting Approval',
                  value: myJobs.filter((j) => j.status === 'waiting_for_approval').length,
                  accent: 'text-[var(--warning)]',
                },
                { label: 'Completed', value: completedJobs.length, accent: 'text-[var(--text-primary)]' },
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

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                  Assigned Workshop Bays
                </h3>
                <button
                  type="button"
                  onClick={() => setTab('my_jobs')}
                  className="text-xs font-semibold text-[var(--primary)]"
                >
                  Open All ({myJobs.length}) →
                </button>
              </div>
              {myJobs.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)] py-4 text-center">
                  No active jobs assigned right now. Intake a walk-in or receive a job from your Manager.
                </p>
              ) : (
                myJobs.slice(0, 3).map((job) => (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => setTab('my_jobs')}
                    className="w-full flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 text-left"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {job.riderName} · {job.vehicleLabel}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] truncate">
                        {job.mechanicName ? `Mechanic: ${job.mechanicName}` : 'Unassigned'} · {job.serviceType}
                      </div>
                    </div>
                    <span className="font-mono-num text-[11px] font-bold uppercase text-[var(--warning)] shrink-0">
                      {job.status.replace(/_/g, ' ')}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {/* MY JOBS TAB */}
        {tab === 'my_jobs' && (
          <div className="space-y-4">
            <DataCollectionToolbar
              search={jobSearch}
              onSearchChange={setJobSearch}
              searchPlaceholder="Search serial no., rider, bike or service..."
              totalCount={myJobs.length}
              filteredCount={filteredMyJobs.length}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              filters={[
                {
                  id: 'sup-job-status',
                  label: 'Status',
                  value: jobStatusFilter,
                  onChange: setJobStatusFilter,
                  options: [
                    { value: 'all', label: 'All statuses' },
                    ...STATUS_FLOW.filter((s) => s.status !== 'completed').map((s) => ({
                      value: s.status,
                      label: s.label,
                    })),
                  ],
                },
              ]}
            />
            {filteredMyJobs.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center text-xs text-[var(--text-secondary)] shadow-sm">
                {myJobs.length === 0
                  ? `No pending jobs assigned to ${supervisor.name} right now.`
                  : 'No assigned jobs match your search filters.'}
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
                      <th className="px-4 py-3 font-semibold">Mechanic</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {jobsPager.pagedItems.map((job) => (
                      <tr key={job.id} className="hover:bg-[var(--surface-secondary)]/50">
                        <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)] whitespace-nowrap">
                          {bookingSerials.get(job.id) || formatOrgSerial('BK', 1, job.code)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[var(--text-primary)]">{job.riderName}</div>
                          <div className="text-[var(--text-secondary)]">{job.vehicleLabel}</div>
                        </td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{job.serviceType}</td>
                        <td className="px-4 py-3 font-mono-num text-[var(--text-secondary)] whitespace-nowrap">
                          {job.date} · {job.timeSlot}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={job.mechanicId || ''}
                            onChange={(e) => {
                              if (e.target.value) assignMechanicToBooking(job.id, e.target.value);
                            }}
                            className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2 text-[11px]"
                          >
                            <option value="">Assign…</option>
                            {teamMechanics.map((m) => (
                              <option key={m.id} value={m.id} disabled={m.status !== 'available' && job.mechanicId !== m.id}>
                                {m.name} ({m.status})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={job.status}
                            onChange={(e) =>
                              updateBookingStatus(job.id, e.target.value as BookingStatus, notesDraft[job.id] ?? job.technicianNotes)
                            }
                            className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2 text-[11px] font-semibold"
                          >
                            <option value={job.status}>{job.status.replace(/_/g, ' ')}</option>
                            {(NEXT_BOOKING_STATUSES[job.status] || []).map((next) => (
                              <option key={next} value={next}>
                                {next.replace(/_/g, ' ')}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setApprovalJobId(job.id)}
                            disabled={job.status !== 'inspection' && job.status !== 'in_progress'}
                            className="rounded-lg border border-[var(--warning)]/45 bg-[var(--warning)]/12 px-2.5 py-1 text-[11px] font-semibold text-[var(--warning)] disabled:opacity-45"
                          >
                            Ask Approval
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              jobsPager.pagedItems.map((job) => (
                <div
                  key={job.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 shadow-sm space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-mono-num text-[var(--text-secondary)]">
                        {bookingSerials.get(job.id) || formatOrgSerial('BK', 1, job.code)} · {job.date} {job.timeSlot} {job.isWalkIn ? '· WALK-IN' : ''}
                      </div>
                      <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                        {job.riderName} — {job.vehicleLabel}
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {job.serviceType} · {job.problemDescription}
                      </p>
                    </div>
                    <span className="font-mono-num text-xs font-bold uppercase text-[var(--warning)]">
                      {job.status.replace(/_/g, ' ')}
                    </span>
                  </div>

                  {/* Mechanic 1-tap assignment */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      Assign to Mechanic (No mechanic login required)
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {teamMechanics.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => assignMechanicToBooking(job.id, m.id)}
                          disabled={m.status !== 'available' && job.mechanicId !== m.id}
                          className={`rounded-xl border px-3.5 py-2 text-xs font-semibold min-h-[40px] transition-colors ${
                            job.mechanicId === m.id
                              ? 'border-[var(--success)] bg-[var(--success)] text-white'
                              : 'border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-primary)] disabled:opacity-45'
                          }`}
                        >
                          {m.name} · {m.activeJobsCount > 0 ? `${m.activeJobsCount} active` : 'Free'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Job Status Workflow */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      Workshop Status
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {STATUS_FLOW.filter(
                        (sf) =>
                          sf.status === job.status ||
                          NEXT_BOOKING_STATUSES[job.status]?.includes(sf.status)
                      ).map((sf) => (
                        <button
                          key={sf.status}
                          type="button"
                          onClick={() =>
                            updateBookingStatus(
                              job.id,
                              sf.status,
                              notesDraft[job.id] ?? job.technicianNotes
                            )
                          }
                          className={`rounded-xl px-3 py-1.5 text-xs font-medium min-h-[36px] ${
                            job.status === sf.status
                              ? 'bg-[var(--primary)] text-white font-semibold'
                              : 'border border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {sf.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-2 border-t border-[var(--border)]">
                    <input
                      type="text"
                      value={notesDraft[job.id] ?? job.technicianNotes ?? ''}
                      onChange={(e) => setNotesDraft({ ...notesDraft, [job.id]: e.target.value })}
                      placeholder="Repair notes, parts used, findings..."
                      className="md:col-span-6 h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateBookingStatus(job.id, job.status, notesDraft[job.id] ?? job.technicianNotes)
                      }
                      className="md:col-span-2 h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] text-xs font-semibold text-[var(--text-primary)]"
                    >
                      Save Notes
                    </button>
                    <button
                      type="button"
                      onClick={() => setApprovalJobId(job.id)}
                      disabled={job.status !== 'inspection' && job.status !== 'in_progress'}
                      className="md:col-span-2 h-11 rounded-xl border border-[var(--warning)]/45 bg-[var(--warning)]/12 text-xs font-semibold text-[var(--warning)] disabled:opacity-45"
                    >
                      Ask Approval
                    </button>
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

        {/* MECHANICS TAB */}
        {tab === 'mechanics' && (
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newMechName.trim() || !newMechPhone.trim() || mechanicSaving) return;
                setMechanicSaving(true);
                setMechanicError(null);
                try {
                  await addMechanic({
                    outletId: branch.id,
                    supervisorId: supervisor.id,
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
                placeholder="Add mechanic name (e.g. Karthik)"
                className="flex-1 h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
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
                placeholder="Skill"
                className="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
              />
              <button
                type="submit"
                disabled={mechanicSaving}
                className="h-11 inline-flex items-center justify-center gap-1 rounded-xl bg-[var(--primary)] px-4 font-bold text-white disabled:opacity-50"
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
              searchPlaceholder="Search mechanic serial, name, or skill..."
              totalCount={teamMechanics.length}
              filteredCount={filteredTeamMechanics.length}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              filters={[
                {
                  id: 'sup-mech-status',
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
                      <th className="px-4 py-3 font-semibold">Mechanic</th>
                      <th className="px-4 py-3 font-semibold">Skill</th>
                      <th className="px-4 py-3 font-semibold text-right">Active</th>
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
                        <td className="px-4 py-3 font-mono-num text-right">{m.activeJobsCount}</td>
                        <td className="px-4 py-3 font-mono-num text-right">{m.completedJobsCount}</td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={`text-xs font-bold ${
                              m.status === 'available' ? 'text-[var(--success)]' : 'text-[var(--warning)]'
                            }`}
                          >
                            {m.status.toUpperCase()}
                          </span>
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
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-mono-num font-bold text-[var(--primary)]">
                          {mechSerials.get(m.id) || formatOrgSerial('MEC', 1)}
                        </div>
                        <input
                          type="text"
                          defaultValue={m.name}
                          onBlur={async (e) => {
                            const input = e.currentTarget;
                            const name = input.value.trim();
                            if (!name || name === m.name) return;
                            setMechanicError(null);
                            try {
                              await updateMechanic(m.id, { name });
                            } catch (error) {
                              input.value = m.name;
                              setMechanicError(
                                error instanceof Error ? error.message : 'Unable to update mechanic.'
                              );
                            }
                          }}
                          className="w-full bg-transparent font-display text-base font-bold text-[var(--text-primary)] focus:outline-none border-b border-transparent focus:border-[var(--primary)]"
                        />
                      </div>
                      <span
                        className={`text-xs font-bold ${
                          m.status === 'available' ? 'text-[var(--success)]' : 'text-[var(--warning)]'
                        }`}
                      >
                        {m.status.toUpperCase()}
                      </span>
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">{m.skill}</div>
                    <div className="text-xs font-mono-num text-[var(--text-secondary)]">
                      Active: {m.activeJobsCount} · Completed: {m.completedJobsCount}
                    </div>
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

        {/* WALK-IN TAB */}
        {tab === 'walk_ins' && (
          <form
            onSubmit={handleWalkIn}
            className="max-w-xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-4 text-xs"
          >
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Create Showroom Walk-In Job
            </h3>
            <input
              type="text"
              required
              value={walkCustomer}
              onChange={(e) => setWalkCustomer(e.target.value)}
              placeholder="Customer Name"
              className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
            />
            <input
              type="text"
              required
              value={walkBike}
              onChange={(e) => setWalkBike(e.target.value)}
              placeholder="Vehicle model · registration number"
              className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={walkServiceId}
                onChange={(e) => setWalkServiceId(e.target.value)}
                required
                className="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
              >
                {walkInServices.map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.name} · ₹{service.basePriceInr}
                  </option>
                ))}
              </select>
              <select
                value={walkMech}
                onChange={(e) => setWalkMech(e.target.value)}
                required
                className="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
              >
                {availableMechanics.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            {!selectedWalkInService || availableMechanics.length === 0 ? (
              <p className="text-xs text-[var(--warning)]">
                Configure an active service and an available mechanic for this branch before registering a walk-in.
              </p>
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">
                Base service estimate: ₹{selectedWalkInService.basePriceInr}. Any additional repairs require rider approval.
              </p>
            )}
            <button
              type="submit"
              disabled={walkSaving || !selectedWalkInService || !walkMech}
              className="w-full h-12 rounded-xl bg-[var(--primary)] font-bold text-white disabled:opacity-50"
            >
              {walkSaving ? 'Creating Walk-In Job...' : 'Create Walk-In Job & Assign Mechanic'}
            </button>
            {walkError && (
              <p className="text-xs text-[var(--danger)]" role="alert">
                {walkError}
              </p>
            )}
            {walkDone && (
              <div className="rounded-xl bg-[var(--success)]/12 border border-[var(--success)]/35 p-3 text-[var(--success)] font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" /> Walk-in job added to My Jobs &amp; branch reports!
              </div>
            )}
          </form>
        )}

        {/* PROFILE & HISTORY TAB */}
        {tab === 'profile' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                    {supervisor.name}
                  </h3>
                  <p className="text-[var(--text-secondary)]">
                    {branch.name} · {supervisor.phone}
                  </p>
                </div>
                <span className="font-mono-num font-bold text-[var(--success)]">
                  {supervisor.completedJobsCount} Done
                </span>
              </div>

              {demoMode && (
                <div>
                  <label className="block text-[var(--text-secondary)] font-medium mb-1">
                    Preview Supervisor Profile
                  </label>
                  <select
                    value={supervisor.id}
                    onChange={(e) => setActiveSupervisorId(e.target.value)}
                    className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 font-semibold text-[var(--text-primary)]"
                  >
                    {supervisors.map((s) => {
                      const supBranchName = outlets.find((o) => o.id === s.branchId)?.name || 'Branch';
                      return (
                        <option key={s.id} value={s.id}>
                          {s.name} ({supBranchName})
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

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

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-2.5">
              <h4 className="font-display text-sm font-bold text-[var(--text-primary)]">
                Completed Job History ({completedJobs.length})
              </h4>
              <DataCollectionToolbar
                search={historySearch}
                onSearchChange={setHistorySearch}
                searchPlaceholder="Search serial, rider, vehicle, or mechanic..."
                totalCount={completedJobs.length}
                filteredCount={filteredCompletedJobs.length}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
              />
              {filteredCompletedJobs.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  {completedJobs.length === 0
                    ? 'Completed jobs by your team will appear here.'
                    : 'No completed jobs match your search.'}
                </p>
              ) : viewMode === 'table' ? (
                <div className="rounded-xl border border-[var(--border)] overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Serial No.</th>
                        <th className="px-4 py-2.5 font-semibold">Rider / Vehicle</th>
                        <th className="px-4 py-2.5 font-semibold">Mechanic</th>
                        <th className="px-4 py-2.5 font-semibold">Notes</th>
                        <th className="px-4 py-2.5 font-semibold text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {completedPager.pagedItems.map((j) => (
                        <tr key={j.id}>
                          <td className="px-4 py-2.5 font-mono-num font-bold text-[var(--primary)]">
                            {bookingSerials.get(j.id) || formatOrgSerial('BK', 1, j.code)}
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-[var(--text-primary)]">
                            {j.riderName} ({j.vehicleLabel})
                          </td>
                          <td className="px-4 py-2.5 text-[var(--text-secondary)]">{j.mechanicName || '—'}</td>
                          <td className="px-4 py-2.5 text-[var(--text-secondary)]">{j.technicianNotes || '—'}</td>
                          <td className="px-4 py-2.5 text-right font-mono-num font-bold text-[var(--success)]">DONE</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {completedPager.pagedItems.map((j) => (
                    <div
                      key={j.id}
                      className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 flex justify-between text-xs"
                    >
                      <div>
                        <div className="font-semibold text-[var(--text-primary)]">
                          <span className="font-mono-num text-[var(--primary)]">
                            {bookingSerials.get(j.id) || formatOrgSerial('BK', 1, j.code)}
                          </span>{' '}
                          · {j.riderName} ({j.vehicleLabel})
                        </div>
                        <div className="text-[var(--text-secondary)]">
                          Mechanic: {j.mechanicName} · {j.technicianNotes}
                        </div>
                      </div>
                      <span className="font-mono-num font-bold text-[var(--success)]">DONE</span>
                    </div>
                  ))}
                </div>
              )}
              <PaginationBar
                compact
                page={completedPager.page}
                pageSize={completedPager.pageSize}
                totalItems={completedPager.totalItems}
                onPageChange={completedPager.setPage}
                onPageSizeChange={completedPager.setPageSize}
              />
            </div>
          </div>
        )}
      </div>

      {/* Additional Customer Work Approval Bottom Sheet */}
      <BottomSheet
        open={Boolean(approvalJobId)}
        onClose={() => setApprovalJobId(null)}
        title={`Request Customer Approval`}
        subtitle={approvalJobId || undefined}
      >
        {approvalJobId && (
          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-medium text-[var(--text-secondary)] mb-1">
                Additional Work Description
              </label>
              <input
                type="text"
                value={approvalDesc}
                onChange={(e) => setApprovalDesc(e.target.value)}
                placeholder="e.g. Replace worn clutch shoe & belt assembly"
                className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label className="block font-medium text-[var(--text-secondary)] mb-1">
                Additional Estimate (₹)
              </label>
              <input
                type="number"
                value={approvalCost}
                onChange={(e) => setApprovalCost(Number(e.target.value))}
                className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)] font-mono-num"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setApprovalJobId(null)}
                className="flex-1 h-11 rounded-xl border border-[var(--border)] font-semibold text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  requestAdditionalWorkApproval(
                    approvalJobId,
                    approvalDesc || 'Additional wear-and-tear part replacement',
                    approvalCost
                  );
                  setApprovalJobId(null);
                  setApprovalDesc('');
                }}
                className="flex-1 h-11 rounded-xl bg-[var(--primary)] font-bold text-white"
              >
                Send to Rider App
              </button>
            </div>
          </div>
        )}
      </BottomSheet>
    </DesktopSidebarShell>
  );
};
