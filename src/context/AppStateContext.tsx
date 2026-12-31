import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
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
  INITIAL_SUBSCRIPTION_PLANS,
  INITIAL_SUPERVISORS,
  INITIAL_SUPPORT_TICKETS,
  INITIAL_VEHICLES,
} from '../data/seedData';
import {
  apiClient,
  AdminOverviewAnalytics,
  AdminOverviewKpis,
  DemoAccountSummary,
  getMemoryBearerToken,
  mapApiRoleToUi,
  PartnerBranchApiDto,
  setMemoryBearerToken,
  VehicleServiceHistoryApiDto,
} from '../services/apiClient';
import { openRazorpayCheckout } from '../services/razorpayCheckout';
import { nativeBridge } from '../services/nativeBridge';
import { socketClient } from '../services/socketClient';
import {
  AdminTeamMember,
  AnnouncementRecord,
  AppNotification,
  AuditLog,
  AuthUser,
  BookingStatus,
  Complaint,
  LanguageCode,
  MarketplaceEnquiryRecord,
  MarketplaceVehicle,
  Mechanic,
  OutletService,
  OutletWorkingHour,
  RefundRecord,
  RefundStatus,
  RequestedSpare,
  ServiceBooking,
  ServiceHistoryRecord,
  ServiceOutlet,
  SparePartOrderRecord,
  SOSRequest,
  SOSStatus,
  SparePartListing,
  SubscriptionInvoice,
  SubscriptionPlan,
  Supervisor,
  SupportTicket,
  SystemSettingRecord,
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
  defaultAddressId?: string;
  name: string;
  phone: string;
  email: string;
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

type NewMarketplaceListing = Omit<
  MarketplaceVehicle,
  'id' | 'status' | 'enquiriesCount' | 'code' | 'createdAt' | 'moderationNote'
> & { imageFiles?: File[] };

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
  myMarketplaceListings: MarketplaceVehicle[];
  marketplaceEnquiries: MarketplaceEnquiryRecord[];
  favoriteListingIds: string[];
  sparesCatalog: SparePartListing[];
  sparesCart: { partId: string; qty: number }[];
  spareHoldOrders: SparePartOrderRecord[];
  refunds: RefundRecord[];
  complaints: Complaint[];
  invoices: SubscriptionInvoice[];
  subscriptionPlans: SubscriptionPlan[];
  notifications: AppNotification[];
  supportTickets: SupportTicket[];
  adminTeam: AdminTeamMember[];
  auditLogs: AuditLog[];
  systemSettings: SystemSettingRecord[];
  announcements: AnnouncementRecord[];
  adminKpis: AdminOverviewKpis;
  adminAnalytics: AdminOverviewAnalytics;
}

const EMPTY_ADMIN_KPIS: AdminOverviewKpis = {
  ridersCount: 0,
  garagesCount: 0,
  showroomsCount: 0,
  bookingsCount: 0,
  totalSosCount: 0,
  activeSosCount: 0,
  failedSosCount: 0,
  pendingRefundsCount: 0,
  openComplaintsCount: 0,
};

const EMPTY_ADMIN_ANALYTICS: AdminOverviewAnalytics = { sosTrend: [], demandZones: [] };

