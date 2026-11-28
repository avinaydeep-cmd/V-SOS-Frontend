import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  HYDERABAD_AREAS,
  INITIAL_ADMIN_TEAM,
  INITIAL_AUDIT_LOGS,
  INITIAL_BOOKINGS,
  INITIAL_COMPLAINTS,
  INITIAL_HISTORY,
  INITIAL_INVOICES,
  INITIAL_MARKETPLACE_VEHICLES,
  INITIAL_MECHANICS,
  INITIAL_NOTIFICATIONS,
  INITIAL_OUTLETS,
  INITIAL_REFUNDS,
  INITIAL_SOS_REQUESTS,
  INITIAL_SPARES_CATALOG,
  INITIAL_SUPERVISORS,
  INITIAL_SUPPORT_TICKETS,
  INITIAL_VEHICLES,
} from '../data/seedData';
import {
  apiClient,
  DemoAccountSummary,
  getMemoryBearerToken,
  mapApiRoleToUi,
  setMemoryBearerToken,
} from '../services/apiClient';
import { nativeBridge } from '../services/nativeBridge';
import { socketClient } from '../services/socketClient';
import {
  AdminTeamMember,
  AppNotification,
  AuditLog,
  AuthUser,
  BookingStatus,
  Complaint,
  LanguageCode,
  MarketplaceVehicle,
  Mechanic,
  RefundRecord,
  RefundStatus,
  RequestedSpare,
  ServiceBooking,
  ServiceHistoryRecord,
  ServiceOutlet,
  SOSRequest,
  SOSStatus,
  SparePartListing,
  SubscriptionInvoice,
  Supervisor,
  SupportTicket,
  UserRole,
  Vehicle,
} from '../types/bikesos';

const PREFS_STORAGE_KEY = 'bike_sos_prefs_v2';

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.max(0.4, Number((R * c).toFixed(1)));
}

export function roadDistanceKm(straightKm: number): number {
  return Number((straightKm * 1.28).toFixed(1));
}

export function computeGarageSOSFee(distanceKm: number): { base: number; extra: number; total: number } {
  const base = 250;
  const extraKm = Math.max(0, Math.ceil(distanceKm - 5));
  const extra = extraKm * 10;
  return { base, extra, total: base + extra };
}

interface RiderProfile {
  id: string;
  name: string;
  phone: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  mapX: number;
  mapY: number;
  gpsAccuracy: number;
  trustedContact: string;
  onboarded: boolean;
}

interface PersistedState {
  language: LanguageCode;
  riderProfile: RiderProfile;
  activeGarageId: string;
  activeShowroomId: string;
  activeSupervisorId: string;
  vehicles: Vehicle[];
  selectedVehicleId: string;
  outlets: ServiceOutlet[];
  supervisors: Supervisor[];
  mechanics: Mechanic[];
  sosRequests: SOSRequest[];
  bookings: ServiceBooking[];
  history: ServiceHistoryRecord[];
  marketplaceVehicles: MarketplaceVehicle[];
  favoriteListingIds: string[];
  sparesCatalog: SparePartListing[];
  sparesCart: { partId: string; qty: number }[];
  refunds: RefundRecord[];
  complaints: Complaint[];
  invoices: SubscriptionInvoice[];
  notifications: AppNotification[];
  supportTickets: SupportTicket[];
  adminTeam: AdminTeamMember[];
  auditLogs: AuditLog[];
}

const EMPTY_PRODUCTION_STATE: PersistedState = {
  language: 'en',
  riderProfile: {
    id: '',
    name: '',
    phone: '',
    area: 'Madhapur',
    address: 'Madhapur, Hyderabad',
    lat: 17.4486,
    lng: 78.3908,
    mapX: 34,
    mapY: 42,
    gpsAccuracy: 12,
    trustedContact: '',
    onboarded: false,
  },
  activeGarageId: '',
  activeShowroomId: '',
  activeSupervisorId: '',
  vehicles: [],
  selectedVehicleId: '',
  outlets: [],
  supervisors: [],
  mechanics: [],
  sosRequests: [],
  bookings: [],
  history: [],
  marketplaceVehicles: [],
  favoriteListingIds: [],
  sparesCatalog: [],
  sparesCart: [],
  refunds: [],
  complaints: [],
  invoices: [],
  notifications: [],
  supportTickets: [],
  adminTeam: [],
  auditLogs: [],
};

const SANDBOX_FALLBACK_STATE: PersistedState = {
  language: 'en',
  riderProfile: {
    id: 'rider-1',
    name: 'Ananya Reddy',
    phone: '+91 91210 88220',
    area: 'Madhapur',
    address: 'Cyber Pearl Gate 2, Hitech City Rd, Madhapur, Hyderabad',
    lat: 17.4486,
    lng: 78.3908,
    mapX: 34,
    mapY: 42,
    gpsAccuracy: 9,
    trustedContact: '+91 98480 11223 (Karthik)',
    onboarded: true,
  },
  activeGarageId: 'gar-1',
  activeShowroomId: 'show-1',
  activeSupervisorId: 'sup-1',
  vehicles: INITIAL_VEHICLES,
  selectedVehicleId: 'veh-1',
  outlets: INITIAL_OUTLETS,
  supervisors: INITIAL_SUPERVISORS,
  mechanics: INITIAL_MECHANICS,
  sosRequests: INITIAL_SOS_REQUESTS,
  bookings: INITIAL_BOOKINGS,
  history: INITIAL_HISTORY,
  marketplaceVehicles: INITIAL_MARKETPLACE_VEHICLES,
  favoriteListingIds: ['MKT-102'],
  sparesCatalog: INITIAL_SPARES_CATALOG,
  sparesCart: [],
  refunds: INITIAL_REFUNDS,
  complaints: INITIAL_COMPLAINTS,
  invoices: INITIAL_INVOICES,
  notifications: INITIAL_NOTIFICATIONS,
  supportTickets: INITIAL_SUPPORT_TICKETS,
  adminTeam: INITIAL_ADMIN_TEAM,
  auditLogs: INITIAL_AUDIT_LOGS,
};

