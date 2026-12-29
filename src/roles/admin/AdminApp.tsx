import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  Edit3,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  Megaphone,
  Plus,
  Receipt,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { HYDERABAD_AREAS } from '../../data/seedData';
import {
  AdminTeamMember,
  MarketplaceVehicle,
  ServiceOutlet,
  SparePartListing,
  SubscriptionPlan,
  SystemSettingRecord,
} from '../../types/bikesos';
import { DesktopSidebarShell, DesktopNavGroup } from '../../components/desktop/DesktopSidebarShell';
import { ThemeSwitcherControl } from '../../components/mobile/ThemeSwitcherControl';
import { HyderabadMap } from '../../components/maps/HyderabadMap';
import { SmartImage } from '../../components/common/SmartImage';
import {
  AdminViewMode,
  DataCollectionToolbar,
  PaginationBar,
  usePagination,
} from '../../components/common/DataTableControls';
import { AdminRiderDirectoryPage, apiClient } from '../../services/apiClient';
import { buildSerialLookup, formatOrgSerial, sanitizeDisplayRef } from '../../utils/serial';
import { AdminAIIntelligence, AdminOverviewCharts } from './AdminAIAndCharts';

type AdminSection =
  | 'dashboard'
  | 'sos_ops'
  | 'bookings'
  | 'garages'
  | 'showrooms'
  | 'branches'
  | 'subscriptions'
  | 'refunds'
  | 'complaints'
  | 'marketplace'
  | 'riders'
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
    reviewRefundRequest,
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
    adminUpdateStaff,
    adminDeleteStaff,
    adminCreateGarage,
    adminUpdateGarage,
    adminDeleteGarage,
    adminCreateShowroom,
    adminUpdateShowroom,
    adminDeleteShowroom,
    adminCreatePlan,
    adminUpdatePlan,
    adminDeletePlan,
    adminUpsertSetting,
    adminDeleteSetting,
    adminUpdateAnnouncement,
    adminDeleteAnnouncement,
    adminDeleteListing,
    adminUpdateSpare,
    adminDeleteSpare,
    auditLogs,
    systemSettings,
    announcements,
    sparesCatalog,
    adminKpis,
    adminAnalytics,
    createAdminAnnouncement,
    demoMode,
    logout,
  } = useAppState();

  const [section, setSection] = useState<AdminSection>('dashboard');
  const [viewMode, setViewMode] = useState<AdminViewMode>('table');
  const [actionBanner, setActionBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Global module search & filter states
  const [sosSearch, setSosSearch] = useState('');
  const [sosStatusFilter, setSosStatusFilter] = useState('all');
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState('all');
  const [garageSearch, setGarageSearch] = useState('');
  const [garageStatusFilter, setGarageStatusFilter] = useState('all');
  const [showroomSearch, setShowroomSearch] = useState('');
  const [showroomModeFilter, setShowroomModeFilter] = useState('all');
  const [planSearch, setPlanSearch] = useState('');
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [refundSearch, setRefundSearch] = useState('');
  const [refundStatusFilter, setRefundStatusFilter] = useState('all');
  const [refundReviewNotes, setRefundReviewNotes] = useState<Record<string, string>>({});
  const [refundActionId, setRefundActionId] = useState<string | null>(null);
  const [complaintSearch, setComplaintSearch] = useState('');
  const [complaintStatusFilter, setComplaintStatusFilter] = useState('all');
  const [mktSearch, setMktSearch] = useState('');
  const [mktStatusFilter, setMktStatusFilter] = useState('all');
  const [spareSearch, setSpareSearch] = useState('');
  const [auditSearch, setAuditSearch] = useState('');
  const [auditModuleFilter, setAuditModuleFilter] = useState('all');
  const [staffSearch, setStaffSearch] = useState('');
  const [settingSearch, setSettingSearch] = useState('');

  // Rider directory (server-paginated)
  const [riderSearch, setRiderSearch] = useState('');
  const [riderPage, setRiderPage] = useState(1);
  const [riderLimit, setRiderLimit] = useState(10);
  const [riderDirectory, setRiderDirectory] = useState<AdminRiderDirectoryPage | null>(null);
  const [riderDirectoryLoading, setRiderDirectoryLoading] = useState(false);
  const [riderDirectoryError, setRiderDirectoryError] = useState<string | null>(null);
  const [riderDirectoryRetry, setRiderDirectoryRetry] = useState(0);
  const [editingRider, setEditingRider] = useState<{ id: string; serial: string; name: string; isActive: boolean } | null>(null);

  // Garage CRUD modal state
  const [garageModal, setGarageModal] = useState<{
    mode: 'create' | 'edit';
    branchId?: string;
    legalName: string;
    ownerName: string;
    branchName: string;
    area: string;
    address: string;
    phone: string;
    sosEnabled: boolean;
    isCallOnly: boolean;
    verificationStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  } | null>(null);

  // Showroom CRUD modal state
  const [showroomModal, setShowroomModal] = useState<{
    mode: 'create' | 'edit';
    branchId?: string;
    brandName: string;
    showroomName: string;
    branchName: string;
    area: string;
    address: string;
    phone: string;
    isCallOnly: boolean;
    verificationStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  } | null>(null);

  // Plan CRUD modal state
  const [planModal, setPlanModal] = useState<{
    mode: 'create' | 'edit';
    planId?: string;
    code: string;
    name: string;
    ownerType: SubscriptionPlan['ownerType'];
    cadence: SubscriptionPlan['cadence'];
    priceInr: number;
    isActive: boolean;
    description: string;
  } | null>(null);

  // Spare edit modal
  const [spareModal, setSpareModal] = useState<{
    id: string;
    serial: string;
    name: string;
    brand: string;
    category: string;
    priceInr: number;
    stockQuantity: number;
    isActive: boolean;
    area: string;
  } | null>(null);

  // Staff edit modal & create form
  const [staffModal, setStaffModal] = useState<{
    id: string;
    serial: string;
    fullName: string;
    email: string;
    active: boolean;
  } | null>(null);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminPhone, setNewAdminPhone] = useState('+91 ');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [adminStaffSaving, setAdminStaffSaving] = useState(false);

  // Settings CRUD state
  const [settingForm, setSettingForm] = useState<{ key: string; value: string; description: string }>({
    key: '',
    value: '',
    description: '',
  });

  // Announcements state
  const [promoTitle, setPromoTitle] = useState('');
  const [promoMsg, setPromoMsg] = useState('');
  const [promoSent, setPromoSent] = useState<number | null>(null);
  const [promoSending, setPromoSending] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  // Misc loading states
  const [modalSaving, setModalSaving] = useState(false);
  const [callOnlySavingId, setCallOnlySavingId] = useState<string | null>(null);
  const [marketplaceModerationNotes, setMarketplaceModerationNotes] = useState<Record<string, string>>({});
  const [marketplaceModerationSavingId, setMarketplaceModerationSavingId] = useState<string | null>(null);
  const [complaintNoteDrafts, setComplaintNoteDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    setActionBanner(null);
  }, [section]);

  useEffect(() => {
    if (section !== 'riders') return;
    if (demoMode) {
      setRiderDirectory(null);
      setRiderDirectoryError('Rider directory is backed by PostgreSQL and unavailable in offline demo mode.');
      setRiderDirectoryLoading(false);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      setRiderDirectoryLoading(true);
      setRiderDirectoryError(null);
      apiClient
        .adminRiders({ page: riderPage, limit: riderLimit, search: riderSearch.trim() || undefined })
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
  }, [demoMode, section, riderPage, riderLimit, riderSearch, riderDirectoryRetry]);

  // Derived collections & organization serial maps (never expose primary keys)
  const garages = useMemo(() => outlets.filter((o) => o.type === 'garage'), [outlets]);
  const showrooms = useMemo(() => outlets.filter((o) => o.type === 'showroom'), [outlets]);

  const sosSerialMap = useMemo(
    () => buildSerialLookup(sosRequests, 'SOS', (s) => s.code),
    [sosRequests]
  );
  const bookingSerialMap = useMemo(
    () => buildSerialLookup(bookings, 'BK', (b) => b.code),
    [bookings]
  );
  const garageSerialMap = useMemo(() => buildSerialLookup(garages, 'GAR'), [garages]);
  const showroomSerialMap = useMemo(() => buildSerialLookup(showrooms, 'SHW'), [showrooms]);
  const planSerialMap = useMemo(() => buildSerialLookup(subscriptionPlans, 'PLN'), [subscriptionPlans]);
  const invoiceSerialMap = useMemo(
    () => buildSerialLookup(invoices, 'INV', (inv) => inv.id),
    [invoices]
  );
  const refundSerialMap = useMemo(
    () => buildSerialLookup(refunds, 'REF', (r) => r.code),
    [refunds]
  );
  const complaintSerialMap = useMemo(
    () => buildSerialLookup(complaints, 'CMP', (c) => c.code),
    [complaints]
  );
  const listingSerialMap = useMemo(
    () => buildSerialLookup(marketplaceVehicles, 'MKT', (m) => m.code),
    [marketplaceVehicles]
  );
  const spareSerialMap = useMemo(() => buildSerialLookup(sparesCatalog, 'SPR'), [sparesCatalog]);
  const staffSerialMap = useMemo(() => buildSerialLookup(adminTeam, 'ADM'), [adminTeam]);
  const auditSerialMap = useMemo(() => buildSerialLookup(auditLogs, 'AUD'), [auditLogs]);
  const settingSerialMap = useMemo(() => buildSerialLookup(systemSettings, 'SET'), [systemSettings]);
  const announcementSerialMap = useMemo(() => buildSerialLookup(announcements, 'ANN'), [announcements]);

  const activeSOSGarages = garages.filter((g) => g.sosEnabled && g.verificationStatus === 'approved');
  const pendingGarages = garages.filter((g) => g.verificationStatus === 'pending');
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
  const pendingRefundsCount = refunds.filter((r) => r.status === 'initiated').length;
  const requestedRefundsCount = refunds.filter((r) => Boolean(r.requestedAt)).length;
  const processingRefundsCount = refunds.filter((r) => r.status === 'processing').length;
  const resolvedRefundsCount = refunds.filter(
    (r) => r.requestedAt && (r.status === 'refunded' || r.status === 'rejected')
  ).length;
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
  const monthlySubRevenue =
    subscribedShowrooms.reduce((sum, showroom) => sum + monthlyEquivalent(showroom.subscriptionPlanCode), 0) +
    garages.reduce(
      (sum, garage) =>
        sum +
        (garage.subscriptionStatus === 'active' ? monthlyEquivalent(garage.subscriptionPlanCode) : 0),
      0
    ) +
    activeExtraSupervisors.reduce((sum, supervisor) => sum + monthlyEquivalent(supervisor.subscriptionPlanCode), 0);

  // Filtered datasets + pagination hooks
  const filteredSos = useMemo(() => {
    const q = sosSearch.trim().toLowerCase();
    return sosRequests.filter((s) => {
      if (sosStatusFilter !== 'all' && s.status !== sosStatusFilter) return false;
      if (!q) return true;
      const serial = sosSerialMap.get(s.id) || '';
      return `${serial} ${s.riderName} ${s.area} ${s.vehicleLabel} ${s.issueSummary}`.toLowerCase().includes(q);
    });
  }, [sosRequests, sosSearch, sosStatusFilter, sosSerialMap]);
  const sosPager = usePagination(filteredSos, 10, [sosSearch, sosStatusFilter]);

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      if (bookingStatusFilter !== 'all' && b.status !== bookingStatusFilter) return false;
      if (!q) return true;
      const serial = bookingSerialMap.get(b.id) || '';
      return `${serial} ${b.riderName} ${b.vehicleLabel} ${b.outletName} ${b.serviceType} ${b.date}`
        .toLowerCase()
        .includes(q);
    });
  }, [bookings, bookingSearch, bookingStatusFilter, bookingSerialMap]);
  const bookingPager = usePagination(filteredBookings, 10, [bookingSearch, bookingStatusFilter]);

  const filteredGarages = useMemo(() => {
    const q = garageSearch.trim().toLowerCase();
    return garages.filter((g) => {
      if (garageStatusFilter !== 'all' && g.verificationStatus !== garageStatusFilter) return false;
      if (!q) return true;
      const serial = garageSerialMap.get(g.id) || '';
      return `${serial} ${g.name} ${g.area} ${g.ownerName || ''} ${g.phone}`.toLowerCase().includes(q);
    });
  }, [garages, garageSearch, garageStatusFilter, garageSerialMap]);
  const garagePager = usePagination(filteredGarages, 10, [garageSearch, garageStatusFilter]);

  const filteredShowrooms = useMemo(() => {
    const q = showroomSearch.trim().toLowerCase();
    return showrooms.filter((s) => {
      if (showroomModeFilter === 'call_only' && !s.isCallOnly) return false;
      if (showroomModeFilter === 'subscribed' && s.isCallOnly) return false;
      if (!q) return true;
      const serial = showroomSerialMap.get(s.id) || '';
      return `${serial} ${s.name} ${s.area} ${s.brand || ''} ${s.phone}`.toLowerCase().includes(q);
    });
  }, [showrooms, showroomSearch, showroomModeFilter, showroomSerialMap]);
  const showroomPager = usePagination(filteredShowrooms, 10, [showroomSearch, showroomModeFilter]);

  const filteredPlans = useMemo(() => {
    const q = planSearch.trim().toLowerCase();
    return subscriptionPlans.filter((p) => {
      if (!q) return true;
      const serial = planSerialMap.get(p.id) || '';
      return `${serial} ${p.code} ${p.name} ${p.ownerType} ${p.cadence}`.toLowerCase().includes(q);
    });
  }, [subscriptionPlans, planSearch, planSerialMap]);
  const planPager = usePagination(filteredPlans, 10, [planSearch]);

  const filteredInvoices = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (!q) return true;
      const serial = invoiceSerialMap.get(inv.id) || '';
      return `${serial} ${inv.outletName} ${inv.planName} ${inv.status}`.toLowerCase().includes(q);
    });
  }, [invoices, invoiceSearch, invoiceSerialMap]);
  const invoicePager = usePagination(filteredInvoices, 10, [invoiceSearch]);

  const handleRefundReview = async (refundId: string, status: 'APPROVED' | 'REJECTED') => {
    const note = (refundReviewNotes[refundId] || '').trim();
    if (status === 'REJECTED' && note.length < 3) {
      setActionBanner({ type: 'err', text: 'Add a short reason before rejecting this request.' });
      return;
    }

    setRefundActionId(refundId);
    try {
      await reviewRefundRequest(refundId, status, note || undefined);
      setActionBanner({
        type: 'ok',
        text: status === 'APPROVED' ? 'Refund approved and sent to the payment provider.' : 'Refund request rejected.',
      });
    } catch (error) {
      setActionBanner({
        type: 'err',
        text: error instanceof Error ? error.message : 'Unable to review this refund request.',
      });
    } finally {
      setRefundActionId(null);
    }
  };

  const filteredRefunds = useMemo(() => {
    const q = refundSearch.trim().toLowerCase();
    return refunds.filter((r) => {
      if (refundStatusFilter !== 'all' && r.status !== refundStatusFilter) return false;
      if (!q) return true;
      const serial = refundSerialMap.get(r.id) || '';
      const sosSerial = sosSerialMap.get(r.sosRequestId) || '';
      return `${serial} ${sosSerial} ${r.riderName} ${r.reason} ${r.eligibility} ${r.requestNote || ''} ${r.reviewNote || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [refunds, refundSearch, refundStatusFilter, refundSerialMap, sosSerialMap]);
  const refundPager = usePagination(filteredRefunds, 10, [refundSearch, refundStatusFilter]);

  const filteredComplaints = useMemo(() => {
    const q = complaintSearch.trim().toLowerCase();
    return complaints.filter((c) => {
      if (complaintStatusFilter !== 'all' && c.status !== complaintStatusFilter) return false;
      if (!q) return true;
      const serial = complaintSerialMap.get(c.id) || '';
      return `${serial} ${c.type} ${c.outletName} ${c.riderName} ${c.description}`.toLowerCase().includes(q);
    });
  }, [complaints, complaintSearch, complaintStatusFilter, complaintSerialMap]);
  const complaintPager = usePagination(filteredComplaints, 10, [complaintSearch, complaintStatusFilter]);

  const filteredListings = useMemo(() => {
    const q = mktSearch.trim().toLowerCase();
    return marketplaceVehicles.filter((m) => {
      if (mktStatusFilter !== 'all' && m.status !== mktStatusFilter) return false;
      if (!q) return true;
      const serial = listingSerialMap.get(m.id) || '';
      return `${serial} ${m.brand} ${m.model} ${m.sellerName} ${m.area}`.toLowerCase().includes(q);
    });
  }, [marketplaceVehicles, mktSearch, mktStatusFilter, listingSerialMap]);
  const listingPager = usePagination(filteredListings, 10, [mktSearch, mktStatusFilter]);

  const filteredSpares = useMemo(() => {
    const q = spareSearch.trim().toLowerCase();
    return sparesCatalog.filter((sp) => {
      if (!q) return true;
      const serial = spareSerialMap.get(sp.id) || '';
      return `${serial} ${sp.name} ${sp.brand} ${sp.category} ${sp.shopName} ${sp.area}`.toLowerCase().includes(q);
    });
  }, [sparesCatalog, spareSearch, spareSerialMap]);
  const sparePager = usePagination(filteredSpares, 10, [spareSearch]);

  const filteredStaff = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    return adminTeam.filter((tm) => {
      if (!q) return true;
      const serial = staffSerialMap.get(tm.id) || '';
      return `${serial} ${tm.name} ${tm.phone || ''} ${tm.email}`.toLowerCase().includes(q);
    });
  }, [adminTeam, staffSearch, staffSerialMap]);
  const staffPager = usePagination(filteredStaff, 10, [staffSearch]);

  const auditModules = useMemo(
    () => Array.from(new Set(auditLogs.map((a) => a.module))).filter(Boolean),
    [auditLogs]
  );
  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((a) => {
      if (auditModuleFilter !== 'all' && a.module !== auditModuleFilter) return false;
      if (!q) return true;
      const serial = auditSerialMap.get(a.id) || '';
      return `${serial} ${a.actor} ${a.action} ${a.entity} ${a.module}`.toLowerCase().includes(q);
    });
  }, [auditLogs, auditSearch, auditModuleFilter, auditSerialMap]);
  const auditPager = usePagination(filteredAuditLogs, 10, [auditSearch, auditModuleFilter]);

  const filteredSettings = useMemo(() => {
    const q = settingSearch.trim().toLowerCase();
    return systemSettings.filter((s) => {
      if (!q) return true;
      const serial = settingSerialMap.get(s.id) || '';
      return `${serial} ${s.key} ${s.value} ${s.description || ''}`.toLowerCase().includes(q);
    });
  }, [systemSettings, settingSearch, settingSerialMap]);
  const settingPager = usePagination(filteredSettings, 10, [settingSearch]);

  const runAction = async (fn: () => Promise<void>, okMessage: string) => {
    setModalSaving(true);
    setActionBanner(null);
    try {
      await fn();
      setActionBanner({ type: 'ok', text: okMessage });
    } catch (err) {
      setActionBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Operation failed.',
      });
    } finally {
      setModalSaving(false);
    }
  };

  const moderateListing = async (listingId: string, status: 'approved' | 'rejected') => {
    setMarketplaceModerationSavingId(listingId);
    setActionBanner(null);
    try {
      await moderateMarketplaceVehicle(listingId, status, marketplaceModerationNotes[listingId]?.trim());
      setActionBanner({ type: 'ok', text: `Listing ${status}.` });
    } catch (error) {
      setActionBanner({
        type: 'err',
        text: error instanceof Error ? error.message : 'Unable to update marketplace listing.',
      });
    } finally {
      setMarketplaceModerationSavingId(null);
    }
  };

  const navGroups: DesktopNavGroup[] = [
    {
      label: 'Operations',
      items: [
        { id: 'dashboard', label: 'Command Overview', icon: LayoutDashboard },
        { id: 'sos_ops', label: 'SOS Dispatch & Map', icon: MapPin, badge: activeSOSCount || failedSOSCount || undefined },
        { id: 'bookings', label: 'Service Bookings', icon: Calendar },
      ],
    },
    {
      label: 'Partner Network',
      items: [
        { id: 'garages', label: 'Garages', icon: Wrench, badge: pendingGarages.length || undefined },
        { id: 'showrooms', label: 'Showrooms', icon: Building2 },
        { id: 'branches', label: 'Branches & Capacity', icon: Building2 },
      ],
    },
    {
      label: 'Finance & Trust',
      items: [
        { id: 'subscriptions', label: 'Subscriptions & Plans', icon: CreditCard },
        { id: 'refunds', label: '₹50 Refunds Queue', icon: Receipt, badge: pendingRefundsCount || undefined },
        { id: 'complaints', label: 'Complaints', icon: ShieldAlert, badge: openComplaintsCount || undefined },
        { id: 'marketplace', label: 'Marketplace & Spares', icon: ShoppingBag },
      ],
    },
    {
      label: 'Platform',
      items: [
        { id: 'riders', label: 'Rider Directory', icon: Users },
        { id: 'reports', label: 'Reports & AI BI', icon: Bot },
        { id: 'team', label: 'Team & Broadcast', icon: ShieldCheck },
        { id: 'audit', label: 'Audit Logs', icon: History },
        { id: 'settings', label: 'Settings', icon: Settings },
      ],
    },
  ];

  const sectionMeta: Record<AdminSection, { title: string; subtitle: string }> = {
    dashboard: { title: 'Command Overview', subtitle: 'Hyderabad Operations & Revenue Telemetry' },
    sos_ops: { title: 'SOS Dispatch & Heatmap', subtitle: `${activeSOSCount} active · ${failedSOSCount} failed` },
    bookings: { title: 'Service Bookings Ledger', subtitle: `${bookings.length} total bookings` },
    garages: { title: 'Garage Partners', subtitle: `${pendingGarages.length} pending verification · ${activeSOSGarages.length} SOS online` },
    showrooms: { title: 'Authorised Showrooms', subtitle: `${subscribedShowrooms.length} subscribed · ${callOnlyShowrooms.length} call-only` },
    branches: { title: 'Branches & Capacity', subtitle: 'Multi-branch showroom capacity & verification' },
    subscriptions: { title: 'Subscriptions, Plans & Invoices', subtitle: `₹${monthlySubRevenue.toLocaleString('en-IN')} monthly MRR` },
    refunds: { title: '₹50 Refunds Queue', subtitle: `${pendingRefundsCount} awaiting action` },
    complaints: { title: 'Customer Complaints', subtitle: `${openComplaintsCount} open quality reports` },
    marketplace: { title: 'Marketplace & Spares Moderation', subtitle: `${marketplaceVehicles.length} listings · ${sparesCatalog.length} spares` },
    riders: { title: 'Rider Directory', subtitle: 'Search registered riders & two-wheeler fleet' },
    reports: { title: 'Reports & AI BI Analyst', subtitle: 'Hyderabad demand analytics & operational assistant' },
    team: { title: 'Admin Team & Rider Broadcasts', subtitle: 'RBAC staff CRUD & rider announcements' },
    audit: { title: 'Audit Logs', subtitle: `${auditLogs.length} verified state-change records` },
    settings: { title: 'System Settings & Appearance', subtitle: 'Platform pricing/dispatch parameters & theme' },
  };

  const openCreateGarage = () =>
    setGarageModal({
      mode: 'create',
      legalName: '',
      ownerName: '',
      branchName: '',
      area: HYDERABAD_AREAS[0]?.name || 'Madhapur',
      address: '',
      phone: '+91 ',
      sosEnabled: true,
      isCallOnly: false,
      verificationStatus: 'APPROVED',
    });

  const openEditGarage = (g: ServiceOutlet) =>
    setGarageModal({
      mode: 'edit',
      branchId: g.id,
      legalName: g.name,
      ownerName: g.ownerName || '',
      branchName: g.name,
      area: g.area,
      address: g.address,
      phone: g.phone,
      sosEnabled: g.sosEnabled,
      isCallOnly: g.isCallOnly,
      verificationStatus: g.verificationStatus.toUpperCase() as 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED',
    });

  const openCreateShowroom = () =>
    setShowroomModal({
      mode: 'create',
      brandName: 'Honda',
      showroomName: '',
      branchName: '',
      area: HYDERABAD_AREAS[0]?.name || 'Madhapur',
      address: '',
      phone: '+91 ',
      isCallOnly: false,
      verificationStatus: 'APPROVED',
    });

  const openEditShowroom = (s: ServiceOutlet) =>
    setShowroomModal({
      mode: 'edit',
      branchId: s.id,
      brandName: s.brand || 'Honda',
      showroomName: s.dealerGroup || s.name,
      branchName: s.name,
      area: s.area,
      address: s.address,
      phone: s.phone,
      isCallOnly: s.isCallOnly,
      verificationStatus: s.verificationStatus.toUpperCase() as 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED',
    });

  const renderGaragesSection = () => (
    <div className="space-y-4">
      <DataCollectionToolbar
        search={garageSearch}
        onSearchChange={setGarageSearch}
        searchPlaceholder="Search by BKS-GAR serial, garage name, owner, area, or phone..."
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        totalCount={garages.length}
        filteredCount={filteredGarages.length}
        filters={[
          {
            id: 'garage-status',
            label: 'Verification Status',
            value: garageStatusFilter,
            onChange: setGarageStatusFilter,
            options: [
              { value: 'all', label: 'All Statuses' },
              { value: 'approved', label: 'Approved' },
              { value: 'pending', label: 'Pending' },
              { value: 'suspended', label: 'Suspended' },
              { value: 'rejected', label: 'Rejected' },
            ],
          },
        ]}
        rightSlot={
          <button
            type="button"
            onClick={openCreateGarage}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 text-xs font-bold text-white shrink-0"
          >
            <Plus className="w-4 h-4" /> Add Garage
          </button>
        }
      />

      {viewMode === 'table' ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)]/50 text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-3">Serial No.</th>
                <th className="px-4 py-3">Garage &amp; Owner</th>
                <th className="px-4 py-3">Area &amp; Phone</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">SOS / Plan</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {garagePager.pagedItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[var(--text-secondary)]">
                    No matching garages found.
                  </td>
                </tr>
              ) : (
                garagePager.pagedItems.map((g) => (
                  <tr key={g.id} className="hover:bg-[var(--surface-secondary)]/35">
                    <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)] whitespace-nowrap">
                      {garageSerialMap.get(g.id)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-[var(--text-primary)]">{g.name}</div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        Owner: {g.ownerName || 'Partner'}
                        {g.qualityFlagged && (
                          <span className="ml-2 text-[var(--danger)] font-semibold">
                            · Flagged ({g.complaintsCount})
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      <div>{g.area}</div>
                      <div className="font-mono-num text-[11px]">{g.phone}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-lg px-2 py-0.5 text-[11px] font-bold uppercase ${
                          g.verificationStatus === 'approved'
                            ? 'bg-[var(--success)]/12 text-[var(--success)]'
                            : g.verificationStatus === 'pending'
                              ? 'bg-[var(--warning)]/15 text-[var(--warning)]'
                              : 'bg-[var(--danger)]/12 text-[var(--danger)]'
                        }`}
                      >
                        {g.verificationStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono-num text-[11px]">
                      <div className={g.sosEnabled ? 'text-[var(--success)] font-bold' : 'text-[var(--text-secondary)]'}>
                        SOS: {g.sosEnabled ? 'ON' : 'OFF'}
                      </div>
                      <div className="text-[var(--text-secondary)]">{g.subscriptionPlan || 'Free/Pending'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        {g.verificationStatus !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => verifyOutlet(g.id, 'approved')}
                            className="rounded-lg bg-[var(--success)] px-2.5 py-1.5 text-[11px] font-bold text-white"
                          >
                            Approve
                          </button>
                        )}
                        {g.verificationStatus === 'pending' && (
                          <button
                            type="button"
                            onClick={() => verifyOutlet(g.id, 'rejected')}
                            className="rounded-lg border border-[var(--danger)]/40 px-2.5 py-1.5 text-[11px] font-semibold text-[var(--danger)]"
                          >
                            Reject
                          </button>
                        )}
                        {g.verificationStatus === 'approved' && (
                          <button
                            type="button"
                            onClick={() => verifyOutlet(g.id, 'suspended')}
                            className="rounded-lg border border-[var(--warning)]/45 px-2.5 py-1.5 text-[11px] font-semibold text-[var(--warning)]"
                          >
                            Suspend
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditGarage(g)}
                          title="Edit garage"
                          className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] p-1.5 text-[var(--text-primary)] hover:border-[var(--primary)]/40"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Remove garage ${g.name} (${garageSerialMap.get(g.id)})?`)) {
                              void runAction(() => adminDeleteGarage(g.id), `Removed garage ${g.name}.`);
                            }
                          }}
                          title="Delete garage"
                          className="rounded-lg border border-[var(--danger)]/35 bg-[var(--danger)]/8 p-1.5 text-[var(--danger)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {garagePager.pagedItems.map((g) => (
            <div
              key={g.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-[11px] font-bold text-[var(--primary)]">
                    {garageSerialMap.get(g.id)}
                  </span>
                  <span
                    className={`rounded-lg px-2 py-0.5 text-[10px] font-bold uppercase ${
                      g.verificationStatus === 'approved'
                        ? 'bg-[var(--success)]/12 text-[var(--success)]'
                        : 'bg-[var(--warning)]/15 text-[var(--warning)]'
                    }`}
                  >
                    {g.verificationStatus}
                  </span>
                </div>
                <div className="font-bold text-[var(--text-primary)] text-sm">{g.name}</div>
                <div className="text-xs text-[var(--text-secondary)]">
                  {g.area} · Owner: {g.ownerName || 'Partner'} · {g.phone}
                </div>
                {g.qualityFlagged && (
                  <div className="text-xs text-[var(--danger)] font-bold flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Flagged ({g.complaintsCount})
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                <div className="flex flex-wrap gap-1.5">
                  {g.verificationStatus !== 'approved' && (
                    <button
                      type="button"
                      onClick={() => verifyOutlet(g.id, 'approved')}
                      className="rounded-lg bg-[var(--success)] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      Approve
                    </button>
                  )}
                  {g.verificationStatus === 'approved' && (
                    <button
                      type="button"
                      onClick={() => verifyOutlet(g.id, 'suspended')}
                      className="rounded-lg border border-[var(--warning)]/45 px-2.5 py-1.5 text-xs font-semibold text-[var(--warning)]"
                    >
                      Suspend
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditGarage(g)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Remove garage ${g.name}?`)) {
                        void runAction(() => adminDeleteGarage(g.id), `Removed garage ${g.name}.`);
                      }
                    }}
                    className="rounded-lg border border-[var(--danger)]/35 bg-[var(--danger)]/8 px-2.5 py-1.5 text-xs font-semibold text-[var(--danger)] inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <PaginationBar
        page={garagePager.page}
        pageSize={garagePager.pageSize}
        totalItems={garagePager.totalItems}
        onPageChange={garagePager.setPage}
        onPageSizeChange={garagePager.setPageSize}
      />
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

      <DataCollectionToolbar
        search={showroomSearch}
        onSearchChange={setShowroomSearch}
        searchPlaceholder="Search by BKS-SHW serial, showroom name, brand, or area..."
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        totalCount={showrooms.length}
        filteredCount={filteredShowrooms.length}
        filters={[
          {
            id: 'showroom-mode',
            label: 'Showroom Mode',
            value: showroomModeFilter,
            onChange: setShowroomModeFilter,
            options: [
              { value: 'all', label: 'All Modes' },
              { value: 'subscribed', label: 'Subscribed' },
              { value: 'call_only', label: 'Call-Only' },
            ],
          },
        ]}
        rightSlot={
          <button
            type="button"
            onClick={openCreateShowroom}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 text-xs font-bold text-white shrink-0"
          >
            <Plus className="w-4 h-4" /> Add Showroom
          </button>
        }
      />

      {viewMode === 'table' ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)]/50 text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-3">Serial No.</th>
                <th className="px-4 py-3">Showroom Branch</th>
                <th className="px-4 py-3">Brand</th>
                <th className="px-4 py-3">Capacity / Status</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {showroomPager.pagedItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[var(--text-secondary)]">
                    No matching showrooms found.
                  </td>
                </tr>
              ) : (
                showroomPager.pagedItems.map((s) => (
                  <tr key={s.id} className="hover:bg-[var(--surface-secondary)]/35">
                    <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)] whitespace-nowrap">
                      {showroomSerialMap.get(s.id)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-[var(--text-primary)]">{s.name}</div>
                      <div className="text-[11px] text-[var(--text-secondary)]">{s.area} · {s.phone}</div>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{s.brand}</td>
                    <td className="px-4 py-3 font-mono-num text-[11px]">
                      <div>{s.capacityPerSlot}/slot</div>
                      <div className={s.verificationStatus === 'approved' ? 'text-[var(--success)] font-bold' : 'text-[var(--warning)] font-bold'}>
                        {s.verificationStatus.toUpperCase()}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono-num font-semibold">
                      {s.isCallOnly ? (
                        <span className="text-[var(--warning)]">Call-Only</span>
                      ) : (
                        <span className="text-[var(--success)]">Subscribed</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        <button
                          type="button"
                          disabled={callOnlySavingId === s.id}
                          onClick={async () => {
                            setCallOnlySavingId(s.id);
                            try {
                              await toggleCallOnlyOutlet(s.id);
                            } catch (err) {
                              setActionBanner({
                                type: 'err',
                                text: err instanceof Error ? err.message : 'Unable to update showroom mode.',
                              });
                            } finally {
                              setCallOnlySavingId(null);
                            }
                          }}
                          className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-primary)] disabled:opacity-50"
                        >
                          {callOnlySavingId === s.id ? 'Saving…' : s.isCallOnly ? 'Enable Sub' : 'Set Call-Only'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditShowroom(s)}
                          title="Edit showroom"
                          className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] p-1.5 text-[var(--text-primary)]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Remove showroom ${s.name} (${showroomSerialMap.get(s.id)})?`)) {
                              void runAction(() => adminDeleteShowroom(s.id), `Removed showroom ${s.name}.`);
                            }
                          }}
                          title="Delete showroom"
                          className="rounded-lg border border-[var(--danger)]/35 bg-[var(--danger)]/8 p-1.5 text-[var(--danger)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {showroomPager.pagedItems.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono-num font-bold text-[var(--primary)]">
                  {showroomSerialMap.get(s.id)}
                </span>
                <span className={s.isCallOnly ? 'text-[var(--warning)] font-bold' : 'text-[var(--success)] font-bold'}>
                  {s.isCallOnly ? 'Call-Only' : 'Subscribed'}
                </span>
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[var(--text-primary)]">{s.name}</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {s.brand} · {s.area} · {s.phone}
                </p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[var(--border)] gap-2">
                <button
                  type="button"
                  disabled={callOnlySavingId === s.id}
                  onClick={() => void toggleCallOnlyOutlet(s.id)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
                >
                  {s.isCallOnly ? 'Enable Sub' : 'Set Call-Only'}
                </button>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditShowroom(s)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-semibold"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Remove showroom ${s.name}?`)) {
                        void runAction(() => adminDeleteShowroom(s.id), `Removed showroom ${s.name}.`);
                      }
                    }}
                    className="rounded-lg border border-[var(--danger)]/35 bg-[var(--danger)]/8 px-2.5 py-1.5 text-xs font-semibold text-[var(--danger)]"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <PaginationBar
        page={showroomPager.page}
        pageSize={showroomPager.pageSize}
        totalItems={showroomPager.totalItems}
        onPageChange={showroomPager.setPage}
        onPageSizeChange={showroomPager.setPageSize}
      />
    </div>
  );

  const renderSubSection = () => {
    if (section === 'riders') {
      const ridersList = riderDirectory?.riders || [];
      return (
        <div className="space-y-4">
          <DataCollectionToolbar
            search={riderSearch}
            onSearchChange={(val) => {
              setRiderSearch(val);
              setRiderPage(1);
            }}
            searchPlaceholder="Search rider name or mobile number..."
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            totalCount={riderDirectory?.total}
            filteredCount={riderDirectory?.riders.length}
            rightSlot={
              <select
                aria-label="Page size"
                value={riderLimit}
                onChange={(e) => {
                  setRiderLimit(Number(e.target.value));
                  setRiderPage(1);
                }}
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-2.5 text-xs font-mono-num text-[var(--text-primary)]"
              >
                {[10, 20, 50].map((sz) => (
                  <option key={sz} value={sz}>
                    {sz} / page
                  </option>
                ))}
              </select>
            }
          />

          {riderDirectoryError && (
            <div role="alert" className="rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)]">
              <div>{riderDirectoryError}</div>
              {!demoMode && (
                <button
                  type="button"
                  onClick={() => setRiderDirectoryRetry((retry) => retry + 1)}
                  className="mt-2 font-bold underline"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {riderDirectoryLoading && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center text-xs text-[var(--text-secondary)]">
              Loading riders...
            </div>
          )}

          {!riderDirectoryLoading && riderDirectory && (
            <>
              {viewMode === 'table' ? (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)]/50 text-[var(--text-secondary)]">
                      <tr>
                        <th className="px-4 py-3">Serial No.</th>
                        <th className="px-4 py-3">Rider Name</th>
                        <th className="px-4 py-3">Phone</th>
                        <th className="px-4 py-3">Area</th>
                        <th className="px-4 py-3">Vehicles</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {ridersList.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-8 text-center text-[var(--text-secondary)]">
                            No riders match this search.
                          </td>
                        </tr>
                      ) : (
                        ridersList.map((rider, idx) => {
                          const serial = formatOrgSerial('RDR', (riderPage - 1) * riderLimit + idx + 1);
                          const isActive = rider.isActive !== false;
                          return (
                            <tr key={rider.id} className="hover:bg-[var(--surface-secondary)]/35">
                              <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)]">{serial}</td>
                              <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">{rider.name}</td>
                              <td className="px-4 py-3 font-mono-num text-[var(--text-secondary)]">{rider.phone}</td>
                              <td className="px-4 py-3 text-[var(--text-secondary)]">{rider.area || 'Not set'}</td>
                              <td className="px-4 py-3">
                                <span className="font-mono-num font-bold">{rider.vehicleCount}</span>
                                {rider.vehicles[0] && (
                                  <span className="text-[11px] text-[var(--text-secondary)] ml-1">
                                    ({rider.vehicles[0].brand} {rider.vehicles[0].model})
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                                    isActive
                                      ? 'bg-[var(--success)]/12 text-[var(--success)]'
                                      : 'bg-[var(--danger)]/12 text-[var(--danger)]'
                                  }`}
                                >
                                  {isActive ? 'ACTIVE' : 'SUSPENDED'}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingRider({
                                      id: rider.id,
                                      serial,
                                      name: rider.name,
                                      isActive,
                                    })
                                  }
                                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1"
                                >
                                  <Edit3 className="w-3.5 h-3.5" /> Edit
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {ridersList.map((rider, idx) => {
                    const serial = formatOrgSerial('RDR', (riderPage - 1) * riderLimit + idx + 1);
                    const isActive = rider.isActive !== false;
                    return (
                      <div
                        key={rider.id}
                        className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-num font-bold text-[var(--primary)]">{serial}</span>
                          <span className={isActive ? 'text-[var(--success)] font-bold' : 'text-[var(--danger)] font-bold'}>
                            {isActive ? 'ACTIVE' : 'SUSPENDED'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-bold text-sm text-[var(--text-primary)]">{rider.name}</div>
                            <div className="font-mono-num text-[var(--text-secondary)]">
                              {rider.phone} · {rider.area || 'Area not set'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setEditingRider({ id: rider.id, serial, name: rider.name, isActive })}
                            className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-semibold"
                          >
                            Edit
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <PaginationBar
                page={riderDirectory.page}
                pageSize={riderDirectory.limit}
                totalItems={riderDirectory.total}
                onPageChange={setRiderPage}
                onPageSizeChange={(sz) => {
                  setRiderLimit(sz);
                  setRiderPage(1);
                }}
                pageSizeOptions={[10, 20, 50]}
              />
            </>
          )}
        </div>
      );
    }

    if (section === 'garages') return renderGaragesSection();
    if (section === 'showrooms' || section === 'branches') return renderShowroomsSection();

    if (section === 'subscriptions') {
      return (
        <div className="space-y-6">
          <div className="space-y-3">
            <DataCollectionToolbar
              search={planSearch}
              onSearchChange={setPlanSearch}
              searchPlaceholder="Search plans by BKS-PLN serial, code, name, or owner type..."
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              totalCount={subscriptionPlans.length}
              filteredCount={filteredPlans.length}
              rightSlot={
                <button
                  type="button"
                  onClick={() =>
                    setPlanModal({
                      mode: 'create',
                      code: '',
                      name: '',
                      ownerType: 'GARAGE_BRANCH',
                      cadence: 'MONTHLY',
                      priceInr: 499,
                      isActive: true,
                      description: '',
                    })
                  }
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 text-xs font-bold text-white shrink-0"
                >
                  <Plus className="w-4 h-4" /> New Plan
                </button>
              }
            />

            {viewMode === 'table' ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)]/50 text-[var(--text-secondary)]">
                    <tr>
                      <th className="px-4 py-3">Serial No.</th>
                      <th className="px-4 py-3">Plan Name &amp; Code</th>
                      <th className="px-4 py-3">Target</th>
                      <th className="px-4 py-3">Cadence</th>
                      <th className="px-4 py-3">Price</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {planPager.pagedItems.map((plan) => (
                      <tr key={plan.id} className="hover:bg-[var(--surface-secondary)]/35">
                        <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)]">
                          {planSerialMap.get(plan.id)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-[var(--text-primary)]">{plan.name}</div>
                          <div className="font-mono-num text-[11px] text-[var(--text-secondary)]">{plan.code}</div>
                        </td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{plan.ownerType.replace(/_/g, ' ')}</td>
                        <td className="px-4 py-3 font-mono-num">{plan.cadence}</td>
                        <td className="px-4 py-3 font-mono-num font-bold text-[var(--success)]">
                          ₹{plan.priceInr.toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                              plan.isActive !== false
                                ? 'bg-[var(--success)]/12 text-[var(--success)]'
                                : 'bg-[var(--danger)]/12 text-[var(--danger)]'
                            }`}
                          >
                            {plan.isActive !== false ? 'ACTIVE' : 'ARCHIVED'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setPlanModal({
                                  mode: 'edit',
                                  planId: plan.id,
                                  code: plan.code,
                                  name: plan.name,
                                  ownerType: plan.ownerType,
                                  cadence: plan.cadence,
                                  priceInr: plan.priceInr,
                                  isActive: plan.isActive !== false,
                                  description: plan.description || '',
                                })
                              }
                              className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] p-1.5"
                              title="Edit plan"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Archive subscription plan ${plan.name}?`)) {
                                  void runAction(() => adminDeletePlan(plan.id), `Archived plan ${plan.name}.`);
                                }
                              }}
                              className="rounded-lg border border-[var(--danger)]/35 bg-[var(--danger)]/8 p-1.5 text-[var(--danger)]"
                              title="Archive plan"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                {planPager.pagedItems.map((plan) => (
                  <div
                    key={plan.id}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono-num font-bold text-[var(--primary)]">
                          {planSerialMap.get(plan.id)}
                        </span>
                        <span className="font-mono-num text-[11px] text-[var(--text-secondary)]">{plan.cadence}</span>
                      </div>
                      <div className="font-bold text-sm text-[var(--text-primary)] mt-1">{plan.name}</div>
                      <div className="text-[var(--text-secondary)]">{plan.ownerType.replace(/_/g, ' ')}</div>
                      <div className="font-mono-num font-bold text-lg text-[var(--success)] mt-1">
                        ₹{plan.priceInr.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="flex justify-end gap-1.5 pt-2 border-t border-[var(--border)]">
                      <button
                        type="button"
                        onClick={() =>
                          setPlanModal({
                            mode: 'edit',
                            planId: plan.id,
                            code: plan.code,
                            name: plan.name,
                            ownerType: plan.ownerType,
                            cadence: plan.cadence,
                            priceInr: plan.priceInr,
                            isActive: plan.isActive !== false,
                            description: plan.description || '',
                          })
                        }
                        className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2.5 py-1.5 font-semibold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void runAction(() => adminDeletePlan(plan.id), `Archived plan ${plan.name}.`)}
                        className="rounded-lg border border-[var(--danger)]/35 bg-[var(--danger)]/8 px-2.5 py-1.5 font-semibold text-[var(--danger)]"
                      >
                        Archive
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <PaginationBar
              page={planPager.page}
              pageSize={planPager.pageSize}
              totalItems={planPager.totalItems}
              onPageChange={planPager.setPage}
              onPageSizeChange={planPager.setPageSize}
            />
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
              Subscription Invoices
            </h3>
            <DataCollectionToolbar
              search={invoiceSearch}
              onSearchChange={setInvoiceSearch}
              searchPlaceholder="Search invoices by BKS-INV serial, outlet, or plan..."
              totalCount={invoices.length}
              filteredCount={filteredInvoices.length}
            />
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)]/50 text-[var(--text-secondary)]">
                  <tr>
                    <th className="px-4 py-3">Invoice Serial</th>
                    <th className="px-4 py-3">Outlet &amp; Plan</th>
                    <th className="px-4 py-3">Date / Renewal</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {invoicePager.pagedItems.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-[var(--text-secondary)]">
                        No matching invoices found.
                      </td>
                    </tr>
                  ) : (
                    invoicePager.pagedItems.map((inv) => (
                      <tr key={inv.id}>
                        <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)]">
                          {invoiceSerialMap.get(inv.id)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[var(--text-primary)]">{inv.outletName}</div>
                          <div className="text-[var(--text-secondary)]">{inv.planName}</div>
                        </td>
                        <td className="px-4 py-3 font-mono-num text-[var(--text-secondary)]">
                          {inv.date} → {inv.renewalDate}
                        </td>
                        <td className="px-4 py-3 font-mono-num uppercase font-bold text-[var(--success)]">
                          {inv.status}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num font-bold">
                          ₹{inv.amount.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={invoicePager.page}
              pageSize={invoicePager.pageSize}
              totalItems={invoicePager.totalItems}
              onPageChange={invoicePager.setPage}
              onPageSizeChange={invoicePager.setPageSize}
            />
          </div>
        </div>
      );
    }

    if (section === 'refunds') {
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: 'Requested', value: requestedRefundsCount },
              { label: 'Awaiting Review', value: pendingRefundsCount },
              { label: 'Processing', value: processingRefundsCount },
              { label: 'Resolved', value: resolvedRefundsCount },
            ].map((metric) => (
              <div key={metric.label} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  {metric.label}
                </div>
                <div className="mt-1 font-mono-num text-xl font-bold text-[var(--text-primary)]">{metric.value}</div>
              </div>
            ))}
          </div>
          <DataCollectionToolbar
            search={refundSearch}
            onSearchChange={setRefundSearch}
            searchPlaceholder="Search refund/SOS serial, rider, reason, or review note..."
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            totalCount={refunds.length}
            filteredCount={filteredRefunds.length}
            filters={[
              {
                id: 'refund-status',
                label: 'Refund Status',
                value: refundStatusFilter,
                onChange: setRefundStatusFilter,
                options: [
                  { value: 'all', label: 'All Statuses' },
                  { value: 'none', label: 'Eligible / Not Requested (Legacy)' },
                  { value: 'initiated', label: 'Initiated' },
                  { value: 'processing', label: 'Processing' },
                  { value: 'refunded', label: 'Refunded' },
                  { value: 'rejected', label: 'Rejected' },
                  { value: 'failed', label: 'Provider Failed' },
                ],
              },
            ]}
          />

          {viewMode === 'table' ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)]/50 text-[var(--text-secondary)]">
                  <tr>
                    <th className="px-4 py-3">Refund Serial</th>
                    <th className="px-4 py-3">SOS Serial</th>
                    <th className="px-4 py-3">Rider &amp; Eligibility</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Request / Review</th>
                    <th className="px-4 py-3 text-right">Decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {refundPager.pagedItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-[var(--text-secondary)]">
                        No refund records found.
                      </td>
                    </tr>
                  ) : (
                    refundPager.pagedItems.map((ref) => (
                      <tr key={ref.id} className="hover:bg-[var(--surface-secondary)]/35">
                        <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)]">
                          {refundSerialMap.get(ref.id)}
                        </td>
                        <td className="px-4 py-3 font-mono-num">
                          {sosSerialMap.get(ref.sosRequestId) || sanitizeDisplayRef(ref.sosRequestId, 'BKS-SOS')}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[var(--text-primary)]">{ref.riderName || 'Rider'}</div>
                          <div className="text-[11px] text-[var(--text-secondary)]">
                            {ref.eligibility} · {ref.reason}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono-num font-bold">₹{ref.amount}</td>
                        <td className="px-4 py-3 font-mono-num font-bold uppercase">
                          <span className={
                            ref.status === 'refunded' ? 'text-[var(--success)]' :
                              ref.status === 'rejected' || ref.status === 'failed' ? 'text-[var(--danger)]' :
                                ref.status === 'none' ? 'text-[var(--text-secondary)]' : 'text-[var(--warning)]'
                          }>
                            {ref.status === 'none' ? 'not requested' : ref.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                            <div>
                              Requested: {ref.requestedAt ? new Date(ref.requestedAt).toLocaleString() : 'Legacy automatic record'}
                            </div>
                            {ref.requestNote && <div>Rider note: {ref.requestNote}</div>}
                            {ref.reviewedAt && (
                              <div>
                                Reviewed {new Date(ref.reviewedAt).toLocaleString()}
                                {ref.reviewerName ? ` by ${ref.reviewerName}` : ''}
                              </div>
                            )}
                            {ref.reviewNote && <div>Decision note: {ref.reviewNote}</div>}
                            {ref.failureReason && <div className="text-[var(--danger)]">Provider: {ref.failureReason}</div>}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {ref.status === 'initiated' && (
                            <div className="ml-auto flex min-w-[190px] flex-col gap-1.5">
                              <textarea
                                aria-label={`Decision note for ${ref.code || ref.id}`}
                                value={refundReviewNotes[ref.id] || ''}
                                onChange={(event) =>
                                  setRefundReviewNotes((current) => ({ ...current, [ref.id]: event.target.value }))
                                }
                                placeholder="Required when rejecting"
                                rows={2}
                                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] p-2 text-[11px] text-[var(--text-primary)]"
                              />
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  disabled={refundActionId === ref.id}
                                  onClick={() => void handleRefundReview(ref.id, 'APPROVED')}
                                  className="rounded-lg bg-[var(--success)] px-2.5 py-1.5 text-[10px] font-bold text-white disabled:opacity-50"
                                >
                                  Approve &amp; Refund
                                </button>
                                <button
                                  type="button"
                                  disabled={refundActionId === ref.id}
                                  onClick={() => void handleRefundReview(ref.id, 'REJECTED')}
                                  className="rounded-lg border border-[var(--danger)]/50 px-2.5 py-1.5 text-[10px] font-bold text-[var(--danger)] disabled:opacity-50"
                                >
                                  Reject
                                </button>
                              </div>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {refundPager.pagedItems.map((ref) => (
                <div
                  key={ref.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-num font-bold text-[var(--primary)]">
                      {refundSerialMap.get(ref.id)} ·{' '}
                      {sosSerialMap.get(ref.sosRequestId) || sanitizeDisplayRef(ref.sosRequestId, 'BKS-SOS')}
                    </span>
                    <span className="font-mono-num font-bold">₹{ref.amount}</span>
                  </div>
                  <div className="font-semibold text-[var(--text-primary)]">
                    {ref.riderName} — {ref.eligibility}
                  </div>
                  <div className="text-[var(--text-secondary)]">{ref.reason}</div>
                  <div className="border-t border-[var(--border)] pt-2 text-[11px] text-[var(--text-secondary)]">
                    <div>
                      {ref.requestedAt
                        ? `Requested ${new Date(ref.requestedAt).toLocaleString()}`
                        : 'Legacy automatic record; no rider request was recorded'}
                    </div>
                    {ref.requestNote && <div>Rider note: {ref.requestNote}</div>}
                    {ref.reviewedAt && (
                      <div>
                        Reviewed {new Date(ref.reviewedAt).toLocaleString()}
                        {ref.reviewerName ? ` by ${ref.reviewerName}` : ''}
                      </div>
                    )}
                    {ref.reviewNote && <div>Decision note: {ref.reviewNote}</div>}
                    {ref.failureReason && <div className="text-[var(--danger)]">Provider: {ref.failureReason}</div>}
                  </div>
                  {ref.status === 'initiated' && (
                    <div className="space-y-1.5">
                      <textarea
                        aria-label={`Decision note for ${ref.code || ref.id}`}
                        value={refundReviewNotes[ref.id] || ''}
                        onChange={(event) =>
                          setRefundReviewNotes((current) => ({ ...current, [ref.id]: event.target.value }))
                        }
                        placeholder="Required when rejecting"
                        rows={2}
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-2 text-[11px] text-[var(--text-primary)]"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={refundActionId === ref.id}
                          onClick={() => void handleRefundReview(ref.id, 'APPROVED')}
                          className="rounded-xl bg-[var(--success)] px-3 py-2 text-[11px] font-bold text-white disabled:opacity-50"
                        >
                          Approve &amp; Refund
                        </button>
                        <button
                          type="button"
                          disabled={refundActionId === ref.id}
                          onClick={() => void handleRefundReview(ref.id, 'REJECTED')}
                          className="rounded-xl border border-[var(--danger)]/50 px-3 py-2 text-[11px] font-bold text-[var(--danger)] disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <PaginationBar
            page={refundPager.page}
            pageSize={refundPager.pageSize}
            totalItems={refundPager.totalItems}
            onPageChange={refundPager.setPage}
            onPageSizeChange={refundPager.setPageSize}
          />
        </div>
      );
    }

    if (section === 'complaints') {
      return (
        <div className="space-y-4">
          <DataCollectionToolbar
            search={complaintSearch}
            onSearchChange={setComplaintSearch}
            searchPlaceholder="Search by BKS-CMP serial, outlet, rider, or category..."
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            totalCount={complaints.length}
            filteredCount={filteredComplaints.length}
            filters={[
              {
                id: 'complaint-status',
                label: 'Complaint Status',
                value: complaintStatusFilter,
                onChange: setComplaintStatusFilter,
                options: [
                  { value: 'all', label: 'All Statuses' },
                  { value: 'new', label: 'New' },
                  { value: 'open', label: 'Open' },
                  { value: 'investigating', label: 'Investigating' },
                  { value: 'resolved', label: 'Resolved' },
                  { value: 'rejected', label: 'Rejected' },
                ],
              },
            ]}
          />

          {viewMode === 'table' ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)]/50 text-[var(--text-secondary)]">
                  <tr>
                    <th className="px-4 py-3">Serial No.</th>
                    <th className="px-4 py-3">Category &amp; Outlet</th>
                    <th className="px-4 py-3">Rider &amp; Issue</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Resolution Note</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {complaintPager.pagedItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[var(--text-secondary)]">
                        No complaints found.
                      </td>
                    </tr>
                  ) : (
                    complaintPager.pagedItems.map((c) => (
                      <tr key={c.id} className="hover:bg-[var(--surface-secondary)]/35">
                        <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)]">
                          {complaintSerialMap.get(c.id)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-[var(--text-primary)]">{c.type}</div>
                          <div className="text-[11px] text-[var(--text-secondary)]">{c.outletName}</div>
                        </td>
                        <td className="px-4 py-3 max-w-xs">
                          <div className="font-semibold text-[var(--text-primary)]">{c.riderName}</div>
                          <div className="text-[11px] text-[var(--text-secondary)] truncate">{c.description}</div>
                        </td>
                        <td className="px-4 py-3 font-mono-num uppercase font-bold text-[var(--warning)]">
                          {c.status}
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="text"
                            value={complaintNoteDrafts[c.id] ?? c.resolutionNote ?? ''}
                            onChange={(e) =>
                              setComplaintNoteDrafts((d) => ({ ...d, [c.id]: e.target.value }))
                            }
                            placeholder="Resolution note..."
                            className="h-8 w-44 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2 text-[11px]"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                updateComplaintStatus(
                                  c.id,
                                  'investigating',
                                  complaintNoteDrafts[c.id] || 'Evidence requested from workshop.'
                                )
                              }
                              className="rounded-lg border border-[var(--warning)]/45 px-2.5 py-1 text-[11px] font-semibold text-[var(--warning)]"
                            >
                              Investigate
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateComplaintStatus(
                                  c.id,
                                  'resolved',
                                  complaintNoteDrafts[c.id] || 'Resolved via free rework / adjustment.'
                                )
                              }
                              className="rounded-lg bg-[var(--success)] px-2.5 py-1 text-[11px] font-bold text-white"
                            >
                              Resolve
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateComplaintStatus(
                                  c.id,
                                  'rejected',
                                  complaintNoteDrafts[c.id] || 'Insufficient evidence.'
                                )
                              }
                              className="rounded-lg border border-[var(--border)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)]"
                            >
                              Reject
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {complaintPager.pagedItems.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num font-bold text-[var(--primary)]">
                      {complaintSerialMap.get(c.id)} · {c.type}
                    </span>
                    <span className="font-mono-num uppercase font-bold text-[var(--warning)]">{c.status}</span>
                  </div>
                  <div className="text-[var(--text-primary)] font-semibold">{c.outletName} · {c.riderName}</div>
                  <p className="text-[var(--text-secondary)]">{c.description}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => updateComplaintStatus(c.id, 'investigating', 'Evidence requested.')}
                      className="rounded-xl border border-[var(--warning)]/45 px-3 py-1.5 font-semibold text-[var(--warning)]"
                    >
                      Investigate
                    </button>
                    <button
                      type="button"
                      onClick={() => updateComplaintStatus(c.id, 'resolved', 'Resolved via free rework.')}
                      className="rounded-xl bg-[var(--success)] px-3 py-1.5 font-bold text-white"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => updateComplaintStatus(c.id, 'rejected', 'Insufficient evidence.')}
                      className="rounded-xl border border-[var(--border)] px-3 py-1.5 text-[var(--text-secondary)]"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <PaginationBar
            page={complaintPager.page}
            pageSize={complaintPager.pageSize}
            totalItems={complaintPager.totalItems}
            onPageChange={complaintPager.setPage}
            onPageSizeChange={complaintPager.setPageSize}
          />
        </div>
      );
    }

    if (section === 'marketplace') {
      return (
        <div className="space-y-6">
          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Vehicle Listings Moderation
            </h2>
            <DataCollectionToolbar
              search={mktSearch}
              onSearchChange={setMktSearch}
              searchPlaceholder="Search listings by BKS-MKT serial, brand, model, seller, or area..."
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              totalCount={marketplaceVehicles.length}
              filteredCount={filteredListings.length}
              filters={[
                {
                  id: 'mkt-status',
                  label: 'Listing Status',
                  value: mktStatusFilter,
                  onChange: setMktStatusFilter,
                  options: [
                    { value: 'all', label: 'All Statuses' },
                    { value: 'pending_review', label: 'Pending Review' },
                    { value: 'approved', label: 'Approved' },
                    { value: 'rejected', label: 'Rejected' },
                  ],
                },
              ]}
            />

            {viewMode === 'table' ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)]/50 text-[var(--text-secondary)]">
                    <tr>
                      <th className="px-4 py-3">Serial No.</th>
                      <th className="px-4 py-3">Vehicle &amp; Seller</th>
                      <th className="px-4 py-3">Price</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Note</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {listingPager.pagedItems.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-[var(--text-secondary)]">
                          No marketplace listings match.
                        </td>
                      </tr>
                    ) : (
                      listingPager.pagedItems.map((m) => (
                        <tr key={m.id} className="hover:bg-[var(--surface-secondary)]/35">
                          <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)]">
                            {listingSerialMap.get(m.id)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-bold text-[var(--text-primary)]">
                              {m.brand} {m.model} ({m.year})
                            </div>
                            <div className="text-[11px] text-[var(--text-secondary)]">
                              {m.sellerName} ({m.sellerType}) · {m.area}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono-num font-bold">
                            ₹{m.price.toLocaleString('en-IN')}
                          </td>
                          <td className="px-4 py-3 font-mono-num font-bold uppercase">
                            <span className={m.status === 'approved' ? 'text-[var(--success)]' : 'text-[var(--warning)]'}>
                              {m.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="text"
                              value={marketplaceModerationNotes[m.id] ?? m.moderationNote ?? ''}
                              onChange={(e) =>
                                setMarketplaceModerationNotes((c) => ({ ...c, [m.id]: e.target.value }))
                              }
                              placeholder="Moderation note..."
                              className="h-8 w-40 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2 text-[11px]"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              {m.status !== 'approved' && (
                                <button
                                  type="button"
                                  disabled={marketplaceModerationSavingId === m.id}
                                  onClick={() => void moderateListing(m.id, 'approved')}
                                  className="rounded-lg bg-[var(--success)] px-2.5 py-1 text-[11px] font-bold text-white"
                                >
                                  Approve
                                </button>
                              )}
                              {m.status !== 'rejected' && (
                                <button
                                  type="button"
                                  disabled={marketplaceModerationSavingId === m.id}
                                  onClick={() => void moderateListing(m.id, 'rejected')}
                                  className="rounded-lg border border-[var(--danger)]/45 px-2.5 py-1 text-[11px] font-semibold text-[var(--danger)]"
                                >
                                  Reject
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Remove listing ${m.brand} ${m.model}?`)) {
                                    void runAction(() => adminDeleteListing(m.id), `Removed listing ${m.brand} ${m.model}.`);
                                  }
                                }}
                                title="Delete listing"
                                className="rounded-lg border border-[var(--danger)]/35 bg-[var(--danger)]/8 p-1.5 text-[var(--danger)]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {listingPager.pagedItems.map((m: MarketplaceVehicle) => (
                  <div
                    key={m.id}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3 text-xs"
                  >
                    <div className="flex items-start gap-3">
                      {m.imageUrl && (
                        <SmartImage src={m.imageUrl} alt={`${m.brand} ${m.model}`} className="h-20 w-24 shrink-0 rounded-lg object-cover" />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="font-mono-num font-bold text-[var(--primary)]">
                          {listingSerialMap.get(m.id)}
                        </div>
                        <div className="font-bold text-sm text-[var(--text-primary)]">
                          {m.brand} {m.model} ({m.year}) — ₹{m.price.toLocaleString('en-IN')}
                        </div>
                        <div className="text-[var(--text-secondary)]">
                          {m.sellerName} · {m.area} · {m.status.toUpperCase()}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
                      {m.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => void moderateListing(m.id, 'approved')}
                          className="rounded-lg bg-[var(--success)] px-3 py-1.5 font-bold text-white"
                        >
                          Approve
                        </button>
                      )}
                      {m.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => void moderateListing(m.id, 'rejected')}
                          className="rounded-lg border border-[var(--danger)]/45 px-3 py-1.5 font-semibold text-[var(--danger)]"
                        >
                          Reject
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void runAction(() => adminDeleteListing(m.id), `Removed listing ${m.brand} ${m.model}.`)}
                        className="rounded-lg border border-[var(--danger)]/35 bg-[var(--danger)]/8 px-2.5 py-1.5 font-semibold text-[var(--danger)]"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <PaginationBar
              page={listingPager.page}
              pageSize={listingPager.pageSize}
              totalItems={listingPager.totalItems}
              onPageChange={listingPager.setPage}
              onPageSizeChange={listingPager.setPageSize}
            />
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Spares Catalogue Oversight ({sparesCatalog.length})
            </h2>
            <DataCollectionToolbar
              search={spareSearch}
              onSearchChange={setSpareSearch}
              searchPlaceholder="Search spares by BKS-SPR serial, part name, brand, shop, or area..."
              totalCount={sparesCatalog.length}
              filteredCount={filteredSpares.length}
            />
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)]/50 text-[var(--text-secondary)]">
                  <tr>
                    <th className="px-4 py-3">Serial No.</th>
                    <th className="px-4 py-3">Part &amp; Brand</th>
                    <th className="px-4 py-3">Shop &amp; Area</th>
                    <th className="px-4 py-3">Stock</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {sparePager.pagedItems.map((sp: SparePartListing) => (
                    <tr key={sp.id}>
                      <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)]">
                        {spareSerialMap.get(sp.id)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[var(--text-primary)]">{sp.name}</div>
                        <div className="text-[11px] text-[var(--text-secondary)]">{sp.brand} · {sp.category}</div>
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">{sp.shopName} · {sp.area}</td>
                      <td className="px-4 py-3 font-mono-num">{sp.stockQuantity ?? '—'}</td>
                      <td className="px-4 py-3 font-mono-num font-bold text-[var(--success)]">
                        ₹{sp.price.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setSpareModal({
                                id: sp.id,
                                serial: spareSerialMap.get(sp.id) || '',
                                name: sp.name,
                                brand: sp.brand,
                                category: sp.category,
                                priceInr: sp.price,
                                stockQuantity: sp.stockQuantity ?? 1,
                                isActive: sp.isActive !== false,
                                area: sp.area,
                              })
                            }
                            className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] p-1.5"
                            title="Edit spare"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Deactivate spare part ${sp.name}?`)) {
                                void runAction(() => adminDeleteSpare(sp.id), `Deactivated spare ${sp.name}.`);
                              }
                            }}
                            className="rounded-lg border border-[var(--danger)]/35 bg-[var(--danger)]/8 p-1.5 text-[var(--danger)]"
                            title="Deactivate spare"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={sparePager.page}
              pageSize={sparePager.pageSize}
              totalItems={sparePager.totalItems}
              onPageChange={sparePager.setPage}
              onPageSizeChange={sparePager.setPageSize}
            />
          </div>
        </div>
      );
    }

    if (section === 'reports') {
      return (
        <div className="space-y-4">
          <AdminOverviewCharts analytics={adminAnalytics} />
          <AdminAIIntelligence />
        </div>
      );
    }

    if (section === 'team') {
      return (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 space-y-3">
              <DataCollectionToolbar
                search={staffSearch}
                onSearchChange={setStaffSearch}
                searchPlaceholder="Search Admin staff by BKS-ADM serial, name, or phone..."
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                totalCount={adminTeam.length}
                filteredCount={filteredStaff.length}
              />

              {viewMode === 'table' ? (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)]/50 text-[var(--text-secondary)]">
                      <tr>
                        <th className="px-4 py-3">Serial No.</th>
                        <th className="px-4 py-3">Name &amp; Phone</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {staffPager.pagedItems.map((tm: AdminTeamMember) => (
                        <tr key={tm.id}>
                          <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)]">
                            {staffSerialMap.get(tm.id)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-bold text-[var(--text-primary)]">{tm.name}</div>
                            <div className="text-[11px] font-mono-num text-[var(--text-secondary)]">
                              {tm.phone}{tm.email ? ` · ${tm.email}` : ''}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={tm.active ? 'text-[var(--success)] font-bold' : 'text-[var(--danger)] font-bold'}>
                              {tm.active ? 'ACTIVE' : 'INACTIVE'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setStaffModal({
                                    id: tm.id,
                                    serial: staffSerialMap.get(tm.id) || '',
                                    fullName: tm.name,
                                    email: tm.email || '',
                                    active: tm.active,
                                  })
                                }
                                className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] p-1.5"
                                title="Edit staff"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Remove Admin access for ${tm.name}?`)) {
                                    void runAction(() => adminDeleteStaff(tm.id), `Removed Admin ${tm.name}.`);
                                  }
                                }}
                                className="rounded-lg border border-[var(--danger)]/35 bg-[var(--danger)]/8 p-1.5 text-[var(--danger)]"
                                title="Remove staff"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {staffPager.pagedItems.map((tm) => (
                    <div
                      key={tm.id}
                      className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-2 text-xs"
                    >
                      <div className="flex justify-between font-bold">
                        <span className="font-mono-num text-[var(--primary)]">{staffSerialMap.get(tm.id)}</span>
                        <span className={tm.active ? 'text-[var(--success)]' : 'text-[var(--danger)]'}>
                          {tm.active ? 'ACTIVE' : 'INACTIVE'}
                        </span>
                      </div>
                      <div className="font-bold text-sm text-[var(--text-primary)]">{tm.name}</div>
                      <div className="text-[var(--text-secondary)] font-mono-num">{tm.phone}</div>
                      <div className="flex justify-end gap-1.5 pt-2 border-t border-[var(--border)]">
                        <button
                          type="button"
                          onClick={() =>
                            setStaffModal({
                              id: tm.id,
                              serial: staffSerialMap.get(tm.id) || '',
                              fullName: tm.name,
                              email: tm.email || '',
                              active: tm.active,
                            })
                          }
                          className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2.5 py-1 font-semibold"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void runAction(() => adminDeleteStaff(tm.id), `Removed Admin ${tm.name}.`)}
                          className="rounded-lg border border-[var(--danger)]/35 bg-[var(--danger)]/8 px-2.5 py-1 font-semibold text-[var(--danger)]"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <PaginationBar
                page={staffPager.page}
                pageSize={staffPager.pageSize}
                totalItems={staffPager.totalItems}
                onPageChange={staffPager.setPage}
                onPageSizeChange={staffPager.setPageSize}
              />

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newAdminName.trim() || !newAdminPhone.trim() || newAdminPassword.length < 6) {
                    setActionBanner({ type: 'err', text: 'Enter full name, mobile number, and password (min 6 chars).' });
                    return;
                  }
                  setAdminStaffSaving(true);
                  await runAction(async () => {
                    await provisionAdminStaff({
                      fullName: newAdminName.trim(),
                      countryCode: '+91',
                      phone: newAdminPhone.trim(),
                      password: newAdminPassword,
                    });
                    setNewAdminName('');
                    setNewAdminPhone('+91 ');
                    setNewAdminPassword('');
                  }, 'New Admin login created.');
                  setAdminStaffSaving(false);
                }}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3 text-xs"
              >
                <div className="font-display text-sm font-bold text-[var(--text-primary)]">
                  Create Admin Account
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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
                    placeholder="Password (min 6 chars)"
                    className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={adminStaffSaving}
                  className="h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 font-bold text-white disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  <span>{adminStaffSaving ? 'Creating...' : 'Create Admin Login'}</span>
                </button>
              </form>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3 text-xs">
                <div className="flex items-center gap-2 font-display text-sm font-bold text-[var(--text-primary)]">
                  <Megaphone className="w-4 h-4 text-[var(--primary)]" /> Rider Announcement Broadcast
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
                  {promoSending ? 'Sending...' : 'Broadcast Notification'}
                </button>
                {promoError && <div role="alert" className="text-[var(--danger)]">{promoError}</div>}
                {promoSent !== null && (
                  <div className="text-[var(--success)] font-medium flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Delivered to {promoSent} rider notification centre{promoSent === 1 ? '' : 's'}.
                  </div>
                )}
              </div>

              {announcements.length > 0 && (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-2.5 text-xs">
                  <div className="font-display text-sm font-bold text-[var(--text-primary)]">
                    Active Announcements ({announcements.length})
                  </div>
                  {announcements.map((ann) => (
                    <div
                      key={ann.id}
                      className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num font-bold text-[var(--primary)]">
                          {announcementSerialMap.get(ann.id)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void runAction(
                                () => adminUpdateAnnouncement(ann.id, { active: !ann.active }),
                                'Announcement status updated.'
                              )
                            }
                            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold"
                          >
                            {ann.active ? 'Pause' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void runAction(
                                () => adminDeleteAnnouncement(ann.id),
                                'Announcement archived.'
                              )
                            }
                            className="rounded-lg text-[var(--danger)] p-1"
                            title="Archive announcement"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="font-bold text-[var(--text-primary)]">{ann.title}</div>
                      <p className="text-[var(--text-secondary)]">{ann.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    if (section === 'audit') {
      return (
        <div className="space-y-4">
          <DataCollectionToolbar
            search={auditSearch}
            onSearchChange={setAuditSearch}
            searchPlaceholder="Filter audit logs by BKS-AUD serial, actor, action, module, or entity..."
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            totalCount={auditLogs.length}
            filteredCount={filteredAuditLogs.length}
            filters={[
              {
                id: 'audit-module',
                label: 'Module',
                value: auditModuleFilter,
                onChange: setAuditModuleFilter,
                options: [
                  { value: 'all', label: 'All Modules' },
                  ...auditModules.map((mod) => ({ value: mod, label: mod })),
                ],
              },
            ]}
          />

          {viewMode === 'table' ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)]/50 text-[var(--text-secondary)]">
                  <tr>
                    <th className="px-4 py-3">Serial No.</th>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Module &amp; Action</th>
                    <th className="px-4 py-3">Change</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {auditPager.pagedItems.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-[var(--text-secondary)]">
                        No matching audit records.
                      </td>
                    </tr>
                  ) : (
                    auditPager.pagedItems.map((log) => (
                      <tr key={log.id}>
                        <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)]">
                          {auditSerialMap.get(log.id)}
                        </td>
                        <td className="px-4 py-3 font-mono-num text-[var(--text-secondary)] whitespace-nowrap">
                          {log.timestamp.slice(0, 19).replace('T', ' ')}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">
                          {log.actor} ({log.role})
                        </td>
                        <td className="px-4 py-3 text-[var(--text-primary)]">
                          <span className="font-semibold">{log.module}:</span> {log.action} ·{' '}
                          <span className="text-[var(--text-secondary)]">{sanitizeDisplayRef(log.entity, 'Record')}</span>
                        </td>
                        <td className="px-4 py-3 font-mono-num font-semibold text-[var(--success)]">
                          {log.previousValue || '—'} → {log.updatedValue}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {auditPager.pagedItems.map((log) => (
                <div
                  key={log.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-num font-bold text-[var(--primary)]">
                      {auditSerialMap.get(log.id)}
                    </span>
                    <span className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                      {log.timestamp.slice(0, 19).replace('T', ' ')}
                    </span>
                  </div>
                  <div className="font-bold text-[var(--text-primary)]">
                    {log.module}: {log.action}
                  </div>
                  <div className="text-[var(--text-secondary)]">
                    Actor: {log.actor} ({log.role}) · {sanitizeDisplayRef(log.entity, 'Record')}
                  </div>
                  <div className="font-mono-num font-semibold text-[var(--success)]">
                    {log.previousValue || '—'} → {log.updatedValue}
                  </div>
                </div>
              ))}
            </div>
          )}

          <PaginationBar
            page={auditPager.page}
            pageSize={auditPager.pageSize}
            totalItems={auditPager.totalItems}
            onPageChange={auditPager.setPage}
            onPageSizeChange={auditPager.setPageSize}
          />
        </div>
      );
    }

    // settings
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 space-y-3">
            <DataCollectionToolbar
              search={settingSearch}
              onSearchChange={setSettingSearch}
              searchPlaceholder="Search system settings by BKS-SET serial, key, or value..."
              totalCount={systemSettings.length}
              filteredCount={filteredSettings.length}
            />

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)]/50 text-[var(--text-secondary)]">
                  <tr>
                    <th className="px-4 py-3">Serial No.</th>
                    <th className="px-4 py-3">Setting Key</th>
                    <th className="px-4 py-3">Value</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {settingPager.pagedItems.map((st: SystemSettingRecord) => (
                    <tr key={st.id}>
                      <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)]">
                        {settingSerialMap.get(st.id)}
                      </td>
                      <td className="px-4 py-3 font-mono-num font-semibold text-[var(--text-primary)]">{st.key}</td>
                      <td className="px-4 py-3 font-mono-num font-bold text-[var(--success)]">{st.value}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">{st.description || '—'}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setSettingForm({
                                key: st.key,
                                value: st.value,
                                description: st.description || '',
                              })
                            }
                            className="rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] p-1.5"
                            title="Edit setting"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Delete setting ${st.key}?`)) {
                                void runAction(() => adminDeleteSetting(st.key), `Deleted setting ${st.key}.`);
                              }
                            }}
                            className="rounded-lg border border-[var(--danger)]/35 bg-[var(--danger)]/8 p-1.5 text-[var(--danger)]"
                            title="Delete setting"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={settingPager.page}
              pageSize={settingPager.pageSize}
              totalItems={settingPager.totalItems}
              onPageChange={settingPager.setPage}
              onPageSizeChange={settingPager.setPageSize}
            />
          </div>

          <div className="lg:col-span-4 space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!settingForm.key.trim() || !settingForm.value.trim()) return;
                void runAction(async () => {
                  await adminUpsertSetting({
                    key: settingForm.key.trim(),
                    value: settingForm.value.trim(),
                    description: settingForm.description.trim() || undefined,
                  });
                  setSettingForm({ key: '', value: '', description: '' });
                }, `Saved setting ${settingForm.key.trim()}.`);
              }}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3 text-xs"
            >
              <div className="font-display text-sm font-bold text-[var(--text-primary)]">
                Add / Update System Setting
              </div>
              <input
                type="text"
                required
                value={settingForm.key}
                onChange={(e) => setSettingForm((s) => ({ ...s, key: e.target.value }))}
                placeholder="Key (e.g. sos.rider_fee_inr)"
                className="w-full h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 font-mono-num"
              />
              <input
                type="text"
                required
                value={settingForm.value}
                onChange={(e) => setSettingForm((s) => ({ ...s, value: e.target.value }))}
                placeholder="Value (e.g. 50)"
                className="w-full h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 font-mono-num"
              />
              <input
                type="text"
                value={settingForm.description}
                onChange={(e) => setSettingForm((s) => ({ ...s, description: e.target.value }))}
                placeholder="Description (optional)"
                className="w-full h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
              />
              <button
                type="submit"
                disabled={modalSaving}
                className="w-full h-10 rounded-xl bg-[var(--primary)] font-bold text-white"
              >
                Save Setting
              </button>
            </form>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3 text-xs">
              <div className="font-semibold text-[var(--text-primary)]">App Theme</div>
              <ThemeSwitcherControl />
              <button
                type="button"
                onClick={logout}
                className="w-full h-10 flex items-center justify-center gap-2 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 font-bold text-[var(--danger)]"
              >
                <LogOut className="w-4 h-4" /> Sign Out Super Admin
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <DesktopSidebarShell
      portalName="Admin Command"
      title={sectionMeta[section].title}
      subtitle={sectionMeta[section].subtitle}
      navGroups={navGroups}
      activeId={section}
      onSelect={(id) => setSection(id as AdminSection)}
      sidebarContext={
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)]/70 p-2.5 space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[var(--text-primary)]">Hyderabad Network</span>
            <span className="font-mono-num font-bold text-[var(--success)]">
              ₹{monthlySubRevenue.toLocaleString('en-IN')} MRR
            </span>
          </div>
          <div className="text-[10px] text-[var(--text-secondary)]">
            {activeSOSCount} active SOS · {pendingGarages.length} garages pending
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {actionBanner && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs font-medium ${
              actionBanner.type === 'ok'
                ? 'border-[var(--success)]/35 bg-[var(--success)]/10 text-[var(--success)]'
                : 'border-[var(--danger)]/35 bg-[var(--danger)]/10 text-[var(--danger)]'
            }`}
          >
            <span>{actionBanner.text}</span>
            <button type="button" onClick={() => setActionBanner(null)} aria-label="Dismiss message">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 1. DASHBOARD */}
        {section === 'dashboard' && (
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
        {section === 'sos_ops' && (
          <div className="space-y-4">
            <HyderabadMap outlets={outlets} allSOS={sosRequests} showHeatmap className="h-64" />

            <DataCollectionToolbar
              search={sosSearch}
              onSearchChange={setSosSearch}
              searchPlaceholder="Search SOS by BKS-SOS serial, rider, area, vehicle, or issue..."
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              totalCount={sosRequests.length}
              filteredCount={filteredSos.length}
              filters={[
                {
                  id: 'sos-status',
                  label: 'SOS Status',
                  value: sosStatusFilter,
                  onChange: setSosStatusFilter,
                  options: [
                    { value: 'all', label: 'All Statuses' },
                    { value: 'offered', label: 'Offered' },
                    { value: 'accepted', label: 'Accepted' },
                    { value: 'en_route', label: 'En Route' },
                    { value: 'arrived', label: 'Arrived' },
                    { value: 'repair_completed', label: 'Repair Completed' },
                    { value: 'failed_no_garage', label: 'Failed No Garage' },
                    { value: 'unable_to_service', label: 'Unable to Service' },
                    { value: 'cancelled', label: 'Cancelled' },
                  ],
                },
              ]}
            />

            {viewMode === 'table' ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)]/50 text-[var(--text-secondary)]">
                    <tr>
                      <th className="px-4 py-3">SOS Serial</th>
                      <th className="px-4 py-3">Rider &amp; Vehicle</th>
                      <th className="px-4 py-3">Area &amp; Issue</th>
                      <th className="px-4 py-3">Attempts</th>
                      <th className="px-4 py-3">Refund</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {sosPager.pagedItems.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-[var(--text-secondary)]">
                          No SOS requests match.
                        </td>
                      </tr>
                    ) : (
                      sosPager.pagedItems.map((s) => (
                        <tr key={s.id} className="hover:bg-[var(--surface-secondary)]/35">
                          <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)]">
                            {sosSerialMap.get(s.id)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-[var(--text-primary)]">{s.riderName}</div>
                            <div className="text-[11px] text-[var(--text-secondary)]">{s.vehicleLabel}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-[var(--text-primary)]">{s.area}</div>
                            <div className="text-[11px] text-[var(--text-secondary)]">{s.issueSummary}</div>
                          </td>
                          <td className="px-4 py-3 font-mono-num">#{s.attemptNumber}</td>
                          <td className="px-4 py-3 font-mono-num capitalize">{s.refundStatus.replace('_', ' ')}</td>
                          <td className="px-4 py-3">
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
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {sosPager.pagedItems.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-1.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono-num font-bold text-[var(--primary)]">
                          {sosSerialMap.get(s.id)}
                        </span>{' '}
                        · <span className="font-semibold text-[var(--text-primary)]">{s.riderName}</span> ·{' '}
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
            )}

            <PaginationBar
              page={sosPager.page}
              pageSize={sosPager.pageSize}
              totalItems={sosPager.totalItems}
              onPageChange={sosPager.setPage}
              onPageSizeChange={sosPager.setPageSize}
            />
          </div>
        )}

        {/* 3. BOOKINGS */}
        {section === 'bookings' && (
          <div className="space-y-4">
            <DataCollectionToolbar
              search={bookingSearch}
              onSearchChange={setBookingSearch}
              searchPlaceholder="Search bookings by BKS-BK serial, rider, vehicle, outlet, or service..."
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              totalCount={bookings.length}
              filteredCount={filteredBookings.length}
              filters={[
                {
                  id: 'booking-status',
                  label: 'Booking Status',
                  value: bookingStatusFilter,
                  onChange: setBookingStatusFilter,
                  options: [
                    { value: 'all', label: 'All Statuses' },
                    { value: 'pending', label: 'Pending' },
                    { value: 'confirmed', label: 'Confirmed' },
                    { value: 'in_progress', label: 'In Progress' },
                    { value: 'quality_check', label: 'Quality Check' },
                    { value: 'ready', label: 'Ready' },
                    { value: 'completed', label: 'Completed' },
                    { value: 'cancelled', label: 'Cancelled' },
                  ],
                },
              ]}
            />

            {viewMode === 'table' ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border)] bg-[var(--surface-secondary)]/50 text-[var(--text-secondary)]">
                    <tr>
                      <th className="px-4 py-3">Booking Serial</th>
                      <th className="px-4 py-3">Rider &amp; Bike</th>
                      <th className="px-4 py-3">Outlet &amp; Service</th>
                      <th className="px-4 py-3">Slot</th>
                      <th className="px-4 py-3">Estimate</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {bookingPager.pagedItems.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-[var(--text-secondary)]">
                          No bookings match your filters.
                        </td>
                      </tr>
                    ) : (
                      bookingPager.pagedItems.map((b) => (
                        <tr key={b.id} className="hover:bg-[var(--surface-secondary)]/35">
                          <td className="px-4 py-3 font-mono-num font-bold text-[var(--primary)]">
                            {bookingSerialMap.get(b.id)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-[var(--text-primary)]">{b.riderName}</div>
                            <div className="text-[var(--text-secondary)]">{b.vehicleLabel}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-[var(--text-primary)]">{b.outletName}</div>
                            <div className="text-[11px] text-[var(--text-secondary)]">{b.serviceType}</div>
                          </td>
                          <td className="px-4 py-3 font-mono-num">
                            {b.date} {b.timeSlot}
                          </td>
                          <td className="px-4 py-3 font-mono-num font-semibold">
                            ₹{b.estimatedCost.toLocaleString('en-IN')}
                          </td>
                          <td className="px-4 py-3 font-mono-num font-bold uppercase text-[var(--success)]">
                            {b.status.replace(/_/g, ' ')}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {bookingPager.pagedItems.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono-num font-bold text-[var(--primary)]">
                        {bookingSerialMap.get(b.id)}
                      </span>
                      <span className="font-mono-num font-bold uppercase text-[var(--success)]">
                        {b.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div className="font-bold text-sm text-[var(--text-primary)]">
                      {b.riderName} · {b.vehicleLabel}
                    </div>
                    <div className="text-[var(--text-secondary)]">
                      {b.outletName} · {b.serviceType} · {b.date} {b.timeSlot}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <PaginationBar
              page={bookingPager.page}
              pageSize={bookingPager.pageSize}
              totalItems={bookingPager.totalItems}
              onPageChange={bookingPager.setPage}
              onPageSizeChange={bookingPager.setPageSize}
            />
          </div>
        )}

        {/* 4. DIRECT SIDEBAR MODULES */}
        {section !== 'dashboard' && section !== 'sos_ops' && section !== 'bookings' && renderSubSection()}
      </div>

      {/* GARAGE CREATE/EDIT MODAL */}
      {garageModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setGarageModal(null)} className="fixed inset-0 bg-black/45 backdrop-blur-[2px]" />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (garageModal.mode === 'create') {
                void runAction(async () => {
                  await adminCreateGarage({
                    legalName: garageModal.legalName,
                    ownerName: garageModal.ownerName,
                    branchName: garageModal.branchName,
                    area: garageModal.area,
                    address: garageModal.address,
                    phone: garageModal.phone,
                    sosEnabled: garageModal.sosEnabled,
                    isCallOnly: garageModal.isCallOnly,
                    verificationStatus: garageModal.verificationStatus,
                  });
                  setGarageModal(null);
                }, `Created garage ${garageModal.branchName}.`);
              } else if (garageModal.branchId) {
                const branchId = garageModal.branchId;
                void runAction(async () => {
                  await adminUpdateGarage(branchId, {
                    name: garageModal.branchName,
                    ownerName: garageModal.ownerName,
                    area: garageModal.area,
                    address: garageModal.address,
                    phone: garageModal.phone,
                    sosEnabled: garageModal.sosEnabled,
                    isCallOnly: garageModal.isCallOnly,
                    verificationStatus: garageModal.verificationStatus,
                  });
                  setGarageModal(null);
                }, `Updated garage ${garageModal.branchName}.`);
              }
            }}
            className="relative z-10 w-full max-w-lg rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">
                {garageModal.mode === 'create' ? 'Add Garage Branch' : 'Edit Garage Branch'}
              </h3>
              <button type="button" onClick={() => setGarageModal(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {garageModal.mode === 'create' && (
                <input
                  type="text"
                  required
                  value={garageModal.legalName}
                  onChange={(e) => setGarageModal({ ...garageModal, legalName: e.target.value })}
                  placeholder="Legal Business Name"
                  className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
                />
              )}
              <input
                type="text"
                required
                value={garageModal.branchName}
                onChange={(e) => setGarageModal({ ...garageModal, branchName: e.target.value })}
                placeholder="Branch Name"
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
              />
              <input
                type="text"
                required
                value={garageModal.ownerName}
                onChange={(e) => setGarageModal({ ...garageModal, ownerName: e.target.value })}
                placeholder="Owner Full Name"
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
              />
              <input
                type="tel"
                required
                value={garageModal.phone}
                onChange={(e) => setGarageModal({ ...garageModal, phone: e.target.value })}
                placeholder="Phone"
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 font-mono-num"
              />
              <select
                value={garageModal.area}
                onChange={(e) => setGarageModal({ ...garageModal, area: e.target.value })}
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
              >
                {HYDERABAD_AREAS.map((a) => (
                  <option key={a.name} value={a.name}>{a.name}</option>
                ))}
              </select>
              <select
                value={garageModal.verificationStatus}
                onChange={(e) =>
                  setGarageModal({
                    ...garageModal,
                    verificationStatus: e.target.value as 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED',
                  })
                }
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
              >
                <option value="APPROVED">APPROVED</option>
                <option value="PENDING">PENDING</option>
                <option value="SUSPENDED">SUSPENDED</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </div>
            <input
              type="text"
              required
              value={garageModal.address}
              onChange={(e) => setGarageModal({ ...garageModal, address: e.target.value })}
              placeholder="Workshop Address"
              className="w-full h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
            />
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={garageModal.sosEnabled}
                  onChange={(e) => setGarageModal({ ...garageModal, sosEnabled: e.target.checked })}
                />
                <span>24/7 SOS Enabled</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={garageModal.isCallOnly}
                  onChange={(e) => setGarageModal({ ...garageModal, isCallOnly: e.target.checked })}
                />
                <span>Call-Only Mode</span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setGarageModal(null)} className="h-10 rounded-xl border border-[var(--border)] px-4 font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={modalSaving} className="h-10 rounded-xl bg-[var(--primary)] px-4 font-bold text-white">
                {modalSaving ? 'Saving…' : 'Save Garage'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SHOWROOM CREATE/EDIT MODAL */}
      {showroomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowroomModal(null)} className="fixed inset-0 bg-black/45 backdrop-blur-[2px]" />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (showroomModal.mode === 'create') {
                void runAction(async () => {
                  await adminCreateShowroom({
                    brandName: showroomModal.brandName,
                    showroomName: showroomModal.showroomName,
                    branchName: showroomModal.branchName,
                    area: showroomModal.area,
                    address: showroomModal.address,
                    phone: showroomModal.phone,
                    isCallOnly: showroomModal.isCallOnly,
                    verificationStatus: showroomModal.verificationStatus,
                  });
                  setShowroomModal(null);
                }, `Created showroom ${showroomModal.branchName}.`);
              } else if (showroomModal.branchId) {
                const branchId = showroomModal.branchId;
                void runAction(async () => {
                  await adminUpdateShowroom(branchId, {
                    name: showroomModal.branchName,
                    area: showroomModal.area,
                    address: showroomModal.address,
                    phone: showroomModal.phone,
                    isCallOnly: showroomModal.isCallOnly,
                    verificationStatus: showroomModal.verificationStatus,
                  });
                  setShowroomModal(null);
                }, `Updated showroom ${showroomModal.branchName}.`);
              }
            }}
            className="relative z-10 w-full max-w-lg rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">
                {showroomModal.mode === 'create' ? 'Add Showroom Branch' : 'Edit Showroom Branch'}
              </h3>
              <button type="button" onClick={() => setShowroomModal(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {showroomModal.mode === 'create' && (
                <>
                  <input
                    type="text"
                    required
                    value={showroomModal.brandName}
                    onChange={(e) => setShowroomModal({ ...showroomModal, brandName: e.target.value })}
                    placeholder="Brand (e.g. Honda)"
                    className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
                  />
                  <input
                    type="text"
                    required
                    value={showroomModal.showroomName}
                    onChange={(e) => setShowroomModal({ ...showroomModal, showroomName: e.target.value })}
                    placeholder="Dealership Group Name"
                    className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
                  />
                </>
              )}
              <input
                type="text"
                required
                value={showroomModal.branchName}
                onChange={(e) => setShowroomModal({ ...showroomModal, branchName: e.target.value })}
                placeholder="Branch Name"
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
              />
              <input
                type="tel"
                required
                value={showroomModal.phone}
                onChange={(e) => setShowroomModal({ ...showroomModal, phone: e.target.value })}
                placeholder="Phone"
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 font-mono-num"
              />
              <select
                value={showroomModal.area}
                onChange={(e) => setShowroomModal({ ...showroomModal, area: e.target.value })}
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
              >
                {HYDERABAD_AREAS.map((a) => (
                  <option key={a.name} value={a.name}>{a.name}</option>
                ))}
              </select>
              <select
                value={showroomModal.verificationStatus}
                onChange={(e) =>
                  setShowroomModal({
                    ...showroomModal,
                    verificationStatus: e.target.value as 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED',
                  })
                }
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
              >
                <option value="APPROVED">APPROVED</option>
                <option value="PENDING">PENDING</option>
                <option value="SUSPENDED">SUSPENDED</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </div>
            <input
              type="text"
              required
              value={showroomModal.address}
              onChange={(e) => setShowroomModal({ ...showroomModal, address: e.target.value })}
              placeholder="Showroom Street Address"
              className="w-full h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
            />
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={showroomModal.isCallOnly}
                onChange={(e) => setShowroomModal({ ...showroomModal, isCallOnly: e.target.checked })}
              />
              <span>Call-Only Mode</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowroomModal(null)} className="h-10 rounded-xl border border-[var(--border)] px-4 font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={modalSaving} className="h-10 rounded-xl bg-[var(--primary)] px-4 font-bold text-white">
                {modalSaving ? 'Saving…' : 'Save Showroom'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PLAN CREATE/EDIT MODAL */}
      {planModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setPlanModal(null)} className="fixed inset-0 bg-black/45 backdrop-blur-[2px]" />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (planModal.mode === 'create') {
                void runAction(async () => {
                  await adminCreatePlan({
                    code: planModal.code.toUpperCase(),
                    name: planModal.name,
                    ownerType: planModal.ownerType,
                    cadence: planModal.cadence,
                    priceInr: Number(planModal.priceInr),
                    isActive: planModal.isActive,
                    description: planModal.description,
                  });
                  setPlanModal(null);
                }, `Created plan ${planModal.name}.`);
              } else if (planModal.planId) {
                const planId = planModal.planId;
                void runAction(async () => {
                  await adminUpdatePlan(planId, {
                    name: planModal.name,
                    priceInr: Number(planModal.priceInr),
                    isActive: planModal.isActive,
                    description: planModal.description,
                  });
                  setPlanModal(null);
                }, `Updated plan ${planModal.name}.`);
              }
            }}
            className="relative z-10 w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">
                {planModal.mode === 'create' ? 'Create Subscription Plan' : 'Edit Subscription Plan'}
              </h3>
              <button type="button" onClick={() => setPlanModal(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              disabled={planModal.mode === 'edit'}
              value={planModal.code}
              onChange={(e) => setPlanModal({ ...planModal, code: e.target.value.toUpperCase() })}
              placeholder="Plan Code (e.g. GARAGE_PRO_999_MO)"
              className="w-full h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 font-mono-num disabled:opacity-60"
            />
            <input
              type="text"
              required
              value={planModal.name}
              onChange={(e) => setPlanModal({ ...planModal, name: e.target.value })}
              placeholder="Plan Name"
              className="w-full h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                disabled={planModal.mode === 'edit'}
                value={planModal.ownerType}
                onChange={(e) => setPlanModal({ ...planModal, ownerType: e.target.value as SubscriptionPlan['ownerType'] })}
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
              >
                <option value="GARAGE_BRANCH">GARAGE_BRANCH</option>
                <option value="SHOWROOM_BRANCH">SHOWROOM_BRANCH</option>
                <option value="EXTRA_SUPERVISOR">EXTRA_SUPERVISOR</option>
              </select>
              <select
                disabled={planModal.mode === 'edit'}
                value={planModal.cadence}
                onChange={(e) => setPlanModal({ ...planModal, cadence: e.target.value as SubscriptionPlan['cadence'] })}
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
              >
                <option value="MONTHLY">MONTHLY</option>
                <option value="YEARLY">YEARLY</option>
              </select>
            </div>
            <input
              type="number"
              required
              min={1}
              value={planModal.priceInr}
              onChange={(e) => setPlanModal({ ...planModal, priceInr: Number(e.target.value) })}
              placeholder="Price INR"
              className="w-full h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 font-mono-num"
            />
            <input
              type="text"
              value={planModal.description}
              onChange={(e) => setPlanModal({ ...planModal, description: e.target.value })}
              placeholder="Description"
              className="w-full h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
            />
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={planModal.isActive}
                onChange={(e) => setPlanModal({ ...planModal, isActive: e.target.checked })}
              />
              <span>Plan Active</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPlanModal(null)} className="h-10 rounded-xl border border-[var(--border)] px-4 font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={modalSaving} className="h-10 rounded-xl bg-[var(--primary)] px-4 font-bold text-white">
                {modalSaving ? 'Saving…' : 'Save Plan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SPARE PART EDIT MODAL */}
      {spareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setSpareModal(null)} className="fixed inset-0 bg-black/45 backdrop-blur-[2px]" />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction(async () => {
                await adminUpdateSpare(spareModal.id, {
                  name: spareModal.name,
                  brand: spareModal.brand,
                  category: spareModal.category,
                  priceInr: Number(spareModal.priceInr),
                  stockQuantity: Number(spareModal.stockQuantity),
                  isActive: spareModal.isActive,
                  area: spareModal.area,
                });
                setSpareModal(null);
              }, `Updated spare part ${spareModal.name}.`);
            }}
            className="relative z-10 w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Edit Spare · {spareModal.serial}</h3>
              <button type="button" onClick={() => setSpareModal(null)}><X className="w-4 h-4" /></button>
            </div>
            <input
              type="text"
              required
              value={spareModal.name}
              onChange={(e) => setSpareModal({ ...spareModal, name: e.target.value })}
              placeholder="Part Name"
              className="w-full h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                required
                min={1}
                value={spareModal.priceInr}
                onChange={(e) => setSpareModal({ ...spareModal, priceInr: Number(e.target.value) })}
                placeholder="Price INR"
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 font-mono-num"
              />
              <input
                type="number"
                required
                min={0}
                value={spareModal.stockQuantity}
                onChange={(e) => setSpareModal({ ...spareModal, stockQuantity: Number(e.target.value) })}
                placeholder="Stock Qty"
                className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 font-mono-num"
              />
            </div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={spareModal.isActive}
                onChange={(e) => setSpareModal({ ...spareModal, isActive: e.target.checked })}
              />
              <span>Active in Catalogue</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setSpareModal(null)} className="h-10 rounded-xl border border-[var(--border)] px-4 font-semibold">Cancel</button>
              <button type="submit" disabled={modalSaving} className="h-10 rounded-xl bg-[var(--primary)] px-4 font-bold text-white">Save Spare</button>
            </div>
          </form>
        </div>
      )}

      {/* STAFF EDIT MODAL */}
      {staffModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setStaffModal(null)} className="fixed inset-0 bg-black/45 backdrop-blur-[2px]" />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction(async () => {
                await adminUpdateStaff(staffModal.id, {
                  fullName: staffModal.fullName,
                  email: staffModal.email,
                  active: staffModal.active,
                });
                setStaffModal(null);
              }, `Updated Admin ${staffModal.fullName}.`);
            }}
            className="relative z-10 w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Edit Admin · {staffModal.serial}</h3>
              <button type="button" onClick={() => setStaffModal(null)}><X className="w-4 h-4" /></button>
            </div>
            <input
              type="text"
              required
              value={staffModal.fullName}
              onChange={(e) => setStaffModal({ ...staffModal, fullName: e.target.value })}
              placeholder="Full Name"
              className="w-full h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
            />
            <input
              type="email"
              value={staffModal.email}
              onChange={(e) => setStaffModal({ ...staffModal, email: e.target.value })}
              placeholder="Email (optional)"
              className="w-full h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
            />
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={staffModal.active}
                onChange={(e) => setStaffModal({ ...staffModal, active: e.target.checked })}
              />
              <span>Account Active</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setStaffModal(null)} className="h-10 rounded-xl border border-[var(--border)] px-4 font-semibold">Cancel</button>
              <button type="submit" disabled={modalSaving} className="h-10 rounded-xl bg-[var(--primary)] px-4 font-bold text-white">Save Changes</button>
            </div>
          </form>
        </div>
      )}

      {/* RIDER EDIT MODAL */}
      {editingRider && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setEditingRider(null)} className="fixed inset-0 bg-black/45 backdrop-blur-[2px]" />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction(async () => {
                await apiClient.adminUpdateRiderV1(editingRider.id, {
                  fullName: editingRider.name,
                  isActive: editingRider.isActive,
                });
                setEditingRider(null);
                setRiderDirectoryRetry((r) => r + 1);
              }, `Updated rider ${editingRider.name}.`);
            }}
            className="relative z-10 w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Edit Rider · {editingRider.serial}</h3>
              <button type="button" onClick={() => setEditingRider(null)}><X className="w-4 h-4" /></button>
            </div>
            <input
              type="text"
              required
              value={editingRider.name}
              onChange={(e) => setEditingRider({ ...editingRider, name: e.target.value })}
              placeholder="Rider Full Name"
              className="w-full h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3"
            />
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={editingRider.isActive}
                onChange={(e) => setEditingRider({ ...editingRider, isActive: e.target.checked })}
              />
              <span>Account Active</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingRider(null)} className="h-10 rounded-xl border border-[var(--border)] px-4 font-semibold">Cancel</button>
              <button type="submit" disabled={modalSaving} className="h-10 rounded-xl bg-[var(--primary)] px-4 font-bold text-white">Save Rider</button>
            </div>
          </form>
        </div>
      )}
    </DesktopSidebarShell>
  );
};