const EMPTY_PRODUCTION_STATE: PersistedState = {
  language: 'en',
  riderProfile: {
    id: '',
    name: '',
    phone: '',
    email: '',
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
  myMarketplaceListings: [],
  marketplaceEnquiries: [],
  favoriteListingIds: [],
  sparesCatalog: [],
  sparesCart: [],
  spareHoldOrders: [],
  refunds: [],
  complaints: [],
  invoices: [],
  subscriptionPlans: [],
  notifications: [],
  supportTickets: [],
  adminTeam: [],
  auditLogs: [],
  systemSettings: [],
  announcements: [],
  adminKpis: EMPTY_ADMIN_KPIS,
  adminAnalytics: EMPTY_ADMIN_ANALYTICS,
};

const SANDBOX_FALLBACK_STATE: PersistedState = {
  language: 'en',
  riderProfile: {
    id: 'rider-1',
    name: 'Ananya Reddy',
    phone: '+91 91210 88220',
    email: '',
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
  myMarketplaceListings: INITIAL_MARKETPLACE_VEHICLES.filter((listing) =>
    listing.sellerName.includes('Ananya Reddy')
  ),
  marketplaceEnquiries: [],
  favoriteListingIds: ['MKT-102'],
  sparesCatalog: INITIAL_SPARES_CATALOG,
  sparesCart: [],
  spareHoldOrders: [],
  refunds: INITIAL_REFUNDS,
  complaints: INITIAL_COMPLAINTS,
  invoices: INITIAL_INVOICES,
  subscriptionPlans: INITIAL_SUBSCRIPTION_PLANS,
  notifications: INITIAL_NOTIFICATIONS,
  supportTickets: INITIAL_SUPPORT_TICKETS,
  adminTeam: INITIAL_ADMIN_TEAM,
  auditLogs: INITIAL_AUDIT_LOGS,
  systemSettings: [
    { id: 'set-1', key: 'sos.rider_fee_inr', value: '50', description: 'Refundable BIKE SOS platform fee' },
    { id: 'set-2', key: 'sos.garage_base_fee_inr', value: '250', description: 'Base garage fee for first 5 km' },
    { id: 'set-3', key: 'sos.acceptance_window_seconds', value: '30', description: 'Garage acceptance countdown window' },
  ],
  announcements: [],
  adminKpis: EMPTY_ADMIN_KPIS,
  adminAnalytics: EMPTY_ADMIN_ANALYTICS,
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
  refreshFromServer: (location?: { lat: number; lng: number }) => Promise<void>;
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
  createAdminAnnouncement: (body: { title: string; body: string; targetRole: 'RIDER' }) => Promise<number>;
  adminUpdateAnnouncement: (id: string, body: { title?: string; body?: string; active?: boolean }) => Promise<void>;
  adminDeleteAnnouncement: (id: string) => Promise<void>;
  adminUpdateStaff: (userId: string, body: { fullName?: string; email?: string; active?: boolean }) => Promise<void>;
  adminDeleteStaff: (userId: string) => Promise<void>;
  adminCreateGarage: (body: {
    legalName: string;
    ownerName: string;
    branchName: string;
    area: string;
    address: string;
    phone: string;
    sosEnabled?: boolean;
    isCallOnly?: boolean;
    verificationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  }) => Promise<void>;
  adminUpdateGarage: (
    branchId: string,
    body: {
      name?: string;
      ownerName?: string;
      area?: string;
      address?: string;
      phone?: string;
      sosEnabled?: boolean;
      isCallOnly?: boolean;
      temporaryPause?: boolean;
      verificationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
    }
  ) => Promise<void>;
  adminDeleteGarage: (branchId: string) => Promise<void>;
  adminCreateShowroom: (body: {
    brandName: string;
    showroomName: string;
    branchName: string;
    area: string;
    address: string;
    phone: string;
    isCallOnly?: boolean;
    verificationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  }) => Promise<void>;
  adminUpdateShowroom: (
    branchId: string,
    body: {
      name?: string;
      area?: string;
      address?: string;
      phone?: string;
      isCallOnly?: boolean;
      verificationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
    }
  ) => Promise<void>;
  adminDeleteShowroom: (branchId: string) => Promise<void>;
  adminCreatePlan: (body: {
    code: string;
    name: string;
    ownerType: 'GARAGE_BRANCH' | 'SHOWROOM_BRANCH' | 'EXTRA_SUPERVISOR';
    cadence: 'MONTHLY' | 'YEARLY';
    priceInr: number;
    isLaunch?: boolean;
    isActive?: boolean;
    description?: string;
  }) => Promise<void>;
  adminUpdatePlan: (
    planId: string,
    body: { name?: string; priceInr?: number; isActive?: boolean; description?: string }
  ) => Promise<void>;
  adminDeletePlan: (planId: string) => Promise<void>;
  adminUpsertSetting: (body: { key: string; value: string; description?: string }) => Promise<void>;
  adminDeleteSetting: (key: string) => Promise<void>;
  adminDeleteListing: (listingId: string) => Promise<void>;
  adminUpdateSpare: (
    spareId: string,
    body: {
      name?: string;
      brand?: string;
      category?: string;
      priceInr?: number;
      stockQuantity?: number;
      isActive?: boolean;
      area?: string;
    }
  ) => Promise<void>;
  adminDeleteSpare: (spareId: string) => Promise<void>;
  loginWithDemoAccount: (accountId: string) => Promise<void>;
  logout: () => Promise<void>;
  setActiveRole: (role: UserRole) => void;
  setLanguage: (lang: LanguageCode) => void;
  updateRiderProfile: (patch: Partial<RiderProfile>) => void;
  saveRiderAccount: (patch: { name: string; email: string; address: string }) => Promise<void>;
  requestRiderPhoneChangeOtp: (
    countryCode: string,
    phone: string
  ) => Promise<{ sent: boolean; maskedPhone: string; devOtpHint?: string }>;
  confirmRiderPhoneChange: (countryCode: string, phone: string, otp: string) => Promise<void>;
  setRiderArea: (areaName: string) => void;
  updateRiderLocation: (location: { area: string; lat: number; lng: number; accuracy: number }) => Promise<void>;
  setSelectedVehicleId: (id: string) => void;
  setActiveGarageId: (id: string) => void;
  setActiveShowroomId: (id: string) => void;
  setActiveSupervisorId: (id: string) => void;
  addVehicle: (v: Omit<Vehicle, 'id' | 'riderId'>) => void;
  updateVehicle: (id: string, patch: Partial<Vehicle>) => void;
  deleteVehicle: (id: string) => void;
  setPrimaryVehicle: (id: string) => void;
  createSOSRequest: (
    issueSummary: string,
    paymentMethod: 'UPI' | 'Card',
    payment?: { paymentId: string; idempotencyKey: string }
  ) => Promise<{ status: string; sosId?: string }>;
  acceptSOSRequest: (sosId: string, garageId: string, mechanicId?: string) => void;
  rejectSOSRequest: (sosId: string, garageId: string, reason?: string) => void;
  updateSOSStatus: (sosId: string, status: SOSStatus, mechanicId?: string) => void;
  cancelSOSRequest: (sosId: string, reason: string) => Promise<void>;
  rateSOSRequest: (sosId: string, rating: number, review: string) => Promise<void>;
  retrySOSDispatch: (sosId: string) => Promise<{
    status: string;
    garageName?: string;
    attemptNumber?: number;
  }>;
  toggleGarageSOS: (garageId: string) => void;
  updateOutlet: (id: string, patch: Partial<ServiceOutlet>) => void;
  createOutletService: (
    id: string,
    service: Omit<OutletService, 'id' | 'isActive'>
  ) => Promise<void>;
  updateOutletService: (
    id: string,
    serviceId: string,
    patch: Partial<Omit<OutletService, 'id'>>
  ) => Promise<void>;
  saveOutletSchedule: (
    id: string,
    workingHours: OutletWorkingHour[],
    slotIntervalMins: number
  ) => Promise<void>;
  saveOutletCapacity: (id: string, slotsPerWindow: number) => Promise<void>;
  saveOutletTemporaryPause: (id: string, temporaryPause: boolean) => Promise<void>;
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
  toggleCallOnlyOutlet: (id: string) => Promise<void>;
  addMechanic: (m: Omit<Mechanic, 'id' | 'activeJobsCount' | 'completedJobsCount'>) => Promise<void>;
  updateMechanic: (id: string, patch: Partial<Mechanic>) => Promise<void>;
  addSupervisor: (s: Omit<Supervisor, 'id' | 'assignedJobsCount' | 'completedJobsCount'>) => void;
  updateSupervisor: (id: string, patch: Partial<Supervisor>) => Promise<void>;
  createBooking: (b: {
    outletId: string;
    serviceId?: string;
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
  }) => Promise<string>;
  updateBookingStatus: (bookingId: string, status: BookingStatus, notes?: string) => void;
  assignSupervisorToBooking: (bookingId: string, supervisorId: string) => void;
  assignMechanicToBooking: (bookingId: string, mechanicId: string) => void;
  respondToBookingSpares: (
    bookingId: string,
    index: number,
    response: Exclude<RequestedSpare['response'], 'pending'>,
    expectedDate?: string
  ) => void;
  requestAdditionalWorkApproval: (bookingId: string, description: string, cost: number) => void;
  respondToAdditionalWork: (bookingId: string, approved: boolean) => void;
  rateBooking: (bookingId: string, rating: number) => void;
  toggleFavoriteListing: (id: string) => void;
  addMarketplaceVehicle: (v: NewMarketplaceListing) => Promise<void>;
  moderateMarketplaceVehicle: (
    id: string,
    status: 'approved' | 'rejected',
    note?: string
  ) => Promise<void>;
  requestMarketplaceEnquiry: (listingId: string, message: string) => Promise<void>;
  updateMarketplaceEnquiryStatus: (
    enquiryId: string,
    status: 'CONTACTED' | 'CLOSED'
  ) => Promise<void>;
  addToSparesCart: (partId: string) => void;
  removeFromSparesCart: (partId: string) => void;
  clearSparesCart: () => void;
  submitSparesCart: () => Promise<string[]>;
  requestRefund: (sosRequestId: string, requestNote?: string) => Promise<void>;
  reviewRefundRequest: (
    refundId: string,
    status: 'APPROVED' | 'REJECTED',
    note?: string
  ) => Promise<void>;
  createComplaint: (c: Omit<Complaint, 'id' | 'status' | 'createdAt'>) => void;
  updateComplaintStatus: (id: string, status: Complaint['status'], resolutionNote?: string) => void;
  purchaseOutletSubscription: (
    outletId: string,
    plan: SubscriptionPlan,
    referenceId?: string
  ) => Promise<boolean>;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addNotification: (n: Omit<AppNotification, 'id' | 'read' | 'timestamp'>) => void;
  addSupportMessage: (ticketId: string, sender: 'rider' | 'support', text: string) => Promise<void>;
  createSupportTicket: (subject: string, message: string) => Promise<void>;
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

function getHyderabadMapPoint(lat: number, lng: number) {
  return {
    mapX: Math.min(95, Math.max(5, ((lng - 78.25) / 0.35) * 100)),
    mapY: Math.min(95, Math.max(5, ((17.55 - lat) / 0.25) * 100)),
  };
}

function mapApiBookingStatusToUi(status: string): BookingStatus {
  return String(status || 'PENDING').toLowerCase() as BookingStatus;
}

function mapUiBookingStatusToApi(status: BookingStatus): string {
  return String(status).toUpperCase();
}

function mapServiceHistory(
  history: VehicleServiceHistoryApiDto[],
  vehicle: Vehicle | undefined
): ServiceHistoryRecord[] {
  return history.map((record) => {
    const source = record.source.toLowerCase();
    if (source !== 'sos' && source !== 'booking' && source !== 'walk_in') {
      throw new Error(`Unsupported service history source returned by API: ${record.source}`);
    }

    return {
      id: record.id,
      vehicleId: record.vehicleId,
      vehicleLabel: vehicle ? `${vehicle.brand} ${vehicle.model}`.trim() : '',
      date: record.serviceDate.slice(0, 10),
      outletName: record.outletName,
      serviceCategory: record.serviceCategory,
      partsReplaced: record.partsReplaced,
      labourDetails: record.labourDetails,
      cost: record.costInr,
      odometer: record.odometerKm,
      invoiceId: record.invoiceCode,
      technicianNotes: record.technicianNotes || '',
      source,
    };
  });
}

function recordValue(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function mapApiRefundStatus(status: unknown): RefundStatus {
  const statuses: Record<string, RefundStatus> = {
    NONE: 'none',
    INITIATED: 'initiated',
    APPROVED: 'processing',
    PROCESSED: 'refunded',
    REJECTED: 'rejected',
    FAILED: 'failed',
  };
  const mapped = statuses[String(status || '').toUpperCase()];
  if (!mapped) throw new Error(`Unsupported refund status returned by API: ${String(status)}`);
  return mapped;
}

function mapApiComplaint(value: Record<string, unknown>): Complaint {
  const statusMap: Record<string, Complaint['status']> = {
    NEW: 'new',
    OPEN: 'open',
    INVESTIGATING: 'investigating',
    RESOLVED: 'resolved',
    REJECTED: 'rejected',
  };
  const rawStatus = String(value.status || '').toUpperCase();
  const status = statusMap[rawStatus];
  if (!status) throw new Error(`Unsupported complaint status returned by API: ${rawStatus}`);

  const rider = recordValue(value.rider);
  const user = recordValue(rider.user);
  const profile = recordValue(user.profile);
  const garageBranch = recordValue(value.garageBranch);
  const showroomBranch = recordValue(value.showroomBranch);
  const resolutions = Array.isArray(value.resolutions)
    ? (value.resolutions as Array<Record<string, unknown>>)
    : [];
  const latestResolution = resolutions[0] || {};

  return {
    id: String(value.id || ''),
    code: value.code ? String(value.code) : undefined,
    riderId: String(rider.id || value.riderId || ''),
    riderName: String(profile.fullName || ''),
    outletId: String(value.garageBranchId || value.showroomBranchId || ''),
    outletName: String(garageBranch.name || showroomBranch.name || ''),
    type: String(value.category || ''),
    description: String(value.description || ''),
    status,
    resolutionNote: String(latestResolution.adminNote || latestResolution.partnerResponse || ''),
    createdAt: String(value.createdAt || ''),
  };
}

function mapApiRefund(value: Record<string, unknown>): RefundRecord {
  const sosRefund = recordValue(value.sosRefund);
  const sosRequest = recordValue(sosRefund.sosRequest);
  const rider = recordValue(sosRequest.rider);
  const user = recordValue(rider.user);
  const profile = recordValue(user.profile);
  const payment = recordValue(value.payment);
  const requestedBy = recordValue(value.requestedBy);
  const requestedByProfile = recordValue(requestedBy.profile);
  const reviewedBy = recordValue(value.reviewedBy);
  const reviewedByProfile = recordValue(reviewedBy.profile);
  const eligibilityLabels: Record<string, string> = {
    ELIGIBLE_NO_GARAGE_ACCEPTED: 'Eligible - No Garage Accepted',
    ELIGIBLE_UNABLE_TO_SERVICE_ONSITE: 'Eligible - Unable to Service On-Site',
    INELIGIBLE: 'Ineligible',
  };
  const eligibility = String(sosRefund.eligibility || value.eligibility || '');

  return {
    id: String(value.id || ''),
    refundId:
      value.refundId !== undefined
        ? value.refundId
          ? String(value.refundId)
          : null
        : value.id
          ? String(value.id)
          : null,
    code: value.code ? String(value.code) : undefined,
    sosRequestId: String(sosRefund.sosRequestId || value.sosRequestId || sosRequest.id || ''),
    sosCode: String(value.sosCode || sosRequest.code || ''),
    riderId: String(value.riderId || rider.id || ''),
    riderName: String(value.riderName || profile.fullName || ''),
    amount: Number(value.amountInr ?? value.amount ?? 0),
    reason: String(value.reason || ''),
    eligibility: eligibilityLabels[eligibility] || eligibility || String(value.eligibility || 'Not specified'),
    status: mapApiRefundStatus(value.status),
    paymentRef: String(payment.razorpayPaymentId || value.paymentRef || value.code || ''),
    createdAt: String(value.createdAt || ''),
    requestedAt: value.requestedAt ? String(value.requestedAt) : undefined,
    requestNote: value.requestNote ? String(value.requestNote) : undefined,
    reviewedAt: value.reviewedAt ? String(value.reviewedAt) : undefined,
    reviewerName: String(value.reviewerName || reviewedByProfile.fullName || ''),
    reviewNote: value.reviewNote ? String(value.reviewNote) : undefined,
    failureReason: value.failureReason ? String(value.failureReason) : undefined,
  };
}

function mapApiAuditLog(value: Record<string, unknown>): AuditLog {
  return {
    id: String(value.id || ''),
    actor: String(value.actorName || ''),
    role: String(value.actorRole || ''),
    action: String(value.action || ''),
    module: String(value.module || ''),
    entity: String(value.entity || ''),
    previousValue: String(value.previousValue || ''),
    updatedValue: String(value.updatedValue || ''),
    timestamp: String(value.createdAt || ''),
  };
}

function getBranchHours(workingHours: PartnerBranchApiDto['workingHours']): {
  label: string;
  isOpenNow: boolean;
} {
  if (!workingHours?.length) return { label: 'Not configured', isOpenNow: false };

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const weekday = parts.find((part) => part.type === 'weekday')?.value;
  const hour = Number(parts.find((part) => part.type === 'hour')?.value);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value);
  const dayOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekday || '');
  const today = workingHours.find((hours) => hours.dayOfWeek === dayOfWeek);
  if (!today || today.isClosed) return { label: 'Closed today', isOpenNow: false };

  const toMinutes = (time: string) => {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  };
  const now = hour * 60 + minute;
  const open = toMinutes(today.openTime);
  const close = toMinutes(today.closeTime);
  const isOpenNow =
    close >= open ? now >= open && now < close : now >= open || now < close;

  return { label: `${today.openTime} - ${today.closeTime}`, isOpenNow };
}

function mapPartnerBranch(
  branch: PartnerBranchApiDto,
  type: ServiceOutlet['type']
): { outlet: ServiceOutlet; mechanics: Mechanic[]; supervisors: Supervisor[]; invoices: SubscriptionInvoice[] } {
  const supportedBrands =
    type === 'showroom'
      ? branch.showroom?.brand?.name
        ? [branch.showroom.brand.name]
        : []
      : (branch.brands || []).map(({ brand }) => brand.name);
  const subscription = branch.subscriptions?.find(
    (item) => item.ownerType === (type === 'garage' ? 'GARAGE_BRANCH' : 'SHOWROOM_BRANCH')
  );
  const subscriptionPlanLabels: Record<string, string> = {
    GARAGE_LAUNCH_49_MO: 'garage_launch_49',
    GARAGE_STD_499_MO: 'garage_monthly_499',
    GARAGE_PRO_4999_YR: 'garage_yearly_4999',
    SHOWROOM_BRANCH_4999_MO: 'showroom_monthly_4999',
    SHOWROOM_BRANCH_50000_YR: 'showroom_yearly_50000',
  };
  const verificationStatusMap: Record<string, ServiceOutlet['verificationStatus']> = {
    APPROVED: 'approved',
    PENDING: 'pending',
    REJECTED: 'rejected',
    SUSPENDED: 'suspended',
  };
  const verificationStatus = verificationStatusMap[branch.verificationStatus] || 'pending';
  const hours = getBranchHours(branch.workingHours);
  const lat = branch.lat;
  const lng = branch.lng;
  const supervisors = (branch.supervisors || []).map((supervisor) => ({
    id: supervisor.id,
    branchId: supervisor.showroomBranchId,
    name: supervisor.name,
    phone: supervisor.phone,
    active: supervisor.active,
    isExtraSeat: supervisor.isExtraSeat,
    subscriptionStatus: supervisor.subscriptions?.[0]?.status.toLowerCase(),
    subscriptionPlanCode: supervisor.subscriptions?.[0]?.plan.code,
    assignedJobsCount: supervisor.assignedJobs,
    completedJobsCount: supervisor.completedJobs,
  }));
  const mechanics = (branch.mechanics || []).map((mechanic) => ({
    id: mechanic.id,
    outletId: mechanic.garageBranchId || mechanic.showroomBranchId || branch.id,
    name: mechanic.name,
    phone: mechanic.phone,
    skill: mechanic.specialty || mechanic.skills?.map((skill) => skill.skillName).join(', ') || 'General Service',
    status: mechanic.status === 'AVAILABLE' ? 'available' as const : 'busy' as const,
    activeJobsCount: mechanic.activeJobs,
    completedJobsCount: mechanic.completedJobs,
  }));
  const mapInvoices = (
    subscription: NonNullable<PartnerBranchApiDto['subscriptions']>[number],
    supervisorName?: string
  ): SubscriptionInvoice[] =>
    subscription.transactions.map((transaction) => {
      const status = transaction.status.toLowerCase();
      return {
        id: transaction.invoiceCode,
        outletId: branch.id,
        outletName: supervisorName ? `${branch.name} · ${supervisorName}` : branch.name,
        outletType:
          subscription.ownerType === 'GARAGE_BRANCH'
            ? 'Garage'
            : subscription.ownerType === 'EXTRA_SUPERVISOR'
              ? 'Extra Supervisor'
              : 'Showroom Branch',
        planName: subscription.plan.name,
        amount: transaction.amountInr,
        cadence: subscription.plan.cadence === 'YEARLY' ? 'Yearly' : 'Monthly',
        status: status === 'paid' ? 'paid' : status === 'failed' ? 'failed' : 'pending',
        renewalDate: subscription.renewalDate.slice(0, 10),
        date: (transaction.paidAt || transaction.createdAt).slice(0, 10),
      };
    });

  return {
    outlet: {
      id: branch.id,
      name: branch.name,
      type,
      dealerGroup: branch.showroom?.name,
      ownerName: branch.garage?.ownerName,
      brand: supportedBrands[0] || '',
      area: branch.area,
      address: branch.address,
      lat,
      lng,
      ...getHyderabadMapPoint(lat, lng),
      phone: branch.phone,
      operatingHours: hours.label,
      isOpenNow: hours.isOpenNow,
      sosEnabled: Boolean(branch.sosEnabled),
      isVerified: branch.isVerified,
      verificationStatus,
      isCallOnly: branch.isCallOnly,
      rating: branch.ratingAvg,
      reviewCount: branch.reviewCount,
      complaintsCount: branch.garage?.complaintsCount || 0,
      qualityFlagged: Boolean(branch.garage?.qualityFlagged),
      servicesOffered: (branch.services || []).filter((service) => service.isActive).map((service) => service.name),
      serviceCatalog: (branch.services || []).map((service) => ({
          id: service.id,
          name: service.name,
          category: service.category,
          basePriceInr: service.basePriceInr,
          durationMins: service.durationMins,
          isActive: service.isActive,
      })),
      supportedBrands,
      workingHours: branch.workingHours,
      slotIntervalMins:
        type === 'showroom'
          ? branch.capacity?.slotIntervalMins || 90
          : branch.capacities?.[0]?.slotIntervalMins || 90,
      capacityPerSlot:
        type === 'showroom'
          ? branch.capacity?.slotsPerWindow || 3
          : branch.capacities?.[0]?.slotsPerWindow || 2,
      bookedSlots: {},
      subscriptionPlan: subscription
        ? subscriptionPlanLabels[subscription.plan.code] || subscription.plan.code
        : '',
      subscriptionPlanCode: subscription?.plan.code,
      subscriptionStatus: subscription?.status.toLowerCase(),
      renewalDate: subscription?.renewalDate.slice(0, 10),
      extraSupervisorsCount: (branch.supervisors || []).filter((supervisor) => supervisor.isExtraSeat).length,
      sparesInventory: [],
      documents: branch.documents?.map((document) => document.docType),
      temporaryPause: branch.temporaryPause,
      holidayDates: branch.holidays?.map((holiday) => holiday.holidayDate.slice(0, 10)),
    },
    mechanics,
    supervisors,
    invoices: [
      ...(branch.subscriptions || []).flatMap((item) => mapInvoices(item)),
      ...(branch.supervisors || []).flatMap((supervisor) =>
        (supervisor.subscriptions || []).flatMap((item) => mapInvoices(item, supervisor.name))
      ),
    ],
  };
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
  const spareHoldIdempotencyRef = useRef<{ fingerprint: string; key: string } | null>(null);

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
      myMarketplaceListings:
        (payload.myMarketplaceListings as MarketplaceVehicle[]) || prev.myMarketplaceListings,
      marketplaceEnquiries:
        (payload.marketplaceEnquiries as MarketplaceEnquiryRecord[]) || prev.marketplaceEnquiries,
      sparesCatalog: (payload.sparesCatalog as SparePartListing[])?.length
        ? (payload.sparesCatalog as SparePartListing[])
        : prev.sparesCatalog,
      refunds: (payload.refunds as RefundRecord[]) || prev.refunds,
      complaints: (payload.complaints as Complaint[]) || prev.complaints,
      invoices: (payload.invoices as SubscriptionInvoice[]) || prev.invoices,
      subscriptionPlans:
        (payload.subscriptionPlans as SubscriptionPlan[])?.length
          ? (payload.subscriptionPlans as SubscriptionPlan[])
          : prev.subscriptionPlans.length
            ? prev.subscriptionPlans
            : INITIAL_SUBSCRIPTION_PLANS,
      notifications: (payload.notifications as AppNotification[]) || prev.notifications,
      supportTickets: (payload.supportTickets as SupportTicket[]) || prev.supportTickets,
      adminTeam: (payload.adminTeam as AdminTeamMember[]) || prev.adminTeam,
      auditLogs: (payload.auditLogs as AuditLog[]) || prev.auditLogs,
      activeGarageId: user.outletId && user.role === 'garage' ? user.outletId : prev.activeGarageId,
      activeShowroomId: user.outletId && user.role === 'manager' ? user.outletId : prev.activeShowroomId,
      activeSupervisorId: user.supervisorId && user.role === 'supervisor' ? user.supervisorId : prev.activeSupervisorId,
    }));
  }, []);

  const hydrateProductionV1 = useCallback(async (user: AuthUser, location?: { lat: number; lng: number }) => {
    const riderMeRes = user.role === 'rider' ? await apiClient.getRiderMe() : undefined;
    const riderMeProfile = recordValue(riderMeRes?.profile || riderMeRes?.rider);
    const riderAddresses = Array.isArray(riderMeProfile.addresses)
      ? (riderMeProfile.addresses as Array<Record<string, unknown>>)
      : [];
    const riderDefaultAddress =
      riderAddresses.find((address) => Boolean(address.isDefault)) || riderAddresses[0];
    const discoveryParams =
      user.role === 'rider'
        ? {
            lat: location?.lat ?? Number(riderDefaultAddress?.lat ?? 17.4486),
            lng: location?.lng ?? Number(riderDefaultAddress?.lng ?? 78.3908),
            radiusKm: 20,
            type: 'ALL' as const,
            onlineOnly: true,
          }
        : { lat: 17.4486, lng: 78.3908, radiusKm: 50, type: 'ALL' as const };
    const [
      discoveryRes,
      activeSosRes,
      riderSosHistoryRes,
      bookingsRes,
      mktRes,
      sparesRes,
      notifRes,
      complaintsRes,
      ticketsRes,
      subscriptionPlansRes,
    ] =
      await Promise.all([
        apiClient.discoverOutlets(discoveryParams),
        user.role === 'rider' ? Promise.resolve(undefined) : apiClient.getActiveSosV1(),
        user.role === 'rider' ? apiClient.getSosHistoryV1() : Promise.resolve(undefined),
        apiClient.getBookingsV1(),
        apiClient.getMarketplaceListings(),
        apiClient.getSpareParts(),
        apiClient.getNotifications(),
        apiClient.getComplaints(),
        apiClient.getSupportTickets(),
        apiClient.getSubscriptionPlans(),
      ]);

    const [spareOrdersRes, myRefundsRes] =
      user.role === 'rider'
        ? await Promise.all([apiClient.getMySpareHoldRequests(), apiClient.getMyRefundHistoryV1()])
        : [undefined, undefined];
    const [myMarketplaceListingsRes, marketplaceEnquiriesRes] =
      user.role === 'rider'
        ? await Promise.all([
            apiClient.getMyMarketplaceListings(),
            apiClient.getMyMarketplaceEnquiries(),
          ])
        : [undefined, undefined];

    let adminOverview: Awaited<ReturnType<typeof apiClient.adminOverview>> | undefined;
    let mappedAdminTeam: AdminTeamMember[] = [];
    let mappedPartnerBranches: ReturnType<typeof mapPartnerBranch>[] = [];
    if (user.role === 'garage') {
      const partnerBranches = (await apiClient.getGarageMe()).branches;
      mappedPartnerBranches = partnerBranches.map((branch) => mapPartnerBranch(branch, 'garage'));
    } else if (user.role === 'manager' || user.role === 'supervisor') {
      const partnerBranches = (await apiClient.getShowroomMe()).branches;
      mappedPartnerBranches = partnerBranches.map((branch) => mapPartnerBranch(branch, 'showroom'));
    } else if (user.role === 'admin') {
      const [overview, staffResponse] = await Promise.all([
        apiClient.adminOverview(),
        apiClient.adminStaff(),
      ]);
      adminOverview = overview;
      mappedAdminTeam = staffResponse.staff;
      mappedPartnerBranches = [
        ...adminOverview.garages.map((branch) => mapPartnerBranch(branch, 'garage')),
        ...adminOverview.showrooms.map((branch) => mapPartnerBranch(branch, 'showroom')),
      ];
    }

    const partnerOutlets = mappedPartnerBranches.map((branch) => branch.outlet);
    const partnerMechanics = mappedPartnerBranches.flatMap((branch) => branch.mechanics);
    const partnerSupervisors = mappedPartnerBranches.flatMap((branch) => branch.supervisors);
    const partnerInvoices = mappedPartnerBranches.flatMap((branch) => branch.invoices);

    const rawOutlets: Array<Record<string, unknown>> = Array.isArray(discoveryRes.outlets)
      ? (discoveryRes.outlets as Array<Record<string, unknown>>)
      : [
          ...((discoveryRes.garages || []) as Array<Record<string, unknown>>).map((g) => ({ ...g, type: 'garage' })),
          ...((discoveryRes.showrooms || []) as Array<Record<string, unknown>>).map((s) => ({ ...s, type: 'showroom' })),
        ];

    const mappedOutlets: ServiceOutlet[] = rawOutlets.map((o) => {
      const isShowroom = String(o.type || '').toLowerCase() === 'showroom';
      const workingHours = Array.isArray(o.workingHours)
        ? (o.workingHours as Array<Record<string, unknown>>).map((hours) => ({
            dayOfWeek: Number(hours.dayOfWeek),
            openTime: String(hours.openTime || ''),
            closeTime: String(hours.closeTime || ''),
            isClosed: Boolean(hours.isClosed),
          }))
        : [];
      const holidayDates = Array.isArray(o.holidayDates)
        ? o.holidayDates.map((date) => String(date))
        : [];
      const serviceCatalog = Array.isArray(o.services)
        ? (o.services as Array<Record<string, unknown>>).map((service) => ({
            id: String(service.id || ''),
            name: String(service.name || ''),
            category: String(service.category || ''),
            basePriceInr: Number(service.basePriceInr || 0),
            durationMins: Number(service.durationMins || 0),
            isActive: true,
          }))
        : [];
      return {
        id: String(o.id),
        name: String(o.name || (isShowroom ? 'Authorized Showroom' : 'Garage Partner')),
        type: isShowroom ? 'showroom' : 'garage',
        brand: String(o.brand || (isShowroom ? 'Multi-Brand' : 'All Brands')),
        area: String(o.area || 'Hyderabad'),
        address: String(o.address || ''),
        lat: Number(o.lat),
        lng: Number(o.lng),
        ...getHyderabadMapPoint(Number(o.lat), Number(o.lng)),
        phone: String(o.phone || ''),
        operatingHours: String(o.operatingHours || 'Hours not configured'),
        isOpenNow: Boolean(o.isOpenNow),
        workingHours,
        slotIntervalMins: Number(o.slotIntervalMins || 90),
        holidayDates,
        temporaryPause: Boolean(o.temporaryPause),
        sosEnabled: isShowroom ? false : Boolean(o.sosEnabled),
        isVerified: Boolean(o.isVerified ?? true),
        verificationStatus: String(o.verificationStatus || 'approved').toLowerCase() as ServiceOutlet['verificationStatus'],
        isCallOnly: Boolean(o.isCallOnly),
        rating: Number(o.ratingAvg || (isShowroom ? 4.7 : 4.6)),
        reviewCount: Number(o.reviewCount || 0),
        complaintsCount: Number(o.complaintsCount || 0),
        qualityFlagged: Boolean(o.qualityFlagged),
        servicesOffered: serviceCatalog.map((service) => service.name),
        serviceCatalog,
        supportedBrands: Array.isArray(o.supportedBrands) ? (o.supportedBrands as string[]) : [],
        capacityPerSlot: Number(o.capacityPerSlot || (isShowroom ? 3 : 2)),
        bookedSlots: {},
        subscriptionPlan: '',
        subscriptionStatus: undefined,
        renewalDate: '',
        extraSupervisorsCount: 0,
        sparesInventory: [],
      };
    });
    const outletsById = new Map<string, ServiceOutlet>(mappedOutlets.map((outlet) => [outlet.id, outlet]));
    for (const outlet of partnerOutlets) outletsById.set(outlet.id, outlet);

    const sosRecords = adminOverview
      ? adminOverview.sosRequests
      : riderSosHistoryRes
        ? (riderSosHistoryRes.sosRequests as Array<Record<string, unknown>>)
        : (activeSosRes?.sosRequests as Array<Record<string, unknown>> | undefined) || [];
    const mappedSos: SOSRequest[] = sosRecords.map((s) => {
      const rider = recordValue(s.rider);
      const riderUser = recordValue(rider.user);
      const riderProfile = recordValue(riderUser.profile);
      const sosRefund = recordValue(s.sosRefund);
      const sosFeePayment = recordValue(s.sosFeePayment);
      const vehicle = recordValue(s.vehicle);
      const vehicleBrand = recordValue(vehicle.brand);
      const assignment = recordValue(s.assignment);
      const mechanic = recordValue(assignment.garageMechanic);
      const currentGarage = recordValue(s.currentGarage);
      const lat = Number(s.lat);
      const lng = Number(s.lng);
      return {
      id: String(s.id),
      code: s.code ? String(s.code) : undefined,
      riderId: String(s.riderId),
      riderName: String(s.riderName || riderProfile.fullName || user.name),
      vehicleId: String(s.vehicleId),
      vehicleLabel: [vehicleBrand.name, vehicle.modelName, vehicle.regNumber].filter(Boolean).join(' '),
      vehicleBrand: String(vehicleBrand.name || ''),
      area: String(s.area || ''),
      address: String(s.address || ''),
      lat,
      lng,
      ...getHyderabadMapPoint(lat, lng),
      gpsAccuracyMeters: Number(s.gpsAccuracyMeters ?? 0),
      issueSummary: String(s.issueSummary || ''),
      status: mapApiSosStatusToUi(String(s.status)),
      eligibleGarageIds: [],
      currentGarageId: String(s.currentGarageId || assignment.garageBranchId || '') || null,
      hasAssignment: Boolean(assignment.id),
      currentGarageName: currentGarage.name ? String(currentGarage.name) : undefined,
      currentGarageArea: currentGarage.area ? String(currentGarage.area) : undefined,
      currentGaragePhone: currentGarage.phone ? String(currentGarage.phone) : undefined,
      rejectedGarageIds: [],
      attemptNumber: Number(s.attemptNumber ?? 0),
      countdownSeconds: s.offerExpiresAt
        ? Math.max(0, Math.ceil((new Date(String(s.offerExpiresAt)).getTime() - Date.now()) / 1000))
        : 0,
      assignedMechanicId: assignment.garageMechanicId ? String(assignment.garageMechanicId) : undefined,
      assignedMechanicName: mechanic.name ? String(mechanic.name) : undefined,
      garageDistanceKm: Number(s.garageDistanceKm || 0),
      etaMinutes: Number(s.etaMinutes || 0),
      bikeSosFee: Number(s.bikeSosFeeInr ?? 0),
      garageBaseFee: Number(s.garageBaseFeeInr ?? 0),
      extraKmFee: Number(s.extraKmFeeInr ?? 0),
      totalGarageFee: Number(s.totalGarageFeeInr ?? 0),
      paymentMethod: undefined,
      bikeSosFeePaid: Boolean(s.bikeSosFeePaid),
      sosFeePayment: sosFeePayment.status
        ? {
            status: String(sosFeePayment.status),
            amountInr: Number(sosFeePayment.amountInr ?? s.bikeSosFeeInr ?? 0),
            orderId: sosFeePayment.razorpayOrderId ? String(sosFeePayment.razorpayOrderId) : undefined,
            paymentId: sosFeePayment.razorpayPaymentId ? String(sosFeePayment.razorpayPaymentId) : undefined,
            createdAt: sosFeePayment.createdAt ? String(sosFeePayment.createdAt) : undefined,
          }
        : undefined,
      refundStatus: sosRefund.status ? mapApiRefundStatus(sosRefund.status) : 'none',
      refundEligibility: sosRefund.eligibility ? String(sosRefund.eligibility) : undefined,
      createdAt: String(s.createdAt || ''),
      timeline: Array.isArray(s.statusHistory)
        ? (s.statusHistory as Array<Record<string, unknown>>).map((h) => ({
            time: String(h.createdAt || '').slice(11, 19),
            label: String(h.label || h.status),
            detail: String(h.detail || ''),
          }))
        : [],
      };
    });

    const mappedBookings: ServiceBooking[] = (bookingsRes.bookings as Array<Record<string, unknown>>).map((b) => {
      const serviceJob = recordValue(b.serviceJob);
      const assignments = Array.isArray(serviceJob.assignments)
        ? (serviceJob.assignments as Array<Record<string, unknown>>)
        : [];
      const assignment = recordValue(assignments[0]);
      const mechanic = recordValue(assignment.garageMechanic || assignment.showroomMechanic);
      const approvals = Array.isArray(serviceJob.approvals)
        ? (serviceJob.approvals as Array<Record<string, unknown>>)
        : [];
      const latestApproval = approvals[0];
      const approval = recordValue(latestApproval);
      const spares = Array.isArray(b.sparesRequested)
        ? (b.sparesRequested as Array<Record<string, unknown>>).map((spare) => ({
            partName: String(spare.partName || ''),
            response: String(spare.response || 'pending').toLowerCase() as RequestedSpare['response'],
            expectedDate: typeof spare.expectedDate === 'string' ? spare.expectedDate : undefined,
            price: typeof spare.price === 'number' ? spare.price : undefined,
          }))
        : [];

      return {
        id: String(b.id),
        code: b.code ? String(b.code) : undefined,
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
        sparesRequested: spares,
        status: mapApiBookingStatusToUi(String(b.status)),
        supervisorId: b.supervisorId ? String(b.supervisorId) : undefined,
        mechanicId: String(mechanic.id || '') || undefined,
        mechanicName: String(mechanic.name || '') || undefined,
        technicianNotes: String(serviceJob.technicianNotes || '') || undefined,
        additionalWork: latestApproval
          ? {
              description: String(approval.description || ''),
              cost: Number(approval.costInr || 0),
              approved:
                approval.status === 'PENDING'
                  ? null
                  : approval.status === 'APPROVED',
            }
          : undefined,
        estimatedCost: Number(b.estimatedCostInr || 0),
        isWalkIn: Boolean(b.isWalkIn),
        createdAt: String(b.createdAt || ''),
        rating: typeof b.rating === 'number' ? b.rating : undefined,
      };
    });

    let riderProfilePatch: Partial<RiderProfile> | undefined;
    let vehiclesPatch: Vehicle[] | undefined;
    let historyPatch: ServiceHistoryRecord[] | undefined;

    if (user.role === 'rider') {
      const rRes = riderMeRes || (await apiClient.getRiderMe());
      const rp = (rRes.profile || rRes.rider || {}) as Record<string, unknown>;
      const riderUser = recordValue(rp.user);
      const userProfile = recordValue(riderUser.profile);
      const addresses = Array.isArray(rp.addresses) ? (rp.addresses as Array<Record<string, unknown>>) : [];
      const defaultAddress = addresses.find((address) => Boolean(address.isDefault)) || addresses[0];
      riderProfilePatch = {
        id: String(rp.id || user.id),
        defaultAddressId: defaultAddress?.id ? String(defaultAddress.id) : undefined,
        name: String(userProfile.fullName || user.name),
        phone: String(riderUser.phone || user.phone),
        email: String(userProfile.email || ''),
        area: String(defaultAddress?.area || ''),
        address: String(defaultAddress?.fullText || ''),
        lat: Number(defaultAddress?.lat || 0),
        lng: Number(defaultAddress?.lng || 0),
        mapX: 34,
        mapY: 42,
        gpsAccuracy: 0,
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
        const vehicleRecords = rp.vehicles as Array<Record<string, unknown>>;
        const histories = await Promise.all(
          vehicleRecords.map(async (vehicleRecord) => {
            const vehicleId = String(vehicleRecord.id);
            const response = await apiClient.getVehicleServiceHistoryV1(vehicleId);
            return mapServiceHistory(
              response.history,
              vehiclesPatch?.find((vehicle) => vehicle.id === vehicleId)
            );
          })
        );
        historyPatch = histories.flat().sort((a, b) => b.date.localeCompare(a.date));
      } else {
        vehiclesPatch = [];
        historyPatch = [];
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
      outlets: [...outletsById.values()],
      mechanics: partnerMechanics,
      supervisors: partnerSupervisors,
      invoices: partnerInvoices,
      subscriptionPlans: subscriptionPlansRes.plans,
      activeGarageId:
        user.role === 'garage'
          ? partnerOutlets.some((outlet) => outlet.id === prev.activeGarageId)
            ? prev.activeGarageId
            : partnerOutlets.find((outlet) => outlet.id === user.outletId)?.id || partnerOutlets[0]?.id || ''
          : '',
      activeShowroomId:
        user.role === 'manager' || user.role === 'supervisor'
          ? partnerOutlets.some((outlet) => outlet.id === prev.activeShowroomId)
            ? prev.activeShowroomId
            : partnerOutlets.find((outlet) => outlet.id === user.outletId)?.id || partnerOutlets[0]?.id || ''
          : '',
      activeSupervisorId: user.role === 'supervisor' ? user.supervisorId || partnerSupervisors[0]?.id || '' : '',
      sosRequests: mappedSos,
      bookings: mappedBookings,
      marketplaceVehicles: adminOverview?.listings || mktRes.listings,
      myMarketplaceListings: myMarketplaceListingsRes?.listings || [],
      marketplaceEnquiries: marketplaceEnquiriesRes?.enquiries || [],
      sparesCatalog: sparesRes.spares,
      spareHoldOrders: spareOrdersRes?.checkouts.flatMap((checkout) => checkout.orders) || [],
      refunds: adminOverview
        ? adminOverview.refunds.map(mapApiRefund)
        : myRefundsRes
          ? myRefundsRes.refunds.map(mapApiRefund)
          : [],
      adminTeam: mappedAdminTeam,
      auditLogs: adminOverview ? adminOverview.auditLogs.map(mapApiAuditLog) : [],
      systemSettings: adminOverview
        ? (adminOverview.settings as Array<Record<string, unknown>>).map((s) => ({
            id: String(s.id || s.key || ''),
            key: String(s.key || ''),
            value: String(s.value || ''),
            description: s.description ? String(s.description) : undefined,
            updatedAt: s.updatedAt ? String(s.updatedAt) : undefined,
          }))
        : [],
      announcements: adminOverview
        ? (adminOverview.announcements as Array<Record<string, unknown>>).map((a) => ({
            id: String(a.id || ''),
            title: String(a.title || ''),
            body: String(a.body || ''),
            targetRole: a.targetRole ? String(a.targetRole) : null,
            active: Boolean(a.active ?? true),
            createdAt: a.createdAt ? String(a.createdAt) : undefined,
          }))
        : [],
      adminKpis: adminOverview?.kpis || EMPTY_ADMIN_KPIS,
      adminAnalytics: adminOverview?.analytics || EMPTY_ADMIN_ANALYTICS,
      notifications: (notifRes.notifications as Array<Record<string, unknown>>).map((n) => ({
        id: String(n.id),
        targetRole: String(n.targetRole || 'rider').toLowerCase() as AppNotification['targetRole'],
        title: String(n.title || ''),
        message: String(n.message || ''),
        type: String(n.type || 'sos') as AppNotification['type'],
        read: Boolean(n.isRead),
        timestamp: String(n.createdAt || ''),
      })),
      complaints: complaintsRes.complaints.map(mapApiComplaint),
      supportTickets: (ticketsRes.tickets as Array<Record<string, unknown>>).map((ticket) => {
        const status = String(ticket.status || '').toLowerCase();
        return {
          id: String(ticket.id),
          displayId: String(ticket.code || ticket.id),
          riderName: user.name,
          subject: String(ticket.subject || ''),
          status:
            status === 'resolved' || status === 'closed'
              ? 'resolved'
              : status === 'in_progress'
                ? 'in_progress'
                : 'open',
          messages: Array.isArray(ticket.messages)
            ? (ticket.messages as Array<Record<string, unknown>>).map((message) => ({
                sender: String(message.senderRole).toUpperCase() === 'RIDER' ? 'rider' : 'support',
                text: String(message.body || ''),
                time: String(message.createdAt || '').slice(11, 16),
              }))
            : [],
        };
      }),
    }));
  }, []);

  const refreshFromServer = useCallback(async (location?: { lat: number; lng: number }) => {
    try {
      if (demoMode) {
        const res = await apiClient.bootstrapSandbox();
        setAuthUser(res.user);
        applySandboxSnapshot(res.data, res.user);
        setSyncError(null);
      } else if (authUser) {
        await hydrateProductionV1(authUser, location);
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

  const enterProductionSession = (user: AuthUser) => {
    setAuthUser(user);
    setSyncError(null);
    void hydrateProductionV1(user)
      .then(() => setSyncError(null))
      .catch((err) => reportError(err, 'Signed in, but some account data could not be loaded.'));
    nativeBridge.triggerHaptic('success');
  };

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
            void hydrateProductionV1(uiUser)
              .then(() => setSyncError(null))
              .catch((err) => reportError(err, 'Signed in, but some account data could not be loaded.'));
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
  }, [applySandboxSnapshot, hydrateProductionV1, reportError]);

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
    const offAnnouncement = socketClient.on('announcement:created', () => void refreshFromServer());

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
      offAnnouncement();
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
    enterProductionSession(uiUser);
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
    enterProductionSession(uiUser);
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
    enterProductionSession(uiUser);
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
    enterProductionSession(uiUser);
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

  const adminUpdateStaff: AppStateContextValue['adminUpdateStaff'] = async (userId, body) => {
    if (demoMode) {
      setState((p) => ({
        ...p,
        adminTeam: p.adminTeam.map((tm) =>
          tm.id === userId
            ? {
                ...tm,
                name: body.fullName ?? tm.name,
                email: body.email ?? tm.email,
                active: body.active ?? tm.active,
              }
            : tm
        ),
      }));
      return;
    }
    await apiClient.adminUpdateStaffV1(userId, body);
    await refreshFromServer();
  };

  const adminDeleteStaff: AppStateContextValue['adminDeleteStaff'] = async (userId) => {
    if (demoMode) {
      setState((p) => ({ ...p, adminTeam: p.adminTeam.filter((tm) => tm.id !== userId) }));
      return;
    }
    await apiClient.adminDeleteStaffV1(userId);
    await refreshFromServer();
  };

  const adminCreateGarage: AppStateContextValue['adminCreateGarage'] = async (body) => {
    if (demoMode) {
      const areaMeta = HYDERABAD_AREAS.find((a) => a.name === body.area) || HYDERABAD_AREAS[0];
      const newOutlet: ServiceOutlet = {
        id: `gar-${Date.now()}`,
        name: body.branchName,
        type: 'garage',
        ownerName: body.ownerName,
        brand: 'Multi-Brand',
        area: body.area,
        address: body.address,
        lat: areaMeta.lat,
        lng: areaMeta.lng,
        mapX: areaMeta.mapX,
        mapY: areaMeta.mapY,
        phone: body.phone,
        operatingHours: '09:00 - 21:00',
        isOpenNow: true,
        sosEnabled: Boolean(body.sosEnabled && body.verificationStatus === 'APPROVED'),
        isVerified: body.verificationStatus === 'APPROVED',
        verificationStatus: (body.verificationStatus || 'APPROVED').toLowerCase() as ServiceOutlet['verificationStatus'],
        isCallOnly: Boolean(body.isCallOnly),
        rating: 4.5,
        reviewCount: 0,
        complaintsCount: 0,
        qualityFlagged: false,
        servicesOffered: ['General Service', 'Puncture & Tyre'],
        supportedBrands: ['Honda', 'Hero', 'TVS', 'Bajaj'],
        capacityPerSlot: 2,
        bookedSlots: {},
        subscriptionPlan: 'garage_launch_49',
        extraSupervisorsCount: 0,
        sparesInventory: [],
      };
      setState((p) => ({ ...p, outlets: [newOutlet, ...p.outlets] }));
      return;
    }
    await apiClient.adminCreateGarageV1(body);
    await refreshFromServer();
  };

  const adminUpdateGarage: AppStateContextValue['adminUpdateGarage'] = async (branchId, body) => {
    if (demoMode) {
      setState((p) => ({
        ...p,
        outlets: p.outlets.map((o) =>
          o.id === branchId
            ? {
                ...o,
                name: body.name ?? o.name,
                ownerName: body.ownerName ?? o.ownerName,
                area: body.area ?? o.area,
                address: body.address ?? o.address,
                phone: body.phone ?? o.phone,
                sosEnabled: body.sosEnabled ?? o.sosEnabled,
                isCallOnly: body.isCallOnly ?? o.isCallOnly,
                temporaryPause: body.temporaryPause ?? o.temporaryPause,
                verificationStatus: body.verificationStatus
                  ? (body.verificationStatus.toLowerCase() as ServiceOutlet['verificationStatus'])
                  : o.verificationStatus,
                isVerified: body.verificationStatus
                  ? body.verificationStatus === 'APPROVED'
                  : o.isVerified,
              }
            : o
        ),
      }));
      return;
    }
    await apiClient.adminUpdateGarageV1(branchId, body);
    await refreshFromServer();
  };

  const adminDeleteGarage: AppStateContextValue['adminDeleteGarage'] = async (branchId) => {
    if (demoMode) {
      setState((p) => ({ ...p, outlets: p.outlets.filter((o) => o.id !== branchId) }));
      return;
    }
    await apiClient.adminDeleteGarageV1(branchId);
    await refreshFromServer();
  };

  const adminCreateShowroom: AppStateContextValue['adminCreateShowroom'] = async (body) => {
    if (demoMode) {
      const areaMeta = HYDERABAD_AREAS.find((a) => a.name === body.area) || HYDERABAD_AREAS[0];
      const newOutlet: ServiceOutlet = {
        id: `show-${Date.now()}`,
        name: body.branchName,
        type: 'showroom',
        dealerGroup: body.showroomName,
        brand: body.brandName,
        area: body.area,
        address: body.address,
        lat: areaMeta.lat,
        lng: areaMeta.lng,
        mapX: areaMeta.mapX,
        mapY: areaMeta.mapY,
        phone: body.phone,
        operatingHours: '09:00 - 20:00',
        isOpenNow: true,
        sosEnabled: false,
        isVerified: body.verificationStatus === 'APPROVED',
        verificationStatus: (body.verificationStatus || 'APPROVED').toLowerCase() as ServiceOutlet['verificationStatus'],
        isCallOnly: Boolean(body.isCallOnly),
        rating: 4.7,
        reviewCount: 0,
        complaintsCount: 0,
        qualityFlagged: false,
        servicesOffered: ['Periodic Service'],
        supportedBrands: [body.brandName],
        capacityPerSlot: 3,
        bookedSlots: {},
        subscriptionPlan: 'showroom_monthly_4999',
        extraSupervisorsCount: 0,
        sparesInventory: [],
      };
      setState((p) => ({ ...p, outlets: [newOutlet, ...p.outlets] }));
      return;
    }
    await apiClient.adminCreateShowroomV1(body);
    await refreshFromServer();
  };

  const adminUpdateShowroom: AppStateContextValue['adminUpdateShowroom'] = async (branchId, body) => {
    if (demoMode) {
      setState((p) => ({
        ...p,
        outlets: p.outlets.map((o) =>
          o.id === branchId
            ? {
                ...o,
                name: body.name ?? o.name,
                area: body.area ?? o.area,
                address: body.address ?? o.address,
                phone: body.phone ?? o.phone,
                isCallOnly: body.isCallOnly ?? o.isCallOnly,
                verificationStatus: body.verificationStatus
                  ? (body.verificationStatus.toLowerCase() as ServiceOutlet['verificationStatus'])
                  : o.verificationStatus,
                isVerified: body.verificationStatus
                  ? body.verificationStatus === 'APPROVED'
                  : o.isVerified,
              }
            : o
        ),
      }));
      return;
    }
    await apiClient.adminUpdateShowroomV1(branchId, body);
    await refreshFromServer();
  };

  const adminDeleteShowroom: AppStateContextValue['adminDeleteShowroom'] = async (branchId) => {
    if (demoMode) {
      setState((p) => ({ ...p, outlets: p.outlets.filter((o) => o.id !== branchId) }));
      return;
    }
    await apiClient.adminDeleteShowroomV1(branchId);
    await refreshFromServer();
  };

  const adminCreatePlan: AppStateContextValue['adminCreatePlan'] = async (body) => {
    if (demoMode) {
      setState((p) => ({
        ...p,
        subscriptionPlans: [
          ...p.subscriptionPlans,
          {
            id: `plan-${Date.now()}`,
            code: body.code,
            name: body.name,
            ownerType: body.ownerType,
            cadence: body.cadence,
            priceInr: body.priceInr,
            isLaunch: Boolean(body.isLaunch),
            isActive: body.isActive ?? true,
            description: body.description,
          },
        ],
      }));
      return;
    }
    await apiClient.adminCreateSubscriptionPlanV1(body);
    await refreshFromServer();
  };

  const adminUpdatePlan: AppStateContextValue['adminUpdatePlan'] = async (planId, body) => {
    if (demoMode) {
      setState((p) => ({
        ...p,
        subscriptionPlans: p.subscriptionPlans.map((pl) =>
          pl.id === planId ? { ...pl, ...body } : pl
        ),
      }));
      return;
    }
    await apiClient.adminUpdateSubscriptionPlanV1(planId, body);
    await refreshFromServer();
  };

  const adminDeletePlan: AppStateContextValue['adminDeletePlan'] = async (planId) => {
    if (demoMode) {
      setState((p) => ({
        ...p,
        subscriptionPlans: p.subscriptionPlans.filter((pl) => pl.id !== planId),
      }));
      return;
    }
    await apiClient.adminDeleteSubscriptionPlanV1(planId);
    await refreshFromServer();
  };

  const adminUpsertSetting: AppStateContextValue['adminUpsertSetting'] = async (body) => {
    if (demoMode) {
      setState((p) => {
        const exists = p.systemSettings.some((s) => s.key === body.key);
        return {
          ...p,
          systemSettings: exists
            ? p.systemSettings.map((s) => (s.key === body.key ? { ...s, ...body } : s))
            : [...p.systemSettings, { id: `set-${Date.now()}`, ...body }],
        };
      });
      return;
    }
    await apiClient.adminUpsertSettingV1(body);
    await refreshFromServer();
  };

  const adminDeleteSetting: AppStateContextValue['adminDeleteSetting'] = async (key) => {
    if (demoMode) {
      setState((p) => ({ ...p, systemSettings: p.systemSettings.filter((s) => s.key !== key) }));
      return;
    }
    await apiClient.adminDeleteSettingV1(key);
    await refreshFromServer();
  };

  const adminUpdateAnnouncement: AppStateContextValue['adminUpdateAnnouncement'] = async (id, body) => {
    if (demoMode) {
      setState((p) => ({
        ...p,
        announcements: p.announcements.map((a) => (a.id === id ? { ...a, ...body } : a)),
      }));
      return;
    }
    await apiClient.adminUpdateAnnouncementV1(id, body);
    await refreshFromServer();
  };

  const adminDeleteAnnouncement: AppStateContextValue['adminDeleteAnnouncement'] = async (id) => {
    if (demoMode) {
      setState((p) => ({ ...p, announcements: p.announcements.filter((a) => a.id !== id) }));
      return;
    }
    await apiClient.adminDeleteAnnouncementV1(id);
    await refreshFromServer();
  };

  const adminDeleteListing: AppStateContextValue['adminDeleteListing'] = async (listingId) => {
    if (demoMode) {
      setState((p) => ({
        ...p,
        marketplaceVehicles: p.marketplaceVehicles.filter((m) => m.id !== listingId),
      }));
      return;
    }
    await apiClient.adminDeleteListingV1(listingId);
    await refreshFromServer();
  };

  const adminUpdateSpare: AppStateContextValue['adminUpdateSpare'] = async (spareId, body) => {
    if (demoMode) {
      setState((p) => ({
        ...p,
        sparesCatalog: p.sparesCatalog.map((sp) =>
          sp.id === spareId
            ? {
                ...sp,
                name: body.name ?? sp.name,
                brand: body.brand ?? sp.brand,
                category: body.category ?? sp.category,
                price: body.priceInr ?? sp.price,
                stockQuantity: body.stockQuantity ?? sp.stockQuantity,
                isActive: body.isActive ?? sp.isActive,
                area: body.area ?? sp.area,
              }
            : sp
        ),
      }));
      return;
    }
    await apiClient.adminUpdateSpareV1(spareId, body);
    await refreshFromServer();
  };

  const adminDeleteSpare: AppStateContextValue['adminDeleteSpare'] = async (spareId) => {
    if (demoMode) {
      setState((p) => ({ ...p, sparesCatalog: p.sparesCatalog.filter((sp) => sp.id !== spareId) }));
      return;
    }
    await apiClient.adminDeleteSpareV1(spareId);
    await refreshFromServer();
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
    if (demoMode) {
      apiClient.updateRiderProfileSandbox(patch).catch((err) => reportError(err, 'Failed to save rider profile'));
      return;
    }
    const apiPatch: Record<string, unknown> = {};
    if (patch.name !== undefined) apiPatch.fullName = patch.name;
    if (patch.email !== undefined && patch.email.trim()) apiPatch.email = patch.email.trim();
    if (patch.trustedContact !== undefined) apiPatch.trustedContactPhone = patch.trustedContact;
    if (Object.keys(apiPatch).length > 0) {
      apiClient.updateRiderMe(apiPatch).catch((err) => reportError(err, 'Failed to save rider profile'));
    }
  };

  const saveRiderAccount: AppStateContextValue['saveRiderAccount'] = async (patch) => {
    const name = patch.name.trim();
    const email = patch.email.trim();
    const addressText = patch.address.trim();
    if (name.length < 2) throw new Error('Enter your full name.');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
    if (addressText.length < 4) throw new Error('Enter a more complete default address.');

    if (demoMode) {
      await apiClient.updateRiderProfileSandbox({ name, email, address: addressText });
    } else {
      await apiClient.updateRiderMe({ fullName: name, email: email || null });
      const currentAddress = {
        label: 'Current',
        area: state.riderProfile.area,
        fullText: addressText,
        lat: state.riderProfile.lat,
        lng: state.riderProfile.lng,
        isDefault: true,
      };
      const response = state.riderProfile.defaultAddressId
        ? await apiClient.updateRiderAddressV1(state.riderProfile.defaultAddressId, currentAddress)
        : await apiClient.createRiderAddressV1(currentAddress);
      setState((prev) => ({
        ...prev,
        riderProfile: { ...prev.riderProfile, defaultAddressId: response.address.id },
      }));
    }
    setState((prev) => ({
      ...prev,
      riderProfile: { ...prev.riderProfile, name, email, address: addressText },
    }));
    setAuthUser((prev) => (prev ? { ...prev, name } : prev));
  };

  const requestRiderPhoneChangeOtp: AppStateContextValue['requestRiderPhoneChangeOtp'] = async (
    countryCode,
    phone
  ) => {
    const response = await apiClient.requestRiderPhoneChangeOtp({ countryCode, phone });
    return {
      sent: response.sent,
      maskedPhone: response.maskedPhone,
      devOtpHint: response.devOtpHint,
    };
  };

  const confirmRiderPhoneChange: AppStateContextValue['confirmRiderPhoneChange'] = async (
    countryCode,
    phone,
    otp
  ) => {
    const response = await apiClient.confirmRiderPhoneChange({ countryCode, phone, otp });
    setState((prev) => ({ ...prev, riderProfile: { ...prev.riderProfile, phone: response.phone } }));
    setAuthUser((prev) => (prev ? { ...prev, phone: response.phone } : prev));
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
    if (demoMode) {
      apiClient.updateRiderProfileSandbox({ area: areaName })
        .then(() => refreshFromServer({ lat: found.lat, lng: found.lng }))
        .catch((err) => reportError(err, 'Failed to update locality'));
      return;
    }
    const address = {
      label: 'Current',
      area: areaPatch.area,
      fullText: areaPatch.address,
      lat: areaPatch.lat,
      lng: areaPatch.lng,
      isDefault: true,
    };
    const req = state.riderProfile.defaultAddressId
      ? apiClient.updateRiderAddressV1(state.riderProfile.defaultAddressId, address)
      : apiClient.createRiderAddressV1(address);
    req
      .then((response) =>
        setState((p) => ({
          ...p,
          riderProfile: { ...p.riderProfile, defaultAddressId: response.address.id },
        }))
      )
      .then(() => refreshFromServer({ lat: found.lat, lng: found.lng }))
      .catch((err) => reportError(err, 'Failed to update locality'));
  };

  const updateRiderLocation: AppStateContextValue['updateRiderLocation'] = async ({
    area,
    lat,
    lng,
    accuracy,
  }) => {
    const areaData = HYDERABAD_AREAS.find((candidate) => candidate.name === area);
    if (!areaData) throw new Error('Choose a supported Hyderabad locality before saving GPS location.');
    const addressPatch = {
      area,
      address: `Near ${area}, Hyderabad`,
      lat,
      lng,
      mapX: areaData.mapX,
      mapY: areaData.mapY,
      gpsAccuracy: accuracy,
    };
    setState((p) => ({
      ...p,
      riderProfile: { ...p.riderProfile, ...addressPatch },
    }));

    try {
      if (demoMode) {
        await apiClient.updateRiderProfileSandbox(addressPatch);
        await refreshFromServer({ lat, lng });
        return;
      }
      const address = {
        label: 'Current',
        area,
        fullText: addressPatch.address,
        lat,
        lng,
        isDefault: true,
      };
      const response = state.riderProfile.defaultAddressId
        ? await apiClient.updateRiderAddressV1(state.riderProfile.defaultAddressId, address)
        : await apiClient.createRiderAddressV1(address);
      setState((p) => ({
        ...p,
        riderProfile: { ...p.riderProfile, defaultAddressId: response.address.id },
      }));
      await refreshFromServer({ lat, lng });
    } catch (error) {
      reportError(error, 'Failed to save GPS location');
      throw error;
    }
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
          brandName: patch.brand,
          modelName: patch.model,
          category: patch.category?.toUpperCase(),
          regNumber: patch.regNumber,
          year: patch.year,
          odometerKm: patch.odometer,
          isPrimary: patch.isPrimary,
          reminderDaysInterval: patch.reminderDaysInterval,
          reminderKmInterval: patch.reminderKmInterval,
        })
        .then(() => refreshFromServer())
        .catch(async (err) => {
          reportError(err, 'Failed to update vehicle');
          await refreshFromServer();
        });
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
      const removedPrimary = p.vehicles.find((vehicle) => vehicle.id === id)?.isPrimary;
      const nextVehicles = removedPrimary
        ? remaining.map((vehicle, index) => ({ ...vehicle, isPrimary: index === 0 }))
        : remaining;
      return {
        ...p,
        vehicles: nextVehicles,
        selectedVehicleId: p.selectedVehicleId === id ? remaining[0].id : p.selectedVehicleId,
      };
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
      s.status !== 'repair_completed' &&
      !(
        ['failed_no_garage', 'unable_to_service'].includes(s.status) &&
        s.refundStatus === 'refunded'
      ) &&
      !(
        s.status === 'cancelled' &&
        (!s.bikeSosFeePaid ||
          s.hasAssignment ||
          s.refundStatus === 'refunded')
      )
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

  const createSOSRequest = async (
    issueSummary: string,
    paymentMethod: 'UPI' | 'Card',
    payment?: { paymentId: string; idempotencyKey: string }
  ): Promise<{ status: string; sosId?: string }> => {
    if (activeRiderSOS) {
      throw new Error('Resolve your existing SOS request before creating another one.');
    }
    const veh = state.vehicles.find((v) => v.id === state.selectedVehicleId) || state.vehicles[0];
    if (!veh) {
      throw new Error('Add a vehicle before raising SOS.');
    }
    const rp = state.riderProfile;
    nativeBridge.triggerHaptic('sos');

    try {
      if (demoMode) {
        await apiClient.createSOSSandbox(issueSummary, paymentMethod, veh.id);
        await refreshFromServer();
        addNotification({
          targetRole: 'rider',
          title: 'SOS request created',
          message: 'Your roadside assistance request is active.',
          type: 'sos',
        });
        return { status: 'OFFERED' };
      }
      if (!payment?.paymentId || !payment.idempotencyKey) {
        throw new Error('Verified SOS fee payment is required before dispatch.');
      }

      const res = await apiClient.createSosV1({
        vehicleId: veh.id,
        lat: rp.lat,
        lng: rp.lng,
        area: rp.area,
        address: rp.address,
        gpsAccuracyMeters: Number.isInteger(rp.gpsAccuracy) && rp.gpsAccuracy >= 1 && rp.gpsAccuracy <= 2000
          ? rp.gpsAccuracy
          : undefined,
        issueSummary,
        idempotencyKey: payment.idempotencyKey,
        paymentId: payment.paymentId,
      })
      const created = res.sos as { id?: string; status?: string };
      if (created?.id) socketClient.subscribeSos(created.id);
      await refreshFromServer();
      addNotification({
        targetRole: 'rider',
        title: created?.status === 'FAILED_NO_GARAGE' ? 'SOS request saved' : 'SOS request created',
        message:
          created?.status === 'FAILED_NO_GARAGE'
            ? 'No garage is available yet. Your SOS payment remains recorded; retry later or request a refund.'
            : 'Your paid roadside assistance request is being dispatched.',
        type: 'sos',
      });
      return { status: created?.status || 'OFFERED', sosId: created?.id };
    } catch (error) {
      reportError(error, 'Failed to dispatch SOS request');
      throw error;
    }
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

  const cancelSOSRequest = async (sosId: string, reason: string) => {
    const req = demoMode
      ? apiClient.updateSOSStatusSandbox(sosId, { action: 'cancel', reason })
      : apiClient.cancelSosV1(sosId, reason);
    try {
      await req;
      await refreshFromServer();
    } catch (error) {
      reportError(error, 'Failed to cancel SOS');
      throw error;
    }
  };

  const rateSOSRequest = async (sosId: string, rating: number, review: string) => {
    nativeBridge.triggerHaptic('success');
    const req = demoMode
      ? apiClient.updateSOSStatusSandbox(sosId, { action: 'rate', rating, review })
      : apiClient.rateSosV1(sosId, rating, review);
    try {
      await req;
      await refreshFromServer();
    } catch (error) {
      reportError(error, 'Failed to submit rating');
      throw error;
    }
  };

  const retrySOSDispatch = async (sosId: string) => {
    nativeBridge.triggerHaptic('sos');
    try {
      if (demoMode) {
        await apiClient.updateSOSStatusSandbox(sosId, { action: 'retry' });
        await refreshFromServer();
        addNotification({
          targetRole: 'rider',
          title: 'SOS retry started',
          message: 'Your existing SOS request is being dispatched again.',
          type: 'sos',
        });
        return { status: 'OFFERED' };
      }

      const location = state.riderProfile;
      const result = await apiClient.retrySosV1(sosId, {
        lat: location.lat,
        lng: location.lng,
        area: location.area,
        address: location.address,
        gpsAccuracyMeters: location.gpsAccuracy >= 1 ? location.gpsAccuracy : undefined,
      });
      await refreshFromServer();
      addNotification({
        targetRole: 'rider',
        title: result.status === 'OFFERED' ? 'SOS retry sent' : 'No garage available',
        message:
          result.status === 'OFFERED'
            ? `Your existing paid SOS is now offered to ${result.garageName || 'a nearby garage'}.`
            : 'Your SOS fee remains paid. Retry later or request a refund.',
        type: 'sos',
      });
      return result;
    } catch (error) {
      reportError(error, 'Failed to retry SOS');
      throw error;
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

  const createOutletService = async (
    id: string,
    service: Omit<OutletService, 'id' | 'isActive'>
  ) => {
    const outlet = state.outlets.find((item) => item.id === id);
    if (!outlet) throw new Error('Outlet branch is not available in the current session.');

    if (demoMode) {
      const created: OutletService = { ...service, id: `service-${Date.now()}`, isActive: true };
      setState((p) => ({
        ...p,
        outlets: p.outlets.map((item) =>
          item.id === id
            ? {
                ...item,
                serviceCatalog: [...(item.serviceCatalog || []), created],
                servicesOffered: [...item.servicesOffered, created.name],
              }
            : item
        ),
      }));
      return;
    }

    try {
      if (outlet.type === 'garage') {
        await apiClient.createGarageServiceV1(id, service);
      } else {
        await apiClient.createShowroomServiceV1(id, service);
      }
      await refreshFromServer();
    } catch (error) {
      reportError(error, 'Failed to create outlet service');
      throw error;
    }
  };

  const updateOutletService = async (
    id: string,
    serviceId: string,
    patch: Partial<Omit<OutletService, 'id'>>
  ) => {
    const outlet = state.outlets.find((item) => item.id === id);
    if (!outlet) throw new Error('Outlet branch is not available in the current session.');

    if (demoMode) {
      setState((p) => ({
        ...p,
        outlets: p.outlets.map((item) => {
          if (item.id !== id) return item;
          const serviceCatalog = (item.serviceCatalog || []).map((service) =>
            service.id === serviceId ? { ...service, ...patch } : service
          );
          return {
            ...item,
            serviceCatalog,
            servicesOffered: serviceCatalog
              .filter((service) => service.isActive !== false)
              .map((service) => service.name),
          };
        }),
      }));
      return;
    }

    try {
      if (outlet.type === 'garage') {
        await apiClient.updateGarageServiceV1(id, serviceId, patch);
      } else {
        await apiClient.updateShowroomServiceV1(id, serviceId, patch);
      }
      await refreshFromServer();
    } catch (error) {
      reportError(error, 'Failed to update outlet service');
      throw error;
    }
  };

  const saveOutletSchedule = async (
    id: string,
    workingHours: OutletWorkingHour[],
    slotIntervalMins: number
  ) => {
    const outlet = state.outlets.find((item) => item.id === id);
    if (!outlet) throw new Error('Outlet branch is not available in the current session.');

    if (demoMode) {
      updateOutlet(id, { workingHours, slotIntervalMins });
      return;
    }

    try {
      const body = { workingHours, slotIntervalMins };
      if (outlet.type === 'garage') {
        await apiClient.updateGarageScheduleV1(id, body);
      } else {
        await apiClient.updateShowroomScheduleV1(id, body);
      }
      await refreshFromServer();
    } catch (error) {
      reportError(error, 'Failed to save outlet schedule');
      throw error;
    }
  };

  const saveOutletCapacity = async (id: string, slotsPerWindow: number) => {
    const outlet = state.outlets.find((item) => item.id === id);
    if (!outlet) throw new Error('Outlet branch is not available in the current session.');

    if (demoMode) {
      updateOutlet(id, { capacityPerSlot: slotsPerWindow });
      return;
    }

    try {
      if (outlet.type === 'garage') {
        await apiClient.updateGarageCapacityV1(id, slotsPerWindow);
      } else {
        await apiClient.updateShowroomCapacityV1(id, slotsPerWindow);
      }
      await refreshFromServer();
    } catch (error) {
      reportError(error, 'Failed to save outlet booking capacity');
      throw error;
    }
  };

  const saveOutletTemporaryPause = async (id: string, temporaryPause: boolean) => {
    const outlet = state.outlets.find((item) => item.id === id);
    if (!outlet || outlet.type !== 'garage') {
      throw new Error('Garage branch is not available in the current session.');
    }

    if (demoMode) {
      updateOutlet(id, { temporaryPause });
      return;
    }

    try {
      await apiClient.updateGarageTemporaryPauseV1(id, temporaryPause);
      await refreshFromServer();
    } catch (error) {
      reportError(error, 'Failed to update garage availability');
      throw error;
    }
  };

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

  const toggleCallOnlyOutlet: AppStateContextValue['toggleCallOnlyOutlet'] = async (id) => {
    const outlet = state.outlets.find((item) => item.id === id);
    if (!outlet) throw new Error('Outlet branch is not available in the current session.');
    const isCallOnly = !outlet.isCallOnly;

    if (demoMode) {
      updateOutlet(id, { isCallOnly });
      return;
    }

    try {
      if (outlet.type === 'garage') {
        await apiClient.adminSetGarageCallOnlyV1(id, isCallOnly);
      } else {
        await apiClient.adminSetShowroomCallOnlyV1(id, isCallOnly);
      }
      await refreshFromServer();
    } catch (error) {
      reportError(error, 'Failed to update call-only status');
      throw error;
    }
  };

  const addMechanic: AppStateContextValue['addMechanic'] = async (mechanic) => {
    const outlet = state.outlets.find((item) => item.id === mechanic.outletId);
    if (!outlet) throw new Error('Outlet branch is not available in the current session.');

    if (demoMode) {
      setState((p) => ({
        ...p,
        mechanics: [
          ...p.mechanics,
          {
            ...mechanic,
            id: `mech-${Date.now().toString().slice(-4)}`,
            activeJobsCount: 0,
            completedJobsCount: 0,
          },
        ],
      }));
      return;
    }

    try {
      if (outlet.type === 'garage') {
        await apiClient.createGarageMechanicV1({
          garageBranchId: outlet.id,
          name: mechanic.name,
          phone: mechanic.phone,
          skills: [mechanic.skill],
        });
      } else {
        await apiClient.createShowroomMechanicV1(outlet.id, {
          name: mechanic.name,
          phone: mechanic.phone,
          specialty: mechanic.skill,
        });
      }
      await refreshFromServer();
    } catch (error) {
      reportError(error, 'Failed to add mechanic');
      throw error;
    }
  };

  const updateMechanic: AppStateContextValue['updateMechanic'] = async (id, patch) => {
    const mechanic = state.mechanics.find((item) => item.id === id);
    if (!mechanic) throw new Error('Mechanic is not available in the current session.');
    const outlet = state.outlets.find((item) => item.id === mechanic.outletId);
    if (!outlet) throw new Error('Mechanic branch is not available in the current session.');

    if (demoMode) {
      setState((p) => ({
        ...p,
        mechanics: p.mechanics.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      }));
      return;
    }

    const body = {
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
      ...(patch.status !== undefined
        ? { status: patch.status === 'available' ? 'AVAILABLE' as const : 'BUSY' as const }
        : {}),
    };
    if (Object.keys(body).length === 0) return;

    try {
      if (outlet.type === 'garage') {
        await apiClient.updateGarageMechanicV1(outlet.id, id, body);
      } else {
        await apiClient.updateShowroomMechanicV1(outlet.id, id, body);
      }
      await refreshFromServer();
    } catch (error) {
      reportError(error, 'Failed to update mechanic');
      throw error;
    }
  };

  const addSupervisor = (s: Omit<Supervisor, 'id' | 'assignedJobsCount' | 'completedJobsCount'>) =>
    setState((p) => ({
      ...p,
      supervisors: [...p.supervisors, { ...s, id: `sup-${Date.now().toString().slice(-4)}`, assignedJobsCount: 0, completedJobsCount: 0 }],
    }));

  const updateSupervisor: AppStateContextValue['updateSupervisor'] = async (id, patch) => {
    const supervisor = state.supervisors.find((item) => item.id === id);
    if (!supervisor) throw new Error('Supervisor is not available in the current session.');

    if (demoMode) {
      setState((p) => ({
        ...p,
        supervisors: p.supervisors.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      }));
      return;
    }

    if (patch.active === undefined) {
      throw new Error('Only supervisor activation can be updated through this action.');
    }

    try {
      await apiClient.updateShowroomSupervisorV1(supervisor.branchId, id, patch.active);
      await refreshFromServer();
    } catch (error) {
      reportError(error, 'Failed to update supervisor status');
      throw error;
    }
  };

  const createBooking: AppStateContextValue['createBooking'] = async (b) => {
    const outlet = state.outlets.find((o) => o.id === b.outletId);

    if (demoMode) {
      const response = await apiClient.createBookingSandbox(b);
      await refreshFromServer();
      nativeBridge.triggerHaptic('success');
      return response.booking.id;
    }

    if (!outlet) throw new Error('Selected service outlet is no longer available.');
    const response = await apiClient.createBookingV1({
      outletType: outlet.type === 'showroom' ? 'SHOWROOM' : 'GARAGE',
      outletId: b.outletId,
      serviceId: b.serviceId,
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
      mechanicId: b.mechanicId,
    });
    await refreshFromServer();
    nativeBridge.triggerHaptic('success');
    return response.booking.code || response.booking.id;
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
    const req = demoMode
      ? apiClient.updateBookingSandbox(bookingId, { action: 'assign_mechanic', mechanicId })
      : apiClient.assignBookingMechanicV1(bookingId, mechanicId);
    req.then(() => refreshFromServer()).catch((err) => reportError(err, 'Failed to assign mechanic'));
  };

  const respondToBookingSpares: AppStateContextValue['respondToBookingSpares'] = (
    bookingId,
    index,
    response,
    expectedDate
  ) => {
    const req = demoMode
      ? (() => {
          const booking = state.bookings.find((item) => item.id === bookingId);
          if (!booking?.sparesRequested[index]) {
            return Promise.reject(new Error('Spare request no longer exists.'));
          }
          const sparesRequested = booking.sparesRequested.map((spare, spareIndex) =>
            spareIndex === index
              ? {
                  ...spare,
                  response,
                  expectedDate: response === 'ordered' ? expectedDate : undefined,
                }
              : spare
          );
          return apiClient.updateBookingSandbox(bookingId, { action: 'respond_spares', sparesRequested });
        })()
      : apiClient.respondBookingSpareV1(bookingId, index, response, expectedDate);
    req.then(() => refreshFromServer()).catch((err) => reportError(err, 'Failed to update spares'));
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
    const req = demoMode
      ? apiClient.updateBookingSandbox(bookingId, { action: 'rate', rating })
      : apiClient.rateBookingV1(bookingId, rating);
    req.then(() => refreshFromServer()).catch((err) => reportError(err, 'Failed to submit booking rating'));
  };

  const toggleFavoriteListing = (id: string) =>
    setState((p) => ({
      ...p,
      favoriteListingIds: p.favoriteListingIds.includes(id)
        ? p.favoriteListingIds.filter((x) => x !== id)
        : [...p.favoriteListingIds, id],
    }));

  const addMarketplaceVehicle = async (v: NewMarketplaceListing) => {
    const { imageFiles = [], ...listing } = v;
    if (demoMode) {
      const newItem: MarketplaceVehicle = {
        ...listing,
        id: `MKT-${Math.floor(200 + Math.random() * 799)}`,
        status: 'pending_review',
        enquiriesCount: 0,
      };
      setState((p) => ({
        ...p,
        marketplaceVehicles: [newItem, ...p.marketplaceVehicles],
        myMarketplaceListings: [newItem, ...p.myMarketplaceListings],
      }));
      return;
    }

    const uploadedKeys: string[] = [];
    try {
      for (const file of imageFiles) {
        uploadedKeys.push(await apiClient.uploadMarketplaceImage(file));
      }
      const { listing: createdListing } = await apiClient.createMarketplaceListing({
        categoryName: listing.category,
        condition: listing.condition === 'New' ? 'NEW' : 'USED',
        brand: listing.brand,
        model: listing.model,
        year: listing.year,
        kilometres: listing.kilometres,
        owners: listing.owners,
        priceInr: listing.price,
        area: listing.area,
        regNumberMasked: listing.regNumberMasked,
        description: listing.description,
        imageKeys: uploadedKeys,
      });
      setState((prev) => ({
        ...prev,
        myMarketplaceListings: [createdListing, ...prev.myMarketplaceListings],
      }));
      void refreshFromServer();
    } catch (err) {
      const cleanupErrors: string[] = [];
      await Promise.all(
        uploadedKeys.map(async (objectKey) => {
          try {
            await apiClient.deleteMarketplaceUpload(objectKey);
          } catch (cleanupError) {
            cleanupErrors.push(
              cleanupError instanceof Error ? cleanupError.message : 'Unknown image cleanup error'
            );
          }
        })
      );
      if (cleanupErrors.length > 0) {
        const message = err instanceof Error ? err.message : 'Listing submission failed.';
        const combinedError = new Error(`${message} Uploaded image cleanup failed: ${cleanupErrors.join('; ')}`);
        reportError(combinedError, 'Could not submit marketplace listing');
        throw combinedError;
      }
      reportError(err, 'Could not submit marketplace listing');
      throw err;
    }
  };

  const moderateMarketplaceVehicle = async (
    id: string,
    status: 'approved' | 'rejected',
    note?: string
  ) => {
    if (demoMode) {
      setState((prev) => ({
        ...prev,
        marketplaceVehicles: prev.marketplaceVehicles.map((listing) =>
          listing.id === id
            ? { ...listing, status, moderationNote: note }
            : listing
        ),
      }));
      return;
    }
    try {
      await apiClient.adminModerateListingV1(id, status.toUpperCase(), note);
      await refreshFromServer();
    } catch (err) {
      reportError(err, 'Failed to moderate listing');
      throw err;
    }
  };

  const requestMarketplaceEnquiry = async (listingId: string, message: string) => {
    if (demoMode) return;
    try {
      await apiClient.createMarketplaceEnquiry(listingId, message);
      void refreshFromServer();
    } catch (err) {
      reportError(err, 'Could not submit marketplace enquiry');
      throw err;
    }
  };

  const updateMarketplaceEnquiryStatus = async (
    enquiryId: string,
    status: 'CONTACTED' | 'CLOSED'
  ) => {
    if (demoMode) return;
    try {
      await apiClient.updateMarketplaceEnquiry(enquiryId, status);
      setState((prev) => ({
        ...prev,
        marketplaceEnquiries: prev.marketplaceEnquiries.map((enquiry) =>
          enquiry.id === enquiryId ? { ...enquiry, status } : enquiry
        ),
      }));
      void refreshFromServer();
    } catch (err) {
      reportError(err, 'Could not update marketplace enquiry');
      throw err;
    }
  };

  const addToSparesCart = (partId: string) =>
    setState((p) => {
      const part = p.sparesCatalog.find((spare) => spare.id === partId);
      if (!part || (part.stockQuantity !== undefined && (p.sparesCart.find((item) => item.partId === partId)?.qty || 0) >= part.stockQuantity)) {
        return p;
      }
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

  const submitSparesCart = async (): Promise<string[]> => {
    if (state.sparesCart.length === 0) throw new Error('Add at least one in-stock spare before submitting.');
    if (demoMode) {
      const demoCodes = [`DEMO-SP-${Date.now().toString().slice(-6)}`];
      setState((prev) => ({ ...prev, sparesCart: [] }));
      return demoCodes;
    }

    try {
      const fingerprint = `${authUser?.id || 'anonymous'}|${state.sparesCart
        .map(({ partId, qty }) => `${partId}:${qty}`)
        .sort()
        .join('|')}`;
      if (spareHoldIdempotencyRef.current?.fingerprint !== fingerprint) {
        spareHoldIdempotencyRef.current = {
          fingerprint,
          key: `spares-${crypto.randomUUID()}`,
        };
      }
      const response = await apiClient.createSpareHoldRequest({
        idempotencyKey: spareHoldIdempotencyRef.current.key,
        items: state.sparesCart.map(({ partId, qty }) => ({ sparePartId: partId, quantity: qty })),
      });
      spareHoldIdempotencyRef.current = null;
      setState((prev) => ({ ...prev, sparesCart: [] }));
      void refreshFromServer();
      return response.checkout.orders.map((order) => order.code);
    } catch (err) {
      reportError(err, 'Could not reserve the selected spare parts');
      throw err;
    }
  };

  const requestRefund = async (sosRequestId: string, requestNote?: string): Promise<void> => {
    if (demoMode) {
      try {
        await apiClient.requestRefundSandbox(sosRequestId, requestNote);
        await refreshFromServer();
        addNotification({
          targetRole: 'rider',
          title: 'Refund request submitted',
          message: 'Your SOS fee refund request is waiting for review.',
          type: 'refund',
        });
      } catch (err) {
        reportError(err, 'Failed to submit refund request');
        throw err;
      }
      return;
    }

    try {
      nativeBridge.triggerHaptic('success');
      await apiClient.requestRefundV1(sosRequestId, requestNote);
      await refreshFromServer();
      addNotification({
        targetRole: 'rider',
        title: 'Refund request submitted',
        message: 'Your SOS fee refund request is waiting for review.',
        type: 'refund',
      });
    } catch (err) {
      reportError(err, 'Failed to submit refund request');
      throw err;
    }
  };

  const reviewRefundRequest = async (
    refundId: string,
    status: 'APPROVED' | 'REJECTED',
    note?: string
  ): Promise<void> => {
    if (demoMode) {
      try {
        await apiClient.reviewRefundSandbox(refundId, status, note);
        await refreshFromServer();
      } catch (err) {
        reportError(err, 'Failed to review refund request');
        await refreshFromServer();
        throw err;
      }
      return;
    }

    try {
      nativeBridge.triggerHaptic('success');
      await apiClient.adminReviewRefundV1(refundId, status, note);
      await refreshFromServer();
    } catch (err) {
      reportError(err, 'Failed to review refund request');
      await refreshFromServer();
      throw err;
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

  const purchaseOutletSubscription = async (
    outletId: string,
    plan: SubscriptionPlan,
    referenceId = outletId
  ) => {
    if (demoMode) {
      const now = new Date();
      const renewal = new Date(now);
      if (plan.cadence === 'YEARLY') renewal.setFullYear(renewal.getFullYear() + 1);
      else renewal.setMonth(renewal.getMonth() + 1);
      const renewalDate = renewal.toISOString().slice(0, 10);
      const legacyPlanLabels: Record<string, string> = {
        GARAGE_LAUNCH_49_MO: 'garage_launch_49',
        GARAGE_STD_499_MO: 'garage_monthly_499',
        GARAGE_PRO_4999_YR: 'garage_yearly_4999',
        SHOWROOM_BRANCH_4999_MO: 'showroom_monthly_4999',
        SHOWROOM_BRANCH_50000_YR: 'showroom_yearly_50000',
      };
      setState((prev) => {
        const outlet = prev.outlets.find((item) => item.id === outletId);
        const supervisor = plan.ownerType === 'EXTRA_SUPERVISOR'
          ? prev.supervisors.find((item) => item.id === referenceId)
          : undefined;
        const invoiceOutletName = supervisor ? `${outlet?.name || outletId} · ${supervisor.name}` : outlet?.name || outletId;
        return {
          ...prev,
          outlets:
            plan.ownerType === 'EXTRA_SUPERVISOR'
              ? prev.outlets
              : prev.outlets.map((item) =>
                  item.id === outletId
                    ? {
                        ...item,
                        subscriptionPlan: legacyPlanLabels[plan.code] || plan.code,
                        subscriptionPlanCode: plan.code,
                        subscriptionStatus: 'active',
                        renewalDate,
                      }
                    : item
                ),
          supervisors:
            plan.ownerType === 'EXTRA_SUPERVISOR'
              ? prev.supervisors.map((item) =>
                  item.id === referenceId
                    ? { ...item, subscriptionStatus: 'active', subscriptionPlanCode: plan.code }
                    : item
                )
              : prev.supervisors,
          invoices: [
            {
              id: `SUB-${Date.now()}`,
              outletId,
              outletName: invoiceOutletName,
              outletType:
                plan.ownerType === 'GARAGE_BRANCH'
                  ? 'Garage'
                  : plan.ownerType === 'EXTRA_SUPERVISOR'
                    ? 'Extra Supervisor'
                    : 'Showroom Branch',
              planName: plan.name,
              amount: plan.priceInr,
              cadence: plan.cadence === 'YEARLY' ? 'Yearly' : 'Monthly',
              status: 'paid',
              renewalDate,
              date: now.toISOString().slice(0, 10),
            },
            ...prev.invoices,
          ],
        };
      });
      return true;
    }

    try {
      const { payment, razorpayOrder } = await apiClient.createPaymentOrder({
        purpose: 'SUBSCRIPTION',
        referenceId,
        planCode: plan.code,
        idempotencyKey: `subscription-${crypto.randomUUID()}`,
      });
      if (payment.status !== 'CAPTURED') {
        if (!razorpayOrder) throw new Error('Razorpay checkout details are unavailable for this subscription.');

        const checkoutResponse = await openRazorpayCheckout({
          key: razorpayOrder.keyId,
          amount: razorpayOrder.amountPaise,
          currency: razorpayOrder.currency,
          orderId: razorpayOrder.orderId,
          name: 'BIKE SOS',
          description: plan.name,
          customerName: authUser?.name || 'Partner',
          phone: authUser?.phone || '',
          referenceId,
        });
        await apiClient.verifyPayment({
          paymentId: payment.id,
          razorpayOrderId: checkoutResponse.razorpay_order_id,
          razorpayPaymentId: checkoutResponse.razorpay_payment_id,
          razorpaySignature: checkoutResponse.razorpay_signature,
        });
      }
      await refreshFromServer();
      return true;
    } catch (err) {
      reportError(err, 'Subscription payment could not be completed');
      return false;
    }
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

  const createAdminAnnouncement = async (body: { title: string; body: string; targetRole: 'RIDER' }) => {
    if (demoMode) throw new Error('Announcements are unavailable in demo mode.');
    const result = await apiClient.adminCreateAnnouncement(body);
    return result.recipientCount;
  };

  const addSupportMessage = async (ticketId: string, sender: 'rider' | 'support', text: string) => {
    if (demoMode) {
      setState((p) => ({
        ...p,
        supportTickets: p.supportTickets.map((ticket) =>
          ticket.id === ticketId
            ? { ...ticket, messages: [...ticket.messages, { sender, text, time: nowTimeStr().slice(0, 5) }] }
            : ticket
        ),
      }));
      return;
    }
    if (sender !== 'rider') throw new Error('Only rider replies can be sent from this account.');
    await apiClient.addSupportTicketMessageV1(ticketId, text);
    await refreshFromServer();
  };

  const createSupportTicket = async (subject: string, message: string) => {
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
    await apiClient.createSupportTicketV1(subject, message);
    await refreshFromServer();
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
        createAdminAnnouncement,
        adminUpdateAnnouncement,
        adminDeleteAnnouncement,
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
        adminDeleteListing,
        adminUpdateSpare,
        adminDeleteSpare,
        loginWithDemoAccount,
        logout,
        activeRiderSOS,
        setActiveRole,
        setLanguage,
        updateRiderProfile,
        saveRiderAccount,
        requestRiderPhoneChangeOtp,
        confirmRiderPhoneChange,
        setRiderArea,
        updateRiderLocation,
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
        createOutletService,
        updateOutletService,
        saveOutletSchedule,
        saveOutletCapacity,
        saveOutletTemporaryPause,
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
        requestMarketplaceEnquiry,
        updateMarketplaceEnquiryStatus,
        addToSparesCart,
        removeFromSparesCart,
        clearSparesCart,
        submitSparesCart,
        requestRefund,
        reviewRefundRequest,
        createComplaint,
        updateComplaintStatus,
        purchaseOutletSubscription,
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