interface AppStateContextValue extends PersistedState {
  authUser: AuthUser | null;
  authLoading: boolean;
  demoMode: boolean;
  demoAccounts: DemoAccountSummary[];
  activeRole: UserRole;
  isOnline: boolean;
  syncError: string | null;
  pushEnabled: boolean;
  setPushEnabled: (v: boolean) => void;
  refreshFromServer: () => Promise<void>;
  verifyOtpAndLogin: (countryCode: string, phone: string, otp: string, name?: string) => Promise<void>;
  loginWithPassword: (countryCode: string, phone: string, password: string) => Promise<void>;
  registerWithPassword: (countryCode: string, phone: string, password: string, fullName: string) => Promise<void>;
  registerPartner: (params: {
    accountType: 'garage' | 'manager';
    countryCode: string;
    phone: string;
    password: string;
    fullName: string;
    businessName: string;
    branchName?: string;
    brandName?: string;
    area: string;
    address: string;
  }) => Promise<void>;
  provisionSupervisorAccount: (params: {
    branchId: string;
    name: string;
    countryCode?: string;
    phone: string;
    password: string;
  }) => Promise<void>;
  provisionAdminStaff: (params: {
    fullName: string;
    countryCode?: string;
    phone: string;
    password: string;
    adminRole?: string;
  }) => Promise<void>;
  loginWithDemoAccount: (accountId: string) => Promise<void>;
  logout: () => Promise<void>;
  setActiveRole: (role: UserRole) => void;
  setLanguage: (lang: LanguageCode) => void;
  updateRiderProfile: (patch: Partial<RiderProfile>) => void;
  setRiderArea: (areaName: string) => void;
  setSelectedVehicleId: (id: string) => void;
  setActiveGarageId: (id: string) => void;
  setActiveShowroomId: (id: string) => void;
  setActiveSupervisorId: (id: string) => void;
  addVehicle: (v: Omit<Vehicle, 'id' | 'riderId'>) => void;
  updateVehicle: (id: string, patch: Partial<Vehicle>) => void;
  deleteVehicle: (id: string) => void;
  setPrimaryVehicle: (id: string) => void;
  createSOSRequest: (issueSummary: string, paymentMethod: 'UPI' | 'Card') => SOSRequest | null;
  acceptSOSRequest: (sosId: string, garageId: string, mechanicId?: string) => void;
  rejectSOSRequest: (sosId: string, garageId: string, reason?: string) => void;
  updateSOSStatus: (sosId: string, status: SOSStatus, mechanicId?: string) => void;
  cancelSOSRequest: (sosId: string, reason: string) => void;
  rateSOSRequest: (sosId: string, rating: number, review: string) => void;
  retrySOSDispatch: (sosId: string) => void;
  toggleGarageSOS: (garageId: string) => void;
  updateOutlet: (id: string, patch: Partial<ServiceOutlet>) => void;
  registerGarage: (data: {
    name: string;
    ownerName: string;
    phone: string;
    area: string;
    address: string;
    supportedBrands: string[];
    servicesOffered: string[];
  }) => ServiceOutlet;
  verifyOutlet: (id: string, status: 'approved' | 'rejected' | 'suspended', actorRole?: string) => void;
  toggleCallOnlyOutlet: (id: string) => void;
  addMechanic: (m: Omit<Mechanic, 'id' | 'activeJobsCount' | 'completedJobsCount'>) => void;
  updateMechanic: (id: string, patch: Partial<Mechanic>) => void;
  addSupervisor: (s: Omit<Supervisor, 'id' | 'assignedJobsCount' | 'completedJobsCount'>) => void;
  updateSupervisor: (id: string, patch: Partial<Supervisor>) => void;
  createBooking: (b: {
    outletId: string;
    serviceType: string;
    problemDescription: string;
    date: string;
    timeSlot: string;
    sparesRequested: string[];
    estimatedCost: number;
    isWalkIn?: boolean;
    riderName?: string;
    vehicleLabel?: string;
    mechanicId?: string;
  }) => ServiceBooking;
  updateBookingStatus: (bookingId: string, status: BookingStatus, notes?: string) => void;
  assignSupervisorToBooking: (bookingId: string, supervisorId: string) => void;
  assignMechanicToBooking: (bookingId: string, mechanicId: string) => void;
  respondToBookingSpares: (bookingId: string, responses: RequestedSpare[]) => void;
  requestAdditionalWorkApproval: (bookingId: string, description: string, cost: number) => void;
  respondToAdditionalWork: (bookingId: string, approved: boolean) => void;
  rateBooking: (bookingId: string, rating: number) => void;
  toggleFavoriteListing: (id: string) => void;
  addMarketplaceVehicle: (v: Omit<MarketplaceVehicle, 'id' | 'status' | 'enquiriesCount'>) => void;
  moderateMarketplaceVehicle: (id: string, status: 'approved' | 'rejected') => void;
  addToSparesCart: (partId: string) => void;
  removeFromSparesCart: (partId: string) => void;
  clearSparesCart: () => void;
  updateRefundStatus: (refundId: string, status: RefundStatus) => void;
  createComplaint: (c: Omit<Complaint, 'id' | 'status' | 'createdAt'>) => void;
  updateComplaintStatus: (id: string, status: Complaint['status'], resolutionNote?: string) => void;
  updateOutletSubscription: (outletId: string, plan: ServiceOutlet['subscriptionPlan'], amount: number, cadence: 'Monthly' | 'Yearly') => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addNotification: (n: Omit<AppNotification, 'id' | 'read' | 'timestamp'>) => void;
  addSupportMessage: (ticketId: string, sender: 'rider' | 'support', text: string) => void;
  createSupportTicket: (subject: string, message: string) => void;
  resetDemoState: () => void;
  activeRiderSOS: SOSRequest | undefined;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

function nowTimeStr() {
  return new Date().toTimeString().slice(0, 8);
}

function nowDateTimeStr() {
  const d = new Date();
  return `${d.toISOString().slice(0, 10)} ${d.toTimeString().slice(0, 5)}`;
}

function mapApiSosStatusToUi(status: string): SOSStatus {
  return String(status || 'SEARCHING').toLowerCase() as SOSStatus;
}

function mapUiSosStatusToApi(status: SOSStatus): string {
  return String(status).toUpperCase();
}

function mapApiBookingStatusToUi(status: string): BookingStatus {
  return String(status || 'PENDING').toLowerCase() as BookingStatus;
}

function mapUiBookingStatusToApi(status: BookingStatus): string {
  return String(status).toUpperCase();
}

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(() => {
    try {
      const savedPrefs = localStorage.getItem(PREFS_STORAGE_KEY);
      if (savedPrefs) {
        const parsed = JSON.parse(savedPrefs);
        return {
          ...EMPTY_PRODUCTION_STATE,
          language: parsed.language || 'en',
          selectedVehicleId: parsed.selectedVehicleId || '',
          favoriteListingIds: parsed.favoriteListingIds || [],
          sparesCart: parsed.sparesCart || [],
        };
      }
    } catch {
      // ignore storage errors
    }
    return EMPTY_PRODUCTION_STATE;
  });

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [demoMode, setDemoMode] = useState<boolean>(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountSummary[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [pushEnabled, setPushEnabled] = useState<boolean>(true);

  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({
          language: state.language,
          selectedVehicleId: state.selectedVehicleId,
          favoriteListingIds: state.favoriteListingIds,
          sparesCart: state.sparesCart,
        })
      );
    } catch {
      // ignore
    }
  }, [state.language, state.selectedVehicleId, state.favoriteListingIds, state.sparesCart]);

  useEffect(() => {
    return nativeBridge.subscribeNetwork((connected) => {
      setIsOnline(connected);
    });
  }, []);

  const reportError = useCallback((err: unknown, fallbackMessage: string) => {
    const msg = err instanceof Error ? err.message : fallbackMessage;
    setSyncError(msg);
  }, []);

  const applySandboxSnapshot = useCallback((payload: Record<string, unknown>, user: AuthUser) => {
    setState((prev) => ({
      ...prev,
      riderProfile: (payload.riderProfile as RiderProfile) || prev.riderProfile,
      vehicles: (payload.vehicles as Vehicle[])?.length ? (payload.vehicles as Vehicle[]) : prev.vehicles,
      outlets: (payload.outlets as ServiceOutlet[]) || prev.outlets,
      supervisors: (payload.supervisors as Supervisor[]) || prev.supervisors,
      mechanics: (payload.mechanics as Mechanic[]) || prev.mechanics,
      sosRequests: (payload.sosRequests as SOSRequest[]) || prev.sosRequests,
      bookings: (payload.bookings as ServiceBooking[]) || prev.bookings,
      history: (payload.history as ServiceHistoryRecord[]) || prev.history,
      marketplaceVehicles: (payload.marketplaceVehicles as MarketplaceVehicle[]) || prev.marketplaceVehicles,
      sparesCatalog: (payload.sparesCatalog as SparePartListing[])?.length
        ? (payload.sparesCatalog as SparePartListing[])
        : prev.sparesCatalog,
      refunds: (payload.refunds as RefundRecord[]) || prev.refunds,
      complaints: (payload.complaints as Complaint[]) || prev.complaints,
      invoices: (payload.invoices as SubscriptionInvoice[]) || prev.invoices,
      notifications: (payload.notifications as AppNotification[]) || prev.notifications,
      supportTickets: (payload.supportTickets as SupportTicket[]) || prev.supportTickets,
      adminTeam: (payload.adminTeam as AdminTeamMember[]) || prev.adminTeam,
      auditLogs: (payload.auditLogs as AuditLog[]) || prev.auditLogs,
      activeGarageId: user.outletId && user.role === 'garage' ? user.outletId : prev.activeGarageId,
      activeShowroomId: user.outletId && user.role === 'manager' ? user.outletId : prev.activeShowroomId,
      activeSupervisorId: user.supervisorId && user.role === 'supervisor' ? user.supervisorId : prev.activeSupervisorId,
    }));
  }, []);

  const hydrateProductionV1 = useCallback(async (user: AuthUser) => {
    const [discoveryRes, activeSosRes, bookingsRes, mktRes, sparesRes, notifRes, complaintsRes, ticketsRes] =
      await Promise.all([
        apiClient.discoverOutlets({ lat: 17.4486, lng: 78.3908, radiusKm: 50, type: 'ALL' }),
        apiClient.getActiveSosV1(),
        apiClient.getBookingsV1(),
        apiClient.getMarketplaceListings(),
        apiClient.getSpareParts(),
        apiClient.getNotifications(),
        apiClient.getComplaints(),
        apiClient.getSupportTickets(),
      ]);

    const rawOutlets: Array<Record<string, unknown>> = Array.isArray(discoveryRes.outlets)
      ? (discoveryRes.outlets as Array<Record<string, unknown>>)
      : [
          ...((discoveryRes.garages || []) as Array<Record<string, unknown>>).map((g) => ({ ...g, type: 'garage' })),
          ...((discoveryRes.showrooms || []) as Array<Record<string, unknown>>).map((s) => ({ ...s, type: 'showroom' })),
        ];

    const mappedOutlets: ServiceOutlet[] = rawOutlets.map((o) => {
      const isShowroom = String(o.type || '').toLowerCase() === 'showroom';
      return {
        id: String(o.id),
        name: String(o.name || (isShowroom ? 'Authorized Showroom' : 'Garage Partner')),
        type: isShowroom ? 'showroom' : 'garage',
        brand: String(o.brand || (isShowroom ? 'Multi-Brand' : 'All Brands')),
        area: String(o.area || 'Hyderabad'),
        address: String(o.address || ''),
        lat: Number(o.lat || 17.44),
        lng: Number(o.lng || 78.39),
        mapX: isShowroom ? 55 : 40,
        mapY: isShowroom ? 50 : 45,
        phone: String(o.phone || ''),
        operatingHours: isShowroom ? '09:00–20:00' : '08:00–22:00',
        isOpenNow: true,
        sosEnabled: isShowroom ? false : Boolean(o.sosEnabled),
        isVerified: Boolean(o.isVerified ?? true),
        verificationStatus: String(o.verificationStatus || 'approved').toLowerCase() as ServiceOutlet['verificationStatus'],
        isCallOnly: Boolean(o.isCallOnly),
        rating: Number(o.ratingAvg || (isShowroom ? 4.7 : 4.6)),
        reviewCount: Number(o.reviewCount || 0),
        complaintsCount: Number(o.complaintsCount || 0),
        qualityFlagged: Boolean(o.qualityFlagged),
        servicesOffered: [],
        supportedBrands: Array.isArray(o.supportedBrands) ? (o.supportedBrands as string[]) : [],
        capacityPerSlot: isShowroom ? 3 : 2,
        bookedSlots: {},
        subscriptionPlan: isShowroom ? 'showroom_monthly_4999' : 'garage_monthly_499',
        subscriptionStatus: 'active',
        renewalDate: '',
        extraSupervisorsCount: 0,
        sparesInventory: [],
      };
    });

    const mappedSos: SOSRequest[] = (activeSosRes.sosRequests as Array<Record<string, unknown>>).map((s) => ({
      id: String(s.id),
      riderId: String(s.riderId),
      riderName: user.name,
      vehicleId: String(s.vehicleId),
      vehicleLabel: String(s.code || 'Vehicle'),
      vehicleBrand: 'Bike',
      area: String(s.area || ''),
      address: String(s.address || ''),
      lat: Number(s.lat || 17.44),
      lng: Number(s.lng || 78.39),
      mapX: 40,
      mapY: 45,
      gpsAccuracyMeters: Number(s.gpsAccuracyMeters || 15),
      issueSummary: String(s.issueSummary || ''),
      status: mapApiSosStatusToUi(String(s.status)),
      eligibleGarageIds: [],
      currentGarageId: s.currentGarageId ? String(s.currentGarageId) : null,
      rejectedGarageIds: [],
      attemptNumber: Number(s.attemptNumber || 1),
      countdownSeconds: s.offerExpiresAt
        ? Math.max(0, Math.round((new Date(String(s.offerExpiresAt)).getTime() - Date.now()) / 1000))
        : 0,
      garageDistanceKm: Number(s.garageDistanceKm || 0),
      etaMinutes: Number(s.etaMinutes || 0),
      bikeSosFee: Number(s.bikeSosFeeInr || 50),
      garageBaseFee: Number(s.garageBaseFeeInr || 250),
      extraKmFee: Number(s.extraKmFeeInr || 0),
      totalGarageFee: Number(s.totalGarageFeeInr || 250),
      paymentMethod: 'UPI',
      bikeSosFeePaid: Boolean(s.bikeSosFeePaid),
      refundStatus: 'none',
      createdAt: String(s.createdAt || ''),
      timeline: Array.isArray(s.statusHistory)
        ? (s.statusHistory as Array<Record<string, unknown>>).map((h) => ({
            time: String(h.createdAt || '').slice(11, 19),
            label: String(h.label || h.status),
            detail: String(h.detail || ''),
          }))
        : [],
    }));

    const mappedBookings: ServiceBooking[] = (bookingsRes.bookings as Array<Record<string, unknown>>).map((b) => ({
      id: String(b.id),
      riderId: String(b.riderId || ''),
      riderName: String(b.walkInRiderName || user.name),
      riderPhoneMasked: '+91 *****',
      vehicleId: String(b.vehicleId || ''),
      vehicleLabel: String(b.walkInVehicleLabel || b.code || 'Two-Wheeler'),
      vehicleBrand: 'Bike',
      outletId: String(b.garageBranchId || b.showroomBranchId || ''),
      outletName: 'BIKE SOS Partner',
      outletType: b.showroomBranchId ? 'showroom' : 'garage',
      serviceType: String(b.serviceType || ''),
      problemDescription: String(b.problemDescription || ''),
      date: String(b.scheduledDate || '').slice(0, 10),
      timeSlot: String(b.timeSlot || ''),
      sparesRequested: Array.isArray(b.sparesRequested) ? (b.sparesRequested as RequestedSpare[]) : [],
      status: mapApiBookingStatusToUi(String(b.status)),
      supervisorId: b.supervisorId ? String(b.supervisorId) : undefined,
      estimatedCost: Number(b.estimatedCostInr || 0),
      isWalkIn: Boolean(b.isWalkIn),
      createdAt: String(b.createdAt || ''),
    }));

    let riderProfilePatch: Partial<RiderProfile> | undefined;
    let vehiclesPatch: Vehicle[] | undefined;
    let historyPatch: ServiceHistoryRecord[] | undefined;

    if (user.role === 'rider') {
      const rRes = await apiClient.getRiderMe();
      const rp = (rRes.profile || rRes.rider || {}) as Record<string, unknown>;
      riderProfilePatch = {
        id: String(rp.id || user.id),
        name: user.name,
        phone: user.phone,
        area: String(rp.area || 'Madhapur'),
        address: String(rp.address || ''),
        lat: Number(rp.lat || 17.4486),
        lng: Number(rp.lng || 78.3908),
        mapX: 34,
        mapY: 42,
        gpsAccuracy: Number(rp.gpsAccuracyMeters || 12),
        trustedContact: String(rp.trustedContactPhone || rp.trustedContact || ''),
        onboarded: Boolean(rp.onboarded ?? true),
      };
      if (Array.isArray(rp.vehicles)) {
        vehiclesPatch = (rp.vehicles as Array<Record<string, unknown>>).map((v) => {
          const odometer = Number(v.odometerKm || 0);
          const lastServiceOdo = Number(v.lastServiceOdo ?? odometer);
          const reminderDaysInterval = Number(v.reminderDaysInterval ?? 90);
          const reminderKmInterval = Number(v.reminderKmInterval ?? 3000);
          const lastServiceDate = v.lastServiceDate ? String(v.lastServiceDate).slice(0, 10) : '';
          const nextDueDate = new Date(
            (lastServiceDate ? new Date(lastServiceDate).getTime() : Date.now()) +
              reminderDaysInterval * 24 * 60 * 60 * 1000
          )
            .toISOString()
            .slice(0, 10);
          return {
            id: String(v.id),
            riderId: String(rp.id || user.id),
            brand: String((v.brand as { name?: string })?.name || 'Honda'),
            model: String(v.modelName || ''),
            category: String(v.category || 'scooter').toLowerCase() as Vehicle['category'],
            regNumber: String(v.regNumber || ''),
            year: Number(v.year || 2024),
            odometer,
            lastServiceDate,
            lastServiceOdo,
            nextServiceDueDate: nextDueDate,
            nextServiceDueOdo: lastServiceOdo + reminderKmInterval,
            reminderDaysInterval,
            reminderKmInterval,
            isPrimary: Boolean(v.isPrimary),
          };
        });
      }
    }

    setState((prev) => ({
      ...prev,
      riderProfile: riderProfilePatch ? { ...prev.riderProfile, ...riderProfilePatch } : prev.riderProfile,
      vehicles: vehiclesPatch || prev.vehicles,
      selectedVehicleId:
        vehiclesPatch && vehiclesPatch.length > 0 && !vehiclesPatch.some((v) => v.id === prev.selectedVehicleId)
          ? vehiclesPatch[0].id
          : prev.selectedVehicleId,
      history: historyPatch || prev.history,
      outlets: mappedOutlets,
      sosRequests: mappedSos,
      bookings: mappedBookings,
      marketplaceVehicles: mktRes.listings as MarketplaceVehicle[],
      sparesCatalog: sparesRes.spares as SparePartListing[],
      notifications: (notifRes.notifications as Array<Record<string, unknown>>).map((n) => ({
        id: String(n.id),
        targetRole: String(n.targetRole || 'rider').toLowerCase() as AppNotification['targetRole'],
        title: String(n.title || ''),
        message: String(n.message || ''),
        type: String(n.type || 'sos') as AppNotification['type'],
        read: Boolean(n.isRead),
        timestamp: String(n.createdAt || ''),
      })),
      complaints: complaintsRes.complaints as Complaint[],
      supportTickets: ticketsRes.tickets as SupportTicket[],
    }));
  }, []);

  const refreshFromServer = useCallback(async () => {
    try {
      if (demoMode) {
        const res = await apiClient.bootstrapSandbox();
        setAuthUser(res.user);
        applySandboxSnapshot(res.data, res.user);
        setSyncError(null);
      } else if (authUser) {
        await hydrateProductionV1(authUser);
        setSyncError(null);
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('401')) {
        setAuthUser(null);
      } else {
        reportError(err, 'Unable to synchronize with BIKE SOS backend');
      }
    }
  }, [demoMode, authUser, applySandboxSnapshot, hydrateProductionV1, reportError]);

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      try {
        const health = await apiClient.checkServerHealth();
        if (!mounted) return;
        setDemoMode(Boolean(health.demoMode));

        if (health.demoMode) {
          const demoRes = await apiClient.getDemoAccounts().catch(() => ({ demoMode: false, accounts: [] }));
          if (mounted) setDemoAccounts(demoRes.accounts);
          const boot = await apiClient.bootstrapSandbox();
          if (mounted) {
            setAuthUser(boot.user);
            applySandboxSnapshot(boot.data, boot.user);
          }
        } else {
          const me = await apiClient.restoreSessionV1();
          if (mounted && me?.user) {
            const uiUser: AuthUser = {
              id: me.user.sub,
              name: me.user.name,
              phone: me.user.phone,
              role: mapApiRoleToUi(me.user.role),
              outletId: me.user.garageBranchIds[0] || me.user.showroomBranchIds[0],
              supervisorId: me.user.supervisorId,
              avatarInitials: me.user.name.slice(0, 2).toUpperCase() || 'BS',
            };
            setAuthUser(uiUser);
            await hydrateProductionV1(uiUser);
          }
        }
      } catch {
        if (mounted) {
          setAuthUser(null);
        }
      } finally {
        if (mounted) setAuthLoading(false);
      }
    };
    void init();
    return () => {
      mounted = false;
    };
  }, [applySandboxSnapshot, hydrateProductionV1]);

  // Connect authenticated Socket.IO + register FCM device token when signed in
  useEffect(() => {
    if (!authUser || demoMode) return;
    const token = getMemoryBearerToken();
    if (!token) return;

    socketClient.connect(token);
    const offSosOffer = socketClient.on('sos:offer', () => void refreshFromServer());
    const offSosAccepted = socketClient.on('sos:accepted', () => void refreshFromServer());
    const offSosStatus = socketClient.on('sos:status', () => void refreshFromServer());
    const offSosCascade = socketClient.on('sos:cascaded', () => void refreshFromServer());
    const offSosFailed = socketClient.on('sos:failed', () => void refreshFromServer());
    const offBooking = socketClient.on('booking:created', () => void refreshFromServer());

    let pushCleanup: (() => void) | undefined;
    if (pushEnabled) {
      void nativeBridge
        .registerPushNotifications(async (fcmToken) => {
          await apiClient.registerDeviceToken(fcmToken, 'android').catch(() => {});
        })
        .then((res) => {
          pushCleanup = res.cleanup;
        });
    }

    return () => {
      offSosOffer();
      offSosAccepted();
      offSosStatus();
      offSosCascade();
      offSosFailed();
      offBooking();
      socketClient.disconnect();
      pushCleanup?.();
    };
  }, [authUser, demoMode, pushEnabled, refreshFromServer]);

  // Periodic sync only in sandbox mode (production uses Socket.IO events + explicit mutations)
  useEffect(() => {
    if (!authUser || !isOnline || !demoMode) return;
    const timer = window.setInterval(() => {
      void refreshFromServer();
    }, 3000);
    return () => clearInterval(timer);
  }, [authUser, isOnline, demoMode, refreshFromServer]);

  const verifyOtpAndLogin = async (countryCode: string, phone: string, otp: string, name?: string) => {
    if (demoMode) {
      const res = await apiClient.verifyOtpSandbox(countryCode, phone, otp, name);
      setMemoryBearerToken(res.token);
      const boot = await apiClient.bootstrapSandbox();
      applySandboxSnapshot(boot.data, boot.user);
      setAuthUser(boot.user || res.user);
      nativeBridge.triggerHaptic('success');
      return;
    }

    const res = await apiClient.verifyOtpV1({
      countryCode,
      phone,
      otp,
      fullName: name,
      platform: nativeBridge.isNative() ? 'android' : 'web',
      deviceName: nativeBridge.platformName(),
    });

    const uiUser: AuthUser = {
      id: res.user.id,
      name: res.user.name,
      phone: res.user.phone,
      role: mapApiRoleToUi(res.user.role),
      outletId: res.user.garageBranchIds[0] || res.user.showroomBranchIds[0],
      supervisorId: res.user.supervisorId,
      avatarInitials: res.user.name.slice(0, 2).toUpperCase() || 'BS',
    };
    await hydrateProductionV1(uiUser);
    setAuthUser(uiUser);
    nativeBridge.triggerHaptic('success');
  };

  const loginWithPassword = async (countryCode: string, phone: string, password: string) => {
    if (demoMode) {
      const res = await apiClient.loginWithPasswordSandbox(countryCode, phone, password);
      setMemoryBearerToken(res.token);
      const boot = await apiClient.bootstrapSandbox();
      applySandboxSnapshot(boot.data, boot.user);
      setAuthUser(boot.user || res.user);
      nativeBridge.triggerHaptic('success');
      return;
    }

    const res = await apiClient.loginWithPasswordV1({
      countryCode,
      phone,
      password,
      platform: nativeBridge.isNative() ? 'android' : 'web',
      deviceName: nativeBridge.platformName(),
    });

    const uiUser: AuthUser = {
      id: res.user.id,
      name: res.user.name,
      phone: res.user.phone,
      role: mapApiRoleToUi(res.user.role),
      outletId: res.user.garageBranchIds[0] || res.user.showroomBranchIds[0],
      supervisorId: res.user.supervisorId,
      avatarInitials: res.user.name.slice(0, 2).toUpperCase() || 'BS',
    };
    await hydrateProductionV1(uiUser);
    setAuthUser(uiUser);
    nativeBridge.triggerHaptic('success');
  };

  const registerWithPassword = async (
    countryCode: string,
    phone: string,
    password: string,
    fullName: string
  ) => {
    if (demoMode) {
      const res = await apiClient.registerWithPasswordSandbox(countryCode, phone, password, fullName);
      setMemoryBearerToken(res.token);
      const boot = await apiClient.bootstrapSandbox();
      applySandboxSnapshot(boot.data, boot.user);
      setAuthUser(boot.user || res.user);
      nativeBridge.triggerHaptic('success');
      return;
    }

    const res = await apiClient.registerWithPasswordV1({
      countryCode,
      phone,
      password,
      fullName,
      platform: nativeBridge.isNative() ? 'android' : 'web',
      deviceName: nativeBridge.platformName(),
    });

    const uiUser: AuthUser = {
      id: res.user.id,
      name: res.user.name,
      phone: res.user.phone,
      role: mapApiRoleToUi(res.user.role),
      outletId: res.user.garageBranchIds[0] || res.user.showroomBranchIds[0],
      supervisorId: res.user.supervisorId,
      avatarInitials: res.user.name.slice(0, 2).toUpperCase() || 'BS',
    };
    await hydrateProductionV1(uiUser);
    setAuthUser(uiUser);
    nativeBridge.triggerHaptic('success');
  };

  const registerPartner: AppStateContextValue['registerPartner'] = async (params) => {
    if (demoMode) {
      const res = await apiClient.registerPartnerSandbox(params);
      setMemoryBearerToken(res.token);
      const demoRes = await apiClient.getDemoAccounts().catch(() => null);
      if (demoRes?.accounts) setDemoAccounts(demoRes.accounts);
      const boot = await apiClient.bootstrapSandbox();
      applySandboxSnapshot(boot.data, boot.user);
      setAuthUser(boot.user || res.user);
      nativeBridge.triggerHaptic('success');
      return;
    }

    const res = await apiClient.registerPartnerV1({
      accountType: params.accountType === 'manager' ? 'MANAGER' : 'GARAGE',
      countryCode: params.countryCode,
      phone: params.phone,
      password: params.password,
      fullName: params.fullName,
      businessName: params.businessName,
      branchName: params.branchName,
      brandName: params.brandName,
      area: params.area,
      address: params.address,
      platform: nativeBridge.isNative() ? 'android' : 'web',
      deviceName: nativeBridge.platformName(),
    });

    const uiUser: AuthUser = {
      id: res.user.id,
      name: res.user.name,
      phone: res.user.phone,
      role: mapApiRoleToUi(res.user.role),
      outletId: res.user.garageBranchIds[0] || res.user.showroomBranchIds[0],
      supervisorId: res.user.supervisorId,
      avatarInitials: res.user.name.slice(0, 2).toUpperCase() || 'BP',
    };
    await hydrateProductionV1(uiUser);
    setAuthUser(uiUser);
    nativeBridge.triggerHaptic('success');
  };

  const provisionSupervisorAccount: AppStateContextValue['provisionSupervisorAccount'] = async (params) => {
    if (demoMode) {
      await apiClient.createSupervisorSandbox(params);
      const demoRes = await apiClient.getDemoAccounts().catch(() => null);
      if (demoRes?.accounts) setDemoAccounts(demoRes.accounts);
      await refreshFromServer();
      nativeBridge.triggerHaptic('success');
      return;
    }
    await apiClient.createShowroomSupervisorV1(params.branchId, {
      name: params.name,
      countryCode: params.countryCode || '+91',
      phone: params.phone,
      password: params.password,
      isExtraSeat: state.supervisors.filter((s) => s.branchId === params.branchId && s.active).length >= 1,
    });
    await refreshFromServer();
    nativeBridge.triggerHaptic('success');
  };

  const provisionAdminStaff: AppStateContextValue['provisionAdminStaff'] = async (params) => {
    if (demoMode) {
      await apiClient.createAdminStaffSandbox(params);
      const demoRes = await apiClient.getDemoAccounts().catch(() => null);
      if (demoRes?.accounts) setDemoAccounts(demoRes.accounts);
      await refreshFromServer();
      nativeBridge.triggerHaptic('success');
      return;
    }
    await apiClient.adminCreateStaffV1({
      fullName: params.fullName,
      countryCode: params.countryCode || '+91',
      phone: params.phone,
      password: params.password,
      role: 'ADMIN',
    });
    await refreshFromServer();
    nativeBridge.triggerHaptic('success');
  };

  const loginWithDemoAccount = async (accountId: string) => {
    if (!demoMode) {
      throw new Error('Demo account switching is disabled when connected to production backend.');
    }
    const res = await apiClient.demoLogin(accountId);
    setMemoryBearerToken(res.token);
    const boot = await apiClient.bootstrapSandbox();
    applySandboxSnapshot(boot.data, boot.user);
    setAuthUser(boot.user || res.user);
    nativeBridge.triggerHaptic('tap');
  };

  const logout = async () => {
    try {
      if (demoMode) await apiClient.logoutSandbox();
      else await apiClient.logoutV1();
    } catch {
      // ignore network error on logout
    }
    socketClient.disconnect();
    setMemoryBearerToken(null);
    setAuthUser(null);
    setState((prev) => ({
      ...EMPTY_PRODUCTION_STATE,
      language: prev.language,
    }));
  };

  const activeRole: UserRole = authUser ? authUser.role : 'welcome';

  const setActiveRole = (role: UserRole) => {
    if (role === 'welcome') {
      void logout();
      return;
    }
    if (!demoMode) return;
    const targetAcc = demoAccounts.find((a) => a.role === role);
    if (targetAcc) {
      void loginWithDemoAccount(targetAcc.id);
    }
  };

  const setLanguage = (language: LanguageCode) => setState((p) => ({ ...p, language }));

  const updateRiderProfile = (patch: Partial<RiderProfile>) => {
    setState((p) => ({ ...p, riderProfile: { ...p.riderProfile, ...patch } }));
    const req = demoMode ? apiClient.updateRiderProfileSandbox(patch) : apiClient.updateRiderMe(patch);
    req.catch((err) => reportError(err, 'Failed to save rider profile'));
  };

  const setRiderArea = (areaName: string) => {
    const found = HYDERABAD_AREAS.find((a) => a.name === areaName);
    if (!found) return;
    const areaPatch = {
      area: found.name,
      address: `Near Main Junction, ${found.name}, Hyderabad`,
      lat: found.lat,
      lng: found.lng,
    };
    setState((p) => ({
      ...p,
      riderProfile: {
        ...p.riderProfile,
        ...areaPatch,
        mapX: found.mapX,
        mapY: found.mapY,
      },
    }));
    const req = demoMode
      ? apiClient.updateRiderProfileSandbox({ area: areaName })
      : apiClient.updateRiderMe(areaPatch);
    req.catch((err) => reportError(err, 'Failed to update locality'));
  };

  const setSelectedVehicleId = (selectedVehicleId: string) => setState((p) => ({ ...p, selectedVehicleId }));
  const setActiveGarageId = (activeGarageId: string) => setState((p) => ({ ...p, activeGarageId }));
  const setActiveShowroomId = (activeShowroomId: string) => setState((p) => ({ ...p, activeShowroomId }));
  const setActiveSupervisorId = (activeSupervisorId: string) => setState((p) => ({ ...p, activeSupervisorId }));

  const addVehicle = (v: Omit<Vehicle, 'id' | 'riderId'>) => {
    if (demoMode) {
      const newVeh: Vehicle = { ...v, id: `veh-${Date.now()}`, riderId: state.riderProfile.id };
      setState((p) => ({ ...p, vehicles: [...p.vehicles, newVeh], selectedVehicleId: newVeh.id }));
      return;
    }
    apiClient
      .addVehicle({
        brandName: v.brand,
        modelName: v.model,
        year: v.year,
        regNumber: v.regNumber,
        category: v.category.toUpperCase(),
        odometerKm: v.odometer,
        reminderDaysInterval: v.reminderDaysInterval,
        reminderKmInterval: v.reminderKmInterval,
        isPrimary: v.isPrimary,
      })
      .then(() => refreshFromServer())
      .catch((err) => reportError(err, 'Failed to add vehicle'));
  };

  const updateVehicle = (id: string, patch: Partial<Vehicle>) => {
    setState((p) => ({
      ...p,
      vehicles: p.vehicles.map((v) => (v.id === id ? { ...v, ...patch } : v)),
    }));
    if (!demoMode) {
      apiClient
        .updateVehicle(id, {
          odometerKm: patch.odometer,
          isPrimary: patch.isPrimary,
        })
        .catch((err) => reportError(err, 'Failed to update vehicle'));
    }
  };

  const deleteVehicle = (id: string) => {
    if (!demoMode) {
      apiClient
        .deleteVehicle(id)
        .then(() => refreshFromServer())
        .catch((err) => reportError(err, 'Failed to remove vehicle'));
      return;
    }
    setState((p) => {
      const remaining = p.vehicles.filter((v) => v.id !== id);
      if (remaining.length === 0) return p;
      return { ...p, vehicles: remaining, selectedVehicleId: remaining[0].id };
    });
  };

  const setPrimaryVehicle = (id: string) => {
    setState((p) => ({
      ...p,
      vehicles: p.vehicles.map((v) => ({ ...v, isPrimary: v.id === id })),
      selectedVehicleId: id,
    }));
    if (!demoMode) {
      apiClient.updateVehicle(id, { isPrimary: true }).catch((err) => reportError(err, 'Failed to update primary vehicle'));
    }
  };

  const activeRiderSOS = state.sosRequests.find(
    (s) =>
      (s.riderId === state.riderProfile.id || s.riderId === authUser?.id) &&
      !['repair_completed', 'unable_to_service', 'failed_no_garage', 'cancelled'].includes(s.status)
  );

  useEffect(() => {
    const hasOffered = state.sosRequests.some((s) => s.status === 'offered');
    if (!hasOffered) return;
    const timer = window.setInterval(() => {
      setState((prev) => ({
        ...prev,
        sosRequests: prev.sosRequests.map((s) =>
          s.status === 'offered' && s.countdownSeconds > 0
            ? { ...s, countdownSeconds: s.countdownSeconds - 1 }
            : s
        ),
      }));
    }, 1000);
    return () => clearInterval(timer);
  }, [state.sosRequests.some((s) => s.status === 'offered')]);

  const createSOSRequest = (issueSummary: string, paymentMethod: 'UPI' | 'Card'): SOSRequest | null => {
    if (activeRiderSOS) return activeRiderSOS;
    const veh = state.vehicles.find((v) => v.id === state.selectedVehicleId) || state.vehicles[0];
    if (!veh) {
      reportError(new Error('Add a vehicle before raising SOS.'), 'Vehicle required');
      return null;
    }
    const rp = state.riderProfile;
    nativeBridge.triggerHaptic('sos');

    if (demoMode) {
      apiClient
        .createSOSSandbox(issueSummary, paymentMethod, veh.id)
        .then(() => refreshFromServer())
        .catch((err) => reportError(err, 'Unable to create SOS'));
      return null;
    }

    const idempotencyKey = `sos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    apiClient
      .createSosV1({
        vehicleId: veh.id,
        lat: rp.lat,
        lng: rp.lng,
        area: rp.area,
        address: rp.address,
        gpsAccuracyMeters: rp.gpsAccuracy,
        issueSummary,
        idempotencyKey,
      })
      .then((res) => {
        const created = res.sos as { id?: string };
        if (created?.id) socketClient.subscribeSos(created.id);
        return refreshFromServer();
      })
      .catch((err) => reportError(err, 'Failed to dispatch SOS request'));
    return null;
  };

  const acceptSOSRequest = (sosId: string, garageId: string, mechanicId?: string) => {
    nativeBridge.triggerHaptic('success');
    const req = demoMode
      ? apiClient.respondSOSSandbox(sosId, { action: 'accept', garageId, mechanicId })
      : apiClient.acceptSosV1(sosId, garageId, mechanicId);
    req.then(() => refreshFromServer()).catch((err) => reportError(err, 'Failed to accept SOS offer'));
  };

  const rejectSOSRequest = (sosId: string, garageId: string, reason?: string) => {
    nativeBridge.triggerHaptic('tap');
    const req = demoMode
      ? apiClient.respondSOSSandbox(sosId, { action: 'reject', garageId, reason })
      : apiClient.rejectSosV1(sosId, garageId, reason);
    req.then(() => refreshFromServer()).catch((err) => reportError(err, 'Failed to decline SOS offer'));
  };

  const updateSOSStatus = (sosId: string, status: SOSStatus, mechanicId?: string) => {
    if (status === 'repair_completed') nativeBridge.triggerHaptic('success');
    const req = demoMode
      ? apiClient.updateSOSStatusSandbox(sosId, { status, mechanicId })
      : apiClient.updateSosJobStatusV1(sosId, mapUiSosStatusToApi(status));
    req.then(() => refreshFromServer()).catch((err) => reportError(err, 'Failed to update SOS status'));
  };

  const cancelSOSRequest = (sosId: string, reason: string) => {
    const req = demoMode
      ? apiClient.updateSOSStatusSandbox(sosId, { action: 'cancel', reason })
      : apiClient.cancelSosV1(sosId, reason);
    req.then(() => refreshFromServer()).catch((err) => reportError(err, 'Failed to cancel SOS'));
  };

  const rateSOSRequest = (sosId: string, rating: number, review: string) => {
    nativeBridge.triggerHaptic('success');
    const req = demoMode
      ? apiClient.updateSOSStatusSandbox(sosId, { action: 'rate', rating, review })
      : apiClient.rateSosV1(sosId, rating, review);
    req.then(() => refreshFromServer()).catch((err) => reportError(err, 'Failed to submit rating'));
  };

  const retrySOSDispatch = (sosId: string) => {
    nativeBridge.triggerHaptic('sos');
    if (demoMode) {
      apiClient
        .updateSOSStatusSandbox(sosId, { action: 'retry' })
        .then(() => refreshFromServer())
        .catch((err) => reportError(err, 'Failed to retry SOS'));
    }
  };

  const toggleGarageSOS = (garageId: string) => {
    nativeBridge.triggerHaptic('tap');
    const req = demoMode ? apiClient.toggleGarageSOSSandbox(garageId) : apiClient.toggleGarageSosV1(garageId);
    req.then(() => refreshFromServer()).catch((err) => reportError(err, 'Failed to toggle SOS availability'));
  };

  const updateOutlet = (id: string, patch: Partial<ServiceOutlet>) =>
    setState((p) => ({
      ...p,
      outlets: p.outlets.map((o) => (o.id === id ? { ...o, ...patch } : o)),
    }));

  const registerGarage: AppStateContextValue['registerGarage'] = (data) => {
    const areaObj = HYDERABAD_AREAS.find((a) => a.name === data.area) || HYDERABAD_AREAS[0];
    const req = demoMode
      ? apiClient.registerGarageSandbox(data)
      : apiClient.registerGarageV1({
          legalName: data.name,
          ownerName: data.ownerName,
          branchName: data.name,
          area: areaObj.name,
          address: data.address,
          phone: data.phone,
          lat: areaObj.lat,
          lng: areaObj.lng,
          supportedBrands: data.supportedBrands,
        });
    req.then(() => refreshFromServer()).catch((err) => reportError(err, 'Garage registration failed'));
    return {
      ...SANDBOX_FALLBACK_STATE.outlets[0],
      id: 'pending-sync',
      name: data.name,
      area: data.area,
      address: data.address,
      phone: data.phone,
      verificationStatus: 'pending',
      isVerified: false,
      sosEnabled: false,
    };
  };

  const verifyOutlet = (id: string, status: 'approved' | 'rejected' | 'suspended') => {
    nativeBridge.triggerHaptic('success');
    if (!demoMode) {
      const target = state.outlets.find((o) => o.id === id);
      const apiStatus = status.toUpperCase() as 'APPROVED' | 'REJECTED' | 'SUSPENDED';
      const req =
        target?.type === 'showroom'
          ? apiClient.adminVerifyShowroom(id, apiStatus)
          : apiClient.adminVerifyGarage(id, apiStatus);
      req.then(() => refreshFromServer()).catch((err) => reportError(err, 'Outlet verification failed'));
    }
  };

  const toggleCallOnlyOutlet = (id: string) =>
    setState((p) => ({
      ...p,
      outlets: p.outlets.map((o) => (o.id === id ? { ...o, isCallOnly: !o.isCallOnly } : o)),
    }));

  const addMechanic = (m: Omit<Mechanic, 'id' | 'activeJobsCount' | 'completedJobsCount'>) =>
    setState((p) => ({
      ...p,
      mechanics: [...p.mechanics, { ...m, id: `mech-${Date.now().toString().slice(-4)}`, activeJobsCount: 0, completedJobsCount: 0 }],
    }));

  const updateMechanic = (id: string, patch: Partial<Mechanic>) =>
    setState((p) => ({
      ...p,
      mechanics: p.mechanics.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));

  const addSupervisor = (s: Omit<Supervisor, 'id' | 'assignedJobsCount' | 'completedJobsCount'>) =>
    setState((p) => ({
      ...p,
      supervisors: [...p.supervisors, { ...s, id: `sup-${Date.now().toString().slice(-4)}`, assignedJobsCount: 0, completedJobsCount: 0 }],
    }));

  const updateSupervisor = (id: string, patch: Partial<Supervisor>) =>
    setState((p) => ({
      ...p,
      supervisors: p.supervisors.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));

  const createBooking: AppStateContextValue['createBooking'] = (b) => {
    const outlet = state.outlets.find((o) => o.id === b.outletId);
    nativeBridge.triggerHaptic('success');

    if (demoMode) {
      apiClient
        .createBookingSandbox(b)
        .then(() => refreshFromServer())
        .catch((err) => reportError(err, 'Booking failed'));
    } else {
      apiClient
        .createBookingV1({
          outletType: outlet?.type === 'showroom' ? 'SHOWROOM' : 'GARAGE',
          outletId: b.outletId,
          vehicleId: state.selectedVehicleId || undefined,
          serviceType: b.serviceType,
          problemDescription: b.problemDescription,
          scheduledDate: b.date,
          timeSlot: b.timeSlot,
          sparesRequested: b.sparesRequested,
          estimatedCostInr: b.estimatedCost,
          isWalkIn: Boolean(b.isWalkIn),
          walkInRiderName: b.riderName,
          walkInVehicleLabel: b.vehicleLabel,
        })
        .then(() => refreshFromServer())
        .catch((err) => reportError(err, 'Unable to create booking'));
    }

    return {
      id: `BK-PENDING`,
      riderId: state.riderProfile.id,
      riderName: b.riderName || state.riderProfile.name,
      riderPhoneMasked: '+91 *****',
      vehicleId: state.selectedVehicleId,
      vehicleLabel: b.vehicleLabel || 'Two-Wheeler',
      vehicleBrand: 'Bike',
      outletId: b.outletId,
      outletName: outlet?.name || 'BIKE SOS Partner',
      outletType: outlet?.type || 'garage',
      serviceType: b.serviceType,
      problemDescription: b.problemDescription,
      date: b.date,
      timeSlot: b.timeSlot,
      sparesRequested: [],
      status: b.isWalkIn ? 'in_progress' : 'pending',
      estimatedCost: b.estimatedCost,
      isWalkIn: b.isWalkIn,
      createdAt: nowDateTimeStr(),
    };
  };

  const updateBookingStatus = (bookingId: string, status: BookingStatus, notes?: string) => {
    const req = demoMode
      ? apiClient.updateBookingSandbox(bookingId, { status, notes })
      : apiClient.updateBookingStatusV1(bookingId, mapUiBookingStatusToApi(status), notes);
    req.then(() => refreshFromServer()).catch((err) => reportError(err, 'Failed to update booking status'));
  };

  const assignSupervisorToBooking = (bookingId: string, supervisorId: string) => {
    const req = demoMode
      ? apiClient.updateBookingSandbox(bookingId, { action: 'assign_supervisor', supervisorId })
      : apiClient.assignBookingSupervisorV1(bookingId, supervisorId);
    req.then(() => refreshFromServer()).catch((err) => reportError(err, 'Failed to assign supervisor'));
  };

  const assignMechanicToBooking = (bookingId: string, mechanicId: string) => {
    if (demoMode) {
      apiClient
        .updateBookingSandbox(bookingId, { action: 'assign_mechanic', mechanicId })
        .then(() => refreshFromServer())
        .catch((err) => reportError(err, 'Failed to assign mechanic'));
    }
  };

  const respondToBookingSpares = (bookingId: string, responses: RequestedSpare[]) => {
    if (demoMode) {
      apiClient
        .updateBookingSandbox(bookingId, { action: 'respond_spares', sparesRequested: responses })
        .then(() => refreshFromServer())
        .catch((err) => reportError(err, 'Failed to update spares'));
    }
  };

  const requestAdditionalWorkApproval = (bookingId: string, description: string, cost: number) => {
    const req = demoMode
      ? apiClient.updateBookingSandbox(bookingId, { action: 'request_approval', description, cost })
      : apiClient.requestAdditionalWorkV1(bookingId, description, cost);
    req.then(() => refreshFromServer()).catch((err) => reportError(err, 'Failed to request customer approval'));
  };

  const respondToAdditionalWork = (bookingId: string, approved: boolean) => {
    const req = demoMode
      ? apiClient.updateBookingSandbox(bookingId, { action: 'respond_approval', approved })
      : apiClient.respondAdditionalWorkV1(bookingId, approved);
    req.then(() => refreshFromServer()).catch((err) => reportError(err, 'Failed to submit approval response'));
  };

  const rateBooking = (bookingId: string, rating: number) => {
    if (demoMode) {
      apiClient
        .updateBookingSandbox(bookingId, { action: 'rate', rating })
        .then(() => refreshFromServer())
        .catch((err) => reportError(err, 'Failed to submit booking rating'));
    }
  };

  const toggleFavoriteListing = (id: string) =>
    setState((p) => ({
      ...p,
      favoriteListingIds: p.favoriteListingIds.includes(id)
        ? p.favoriteListingIds.filter((x) => x !== id)
        : [...p.favoriteListingIds, id],
    }));

  const addMarketplaceVehicle = (v: Omit<MarketplaceVehicle, 'id' | 'status' | 'enquiriesCount'>) => {
    if (demoMode) {
      const newItem: MarketplaceVehicle = {
        ...v,
        id: `MKT-${Math.floor(200 + Math.random() * 799)}`,
        status: 'pending_review',
        enquiriesCount: 0,
      };
      setState((p) => ({ ...p, marketplaceVehicles: [newItem, ...p.marketplaceVehicles] }));
      return;
    }
    apiClient
      .createMarketplaceListing({
        categoryName: v.condition === 'New' ? 'Showroom New' : 'Verified Used',
        condition: v.condition.toUpperCase(),
        brand: v.brand,
        model: v.model,
        year: v.year,
        kilometres: v.kilometres,
        owners: v.owners,
        priceInr: v.price,
        area: v.area,
        regNumberMasked: v.regNumberMasked,
        description: v.description,
      })
      .then(() => refreshFromServer())
      .catch((err) => reportError(err, 'Failed to submit listing'));
  };

  const moderateMarketplaceVehicle = (id: string, status: 'approved' | 'rejected') => {
    if (!demoMode) {
      apiClient
        .adminModerateListingV1(id, status.toUpperCase())
        .then(() => refreshFromServer())
        .catch((err) => reportError(err, 'Failed to moderate listing'));
    }
  };

  const addToSparesCart = (partId: string) =>
    setState((p) => {
      const existing = p.sparesCart.find((c) => c.partId === partId);
      return {
        ...p,
        sparesCart: existing
          ? p.sparesCart.map((c) => (c.partId === partId ? { ...c, qty: c.qty + 1 } : c))
          : [...p.sparesCart, { partId, qty: 1 }],
      };
    });

  const removeFromSparesCart = (partId: string) =>
    setState((p) => ({ ...p, sparesCart: p.sparesCart.filter((c) => c.partId !== partId) }));

  const clearSparesCart = () => setState((p) => ({ ...p, sparesCart: [] }));

  const updateRefundStatus = (refundId: string, status: RefundStatus) => {
    nativeBridge.triggerHaptic('success');
    if (!demoMode) {
      apiClient
        .adminUpdateRefundV1(refundId, status.toUpperCase())
        .then(() => refreshFromServer())
        .catch((err) => reportError(err, 'Failed to update refund status'));
    }
  };

  const createComplaint = (c: Omit<Complaint, 'id' | 'status' | 'createdAt'>) => {
    if (demoMode) {
      setState((p) => ({
        ...p,
        complaints: [{ ...c, id: `CMP-${Date.now()}`, status: 'new', createdAt: nowDateTimeStr() }, ...p.complaints],
      }));
      return;
    }
    apiClient
      .createComplaintV1({
        garageBranchId: c.outletId,
        category: c.type,
        description: c.description,
      })
      .then(() => refreshFromServer())
      .catch((err) => reportError(err, 'Failed to submit complaint'));
  };

  const updateComplaintStatus = (id: string, status: Complaint['status'], resolutionNote?: string) => {
    if (!demoMode) {
      apiClient
        .adminResolveComplaintV1(id, status.toUpperCase(), resolutionNote || 'Reviewed by Super Admin')
        .then(() => refreshFromServer())
        .catch((err) => reportError(err, 'Failed to resolve complaint'));
    }
  };

  const updateOutletSubscription = (
    outletId: string,
    plan: ServiceOutlet['subscriptionPlan'],
    amount: number,
    cadence: 'Monthly' | 'Yearly'
  ) => {
    setState((p) => {
      const outlet = p.outlets.find((o) => o.id === outletId);
      const nextRenewal = cadence === 'Yearly' ? '2027-11-21' : '2026-12-21';
      return {
        ...p,
        outlets: p.outlets.map((o) =>
          o.id === outletId ? { ...o, subscriptionPlan: plan, subscriptionStatus: 'active', renewalDate: nextRenewal } : o
        ),
        invoices: [
          {
            id: `SUB-${Date.now().toString().slice(-4)}`,
            outletId,
            outletName: outlet?.name || outletId,
            outletType: outlet?.type === 'showroom' ? 'Showroom Branch' : 'Garage',
            planName: plan.replace(/_/g, ' ').toUpperCase(),
            amount,
            cadence,
            status: 'paid',
            renewalDate: nextRenewal,
            date: new Date().toISOString().slice(0, 10),
          },
          ...p.invoices,
        ],
      };
    });
  };

  const markNotificationRead = (id: string) => {
    setState((p) => ({
      ...p,
      notifications: p.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
    if (!demoMode) {
      apiClient.markNotificationReadV1(id).catch((err) => reportError(err, 'Failed to mark notification read'));
    }
  };

  const markAllNotificationsRead = () => {
    setState((p) => ({
      ...p,
      notifications: p.notifications.map((n) => ({ ...n, read: true })),
    }));
    if (!demoMode) {
      apiClient.markAllNotificationsReadV1().catch((err) => reportError(err, 'Failed to mark all read'));
    }
  };

  const addNotification = (n: Omit<AppNotification, 'id' | 'read' | 'timestamp'>) =>
    setState((p) => ({
      ...p,
      notifications: [{ ...n, id: `NTF-${Date.now()}`, read: false, timestamp: 'Just now' }, ...p.notifications],
    }));

  const addSupportMessage = (ticketId: string, sender: 'rider' | 'support', text: string) =>
    setState((p) => ({
      ...p,
      supportTickets: p.supportTickets.map((t) =>
        t.id === ticketId
          ? { ...t, messages: [...t.messages, { sender, text, time: nowTimeStr().slice(0, 5) }] }
          : t
      ),
    }));

  const createSupportTicket = (subject: string, message: string) => {
    if (demoMode) {
      setState((p) => ({
        ...p,
        supportTickets: [
          {
            id: `TKT-${Date.now().toString().slice(-4)}`,
            riderName: p.riderProfile.name,
            subject,
            status: 'open',
            messages: [{ sender: 'rider', text: message, time: nowTimeStr().slice(0, 5) }],
          },
          ...p.supportTickets,
        ],
      }));
      return;
    }
    apiClient
      .createSupportTicketV1(subject, message)
      .then(() => refreshFromServer())
      .catch((err) => reportError(err, 'Failed to create support ticket'));
  };

  const resetDemoState = () => {
    if (!demoMode) return;
    apiClient
      .resetDemoSandbox()
      .then(() => refreshFromServer())
      .catch((err) => reportError(err, 'Failed to reset demo workspace'));
  };

  return (
    <AppStateContext.Provider
      value={{
        ...state,
        authUser,
        authLoading,
        demoMode,
        demoAccounts,
        activeRole,
        isOnline,
        syncError,
        pushEnabled,
        setPushEnabled,
        refreshFromServer,
        verifyOtpAndLogin,
        loginWithPassword,
        registerWithPassword,
        registerPartner,
        provisionSupervisorAccount,
        provisionAdminStaff,
        loginWithDemoAccount,
        logout,
        activeRiderSOS,
        setActiveRole,
        setLanguage,
        updateRiderProfile,
        setRiderArea,
        setSelectedVehicleId,
        setActiveGarageId,
        setActiveShowroomId,
        setActiveSupervisorId,
        addVehicle,
        updateVehicle,
        deleteVehicle,
        setPrimaryVehicle,
        createSOSRequest,
        acceptSOSRequest,
        rejectSOSRequest,
        updateSOSStatus,
        cancelSOSRequest,
        rateSOSRequest,
        retrySOSDispatch,
        toggleGarageSOS,
        updateOutlet,
        registerGarage,
        verifyOutlet,
        toggleCallOnlyOutlet,
        addMechanic,
        updateMechanic,
        addSupervisor,
        updateSupervisor,
        createBooking,
        updateBookingStatus,
        assignSupervisorToBooking,
        assignMechanicToBooking,
        respondToBookingSpares,
        requestAdditionalWorkApproval,
        respondToAdditionalWork,
        rateBooking,
        toggleFavoriteListing,
        addMarketplaceVehicle,
        moderateMarketplaceVehicle,
        addToSparesCart,
        removeFromSparesCart,
        clearSparesCart,
        updateRefundStatus,
        createComplaint,
        updateComplaintStatus,
        updateOutletSubscription,
        markNotificationRead,
        markAllNotificationsRead,
        addNotification,
        addSupportMessage,
        createSupportTicket,
        resetDemoState,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
};

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used inside AppStateProvider');
  return ctx;
}
