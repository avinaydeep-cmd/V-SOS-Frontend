import {
  AuthRole,
  AuthUser,
  AdminTeamMember,
  MarketplaceEnquiryRecord,
  MarketplaceVehicle,
  OutletService,
  OutletWorkingHour,
  SparePartCheckoutRecord,
  SparePartListing,
  SparePartOrderRecord,
  SubscriptionPlan,
} from '../types/bikesos';
import { nativeBridge } from './nativeBridge';

let memoryAccessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function setMemoryBearerToken(token: string | null): void {
  memoryAccessToken = token;
}

export function getMemoryBearerToken(): string | null {
  return memoryAccessToken;
}

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL;
  if (configured && typeof configured === 'string') {
    return configured.replace(/\/$/, '');
  }
  return '';
}

export interface DemoAccountSummary {
  id: string;
  name: string;
  phone: string;
  role: AuthUser['role'];
  roleLabel: string;
  avatarInitials: string;
}

export interface ServerHealthStatus {
  ok: boolean;
  service: string;
  postgresConfigured: boolean;
  redisConfigured: boolean;
  demoMode: boolean;
}

export interface BikeDoctorApiResult {
  possibleCauses: string[];
  severity: 'LOW' | 'MODERATE' | 'HIGH_SOS_ADVISED';
  safetyAdvice: string;
  recommendedServiceCategory: string;
  followUpQuestion: string;
  disclaimer: string;
  provider: 'gemini' | 'openai';
}

export interface AdminAssistantApiResult {
  summary: string;
  recommendations: string[];
  provider: 'openai' | 'gemini';
  readOnlyNote: string;
}

interface PartnerSubscriptionApiDto {
  id: string;
  status: string;
  renewalDate: string;
  ownerType: string;
  garageBranchId?: string | null;
  showroomBranchId?: string | null;
  extraSupervisorId?: string | null;
  plan: { code: string; name: string; cadence: string };
  transactions: Array<{
    id: string;
    invoiceCode: string;
    amountInr: number;
    status: string;
    paidAt: string | null;
    createdAt: string;
  }>;
}

export interface PartnerBranchApiDto {
  id: string;
  name: string;
  area: string;
  address: string;
  phone: string;
  lat: number;
  lng: number;
  sosEnabled?: boolean;
  isVerified: boolean;
  verificationStatus: string;
  temporaryPause?: boolean;
  isCallOnly: boolean;
  ratingAvg: number;
  reviewCount: number;
  mechanics?: Array<{
    id: string;
    garageBranchId?: string;
    showroomBranchId?: string;
    name: string;
    phone: string;
    status: string;
    activeJobs: number;
    completedJobs: number;
    specialty?: string;
    skills?: Array<{ skillName: string }>;
  }>;
  supervisors?: Array<{
    id: string;
    showroomBranchId: string;
    name: string;
    phone: string;
    active: boolean;
    isExtraSeat: boolean;
    assignedJobs: number;
    completedJobs: number;
    subscriptions?: PartnerSubscriptionApiDto[];
  }>;
  services?: Array<{
    id: string;
    name: string;
    category: string;
    basePriceInr: number;
    durationMins: number;
    isActive: boolean;
  }>;
  capacityPerSlot?: number;
  brands?: Array<{ brand: { name: string } }>;
  showroom?: { name: string; brand?: { name: string } };
  garage?: {
    legalName: string;
    ownerName: string;
    complaintsCount?: number;
    qualityFlagged?: boolean;
  };
  workingHours?: Array<{ dayOfWeek: number; openTime: string; closeTime: string; isClosed: boolean }>;
  holidays?: Array<{ holidayDate: string }>;
  capacities?: Array<{ slotsPerWindow: number; slotIntervalMins: number }>;
  capacity?: { slotsPerWindow: number; slotIntervalMins: number; bayCount: number } | null;
  documents?: Array<{ docType: string }>;
  subscriptions?: PartnerSubscriptionApiDto[];
}

export interface VehicleServiceHistoryApiDto {
  id: string;
  vehicleId: string;
  outletName: string;
  serviceCategory: string;
  partsReplaced: string[];
  labourDetails: string;
  costInr: number;
  odometerKm: number;
  invoiceCode: string;
  technicianNotes?: string | null;
  source: string;
  serviceDate: string;
}

interface MarketplaceListingApiDto {
  id: string;
  code: string;
  condition: 'NEW' | 'USED';
  category: { name: string };
  brand: string;
  model: string;
  year: number;
  kilometres: number;
  owners: number;
  priceInr: number;
  area: string;
  seller: { name: string; sellerType: string; verified: boolean };
  regNumberMasked: string;
  description: string;
  images?: Array<{ url?: string }>;
  status: 'APPROVED' | 'PENDING_REVIEW' | 'REJECTED' | 'INACTIVE';
  enquiriesCount: number;
  createdAt?: string;
  moderation?: { status: string; note: string | null; moderatedAt: string } | null;
}

export interface AdminOverviewKpis {
  ridersCount: number;
  garagesCount: number;
  showroomsCount: number;
  bookingsCount: number;
  totalSosCount: number;
  activeSosCount: number;
  failedSosCount: number;
  pendingRefundsCount: number;
  openComplaintsCount: number;
}

export interface AdminOverviewAnalytics {
  sosTrend: Array<{ day: string; requests: number; accepted: number }>;
  demandZones: Array<{ area: string; requests: number }>;
}

export interface AdminRiderDirectoryEntry {
  id: string;
  name: string;
  phone: string;
  isActive?: boolean;
  area: string | null;
  createdAt: string;
  vehicleCount: number;
  vehicles: Array<{ id: string; brand: string; model: string; regNumber: string }>;
}

export interface AdminRiderDirectoryPage {
  riders: AdminRiderDirectoryEntry[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface AdminOverviewResponseDto {
  kpis: AdminOverviewKpis;
  analytics: AdminOverviewAnalytics;
  garages: PartnerBranchApiDto[];
  showrooms: PartnerBranchApiDto[];
  sosRequests: Array<Record<string, unknown>>;
  refunds: Array<Record<string, unknown>>;
  complaints: Array<Record<string, unknown>>;
  plans: Array<Record<string, unknown>>;
  settings: Array<Record<string, unknown>>;
  auditLogs: Array<Record<string, unknown>>;
  announcements: Array<Record<string, unknown>>;
  listings: MarketplaceListingApiDto[];
}

interface SparePartApiDto {
  id: string;
  branchId?: string | null;
  branchType?: 'GARAGE' | 'SHOWROOM' | null;
  name: string;
  brand: string;
  category: string;
  compatibleModels: string[];
  priceInr: number;
  stockStatus: string;
  stockQuantity: number;
  isActive: boolean;
  area: string;
  imageUrl?: string;
  seller: { name: string; phone?: string; sellerType?: string };
}

function mapMarketplaceListing(dto: MarketplaceListingApiDto): MarketplaceVehicle {
  const category = dto.category.name;
  if (category !== 'Motorcycle' && category !== 'Scooter' && category !== 'Electric') {
    throw new Error(`Unsupported marketplace category returned by API: ${category}`);
  }

  const statusMap: Record<MarketplaceListingApiDto['status'], MarketplaceVehicle['status']> = {
    APPROVED: 'approved',
    PENDING_REVIEW: 'pending_review',
    REJECTED: 'rejected',
    INACTIVE: 'inactive',
  };

  return {
    id: dto.id,
    code: dto.code,
    condition: dto.condition === 'NEW' ? 'New' : 'Used',
    category,
    brand: dto.brand,
    model: dto.model,
    year: dto.year,
    kilometres: dto.kilometres,
    owners: dto.owners,
    price: dto.priceInr,
    area: dto.area,
    sellerName: dto.seller.name,
    sellerType: dto.seller.sellerType,
    verified: dto.seller.verified,
    regNumberMasked: dto.regNumberMasked,
    description: dto.description,
    imageUrl: dto.images?.find((image) => image.url)?.url,
    status: statusMap[dto.status],
    enquiriesCount: dto.enquiriesCount,
    moderationNote: dto.moderation?.note,
    createdAt: dto.createdAt,
  };
}

function mapSparePart(dto: SparePartApiDto): SparePartListing {
  return {
    id: dto.id,
    outletId: dto.branchId || undefined,
    outletType: dto.branchType === 'SHOWROOM' ? 'showroom' : dto.branchType === 'GARAGE' ? 'garage' : undefined,
    name: dto.name,
    brand: dto.brand,
    category: dto.category,
    compatibleModels: dto.compatibleModels,
    price: dto.priceInr,
    stockStatus: dto.stockStatus,
    stockQuantity: dto.stockQuantity,
    isActive: dto.isActive,
    shopName: dto.seller.name,
    area: dto.area,
    imageUrl: dto.imageUrl,
  };
}

export function mapApiRoleToUi(role: string): AuthRole {
  switch (String(role).toUpperCase()) {
    case 'GARAGE':
      return 'garage';
    case 'MANAGER':
      return 'manager';
    case 'SUPERVISOR':
      return 'supervisor';
    case 'ADMIN':
      return 'admin';
    default:
      return 'rider';
  }
}

async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const isNative = nativeBridge.isNative();
      const refreshToken = await nativeBridge.getRefreshToken();
      if (isNative && !refreshToken) return null;
      const res = await fetch(`${getApiBaseUrl()}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'BikeSOS' },
        credentials: 'include',
        body: JSON.stringify({
          platform: isNative ? 'android' : 'web',
          ...(refreshToken ? { refreshToken } : {}),
        }),
      });
      if (!res.ok) {
        memoryAccessToken = null;
        await nativeBridge.clearRefreshToken();
        return null;
      }
      const json = (await res.json()) as {
        success: boolean;
        data?: { accessToken: string; refreshToken?: string };
      };
      if (json.success && json.data) {
        memoryAccessToken = json.data.accessToken;
        await nativeBridge.setRefreshToken(json.data.refreshToken ?? null);
        return json.data.accessToken;
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

async function rawRequest<T>(path: string, options: RequestInit = {}, allowRetry = true): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'BikeSOS',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (memoryAccessToken) {
    headers.Authorization = `Bearer ${memoryAccessToken}`;
  }

  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  if (res.status === 401 && allowRetry && path.startsWith('/api/v1/') && !path.startsWith('/api/v1/auth/')) {
    const refreshed = await refreshAccessTokenSingleFlight();
    if (refreshed) {
      return rawRequest<T>(path, options, false);
    }
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (typeof errBody?.error === 'string') message = errBody.error;
      else if (typeof errBody?.error?.message === 'string') message = errBody.error.message;
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

async function v1<T>(path: string, options: RequestInit = {}): Promise<T> {
  const json = await rawRequest<{ success: boolean; data: T }>(`/api/v1${path}`, options);
  return json.data;
}

export const apiClient = {
  checkServerHealth() {
    return rawRequest<ServerHealthStatus>('/api/health');
  },

  // --- PRODUCTION /api/v1/auth ---
  requestOtpV1(countryCode: string, phone: string) {
    return v1<{
      sent: boolean;
      maskedPhone: string;
      recognizedRole: string;
      devOtpHint?: string;
    }>('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ countryCode, phone }),
    });
  },

  requestPasswordResetOtpV1(countryCode: string, phone: string) {
    return v1<{
      accepted: boolean;
      expiresInSeconds: number;
      resendCooldownSeconds: number;
      devOtpHint?: string;
    }>('/auth/password/forgot/request', {
      method: 'POST',
      body: JSON.stringify({ countryCode, phone }),
    });
  },

  resetPasswordWithOtpV1(params: {
    countryCode: string;
    phone: string;
    otp: string;
    newPassword: string;
  }) {
    return v1<{ updated: boolean }>('/auth/password/forgot/reset', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  async verifyOtpV1(params: {
    countryCode: string;
    phone: string;
    otp: string;
    fullName?: string;
    platform?: 'web' | 'android';
    deviceName?: string;
  }) {
    const data = await v1<{
      accessToken: string;
      refreshToken?: string;
      user: {
        id: string;
        phone: string;
        name: string;
        role: string;
        garageBranchIds: string[];
        showroomBranchIds: string[];
        supervisorId?: string;
        riderProfileId?: string;
      };
    }>('/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    memoryAccessToken = data.accessToken;
    await nativeBridge.setRefreshToken(data.refreshToken ?? null);
    return data;
  },

  async loginWithPasswordV1(params: {
    countryCode: string;
    phone: string;
    password: string;
    platform?: 'web' | 'android';
    deviceName?: string;
  }) {
    const data = await v1<{
      accessToken: string;
      refreshToken?: string;
      user: {
        id: string;
        phone: string;
        name: string;
        role: string;
        garageBranchIds: string[];
        showroomBranchIds: string[];
        supervisorId?: string;
        riderProfileId?: string;
      };
    }>('/auth/password/login', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    memoryAccessToken = data.accessToken;
    await nativeBridge.setRefreshToken(data.refreshToken ?? null);
    return data;
  },

  async registerWithPasswordV1(params: {
    countryCode: string;
    phone: string;
    password: string;
    fullName: string;
    platform?: 'web' | 'android';
    deviceName?: string;
  }) {
    const data = await v1<{
      accessToken: string;
      refreshToken?: string;
      user: {
        id: string;
        phone: string;
        name: string;
        role: string;
        garageBranchIds: string[];
        showroomBranchIds: string[];
        supervisorId?: string;
        riderProfileId?: string;
      };
    }>('/auth/password/register', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    memoryAccessToken = data.accessToken;
    await nativeBridge.setRefreshToken(data.refreshToken ?? null);
    return data;
  },

  async registerPartnerV1(params: {
    accountType: 'GARAGE' | 'MANAGER';
    countryCode: string;
    phone: string;
    password: string;
    fullName: string;
    businessName: string;
    branchName?: string;
    brandName?: string;
    area: string;
    address: string;
    platform?: 'web' | 'android';
    deviceName?: string;
  }) {
    const data = await v1<{
      accessToken: string;
      refreshToken?: string;
      user: {
        id: string;
        phone: string;
        name: string;
        role: string;
        garageBranchIds: string[];
        showroomBranchIds: string[];
        supervisorId?: string;
        riderProfileId?: string;
      };
    }>('/auth/partner/register', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    memoryAccessToken = data.accessToken;
    await nativeBridge.setRefreshToken(data.refreshToken ?? null);
    return data;
  },

  setPasswordV1(newPassword: string, currentPassword?: string) {
    return v1<{ updated: boolean }>('/auth/password/set', {
      method: 'POST',
      body: JSON.stringify({ newPassword, currentPassword }),
    });
  },

  async restoreSessionV1() {
    if (!memoryAccessToken) {
      const refreshed = await refreshAccessTokenSingleFlight();
      if (!refreshed) return null;
    }
    return v1<{
      user: {
        sub: string;
        role: string;
        phone: string;
        name: string;
        garageBranchIds: string[];
        showroomBranchIds: string[];
        supervisorId?: string;
        riderProfileId?: string;
      };
    }>('/auth/me');
  },

  async logoutV1() {
    try {
      await v1('/auth/logout', { method: 'POST', body: JSON.stringify({}) });
    } finally {
      memoryAccessToken = null;
      await nativeBridge.clearRefreshToken();
    }
  },

  // --- PRODUCTION /api/v1 DOMAIN ENDPOINTS ---
  getRiderMe() {
    return v1<{ profile?: Record<string, unknown>; rider?: Record<string, unknown> }>('/riders/me');
  },

  getMyRefundHistoryV1() {
    return v1<{ refunds: Array<Record<string, unknown>> }>('/riders/me/refunds');
  },

  requestRefundV1(sosRequestId: string, requestNote?: string) {
    return v1<{ refund: Record<string, unknown>; alreadyRequested: boolean }>(
      `/riders/me/refunds/${encodeURIComponent(sosRequestId)}/request`,
      { method: 'POST', body: JSON.stringify({ requestNote }) }
    );
  },

  getVehicleServiceHistoryV1(vehicleId: string) {
    return v1<{ history: VehicleServiceHistoryApiDto[] }>(
      `/riders/vehicles/${encodeURIComponent(vehicleId)}/history`
    );
  },

  updateRiderMe(patch: Record<string, unknown>) {
    return v1<{ updated: boolean }>('/riders/me', { method: 'PATCH', body: JSON.stringify(patch) });
  },

  requestRiderPhoneChangeOtp(body: { countryCode: string; phone: string }) {
    return v1<{
      sent: boolean;
      maskedPhone: string;
      expiresInSeconds: number;
      resendCooldownSeconds: number;
      devOtpHint?: string;
    }>('/riders/me/phone-change/request', { method: 'POST', body: JSON.stringify(body) });
  },

  confirmRiderPhoneChange(body: { countryCode: string; phone: string; otp: string }) {
    return v1<{ phone: string }>('/riders/me/phone-change/confirm', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  createRiderAddressV1(body: {
    label: string;
    area: string;
    fullText: string;
    lat: number;
    lng: number;
    isDefault: boolean;
  }) {
    return v1<{ address: { id: string } }>('/riders/me/addresses', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  updateRiderAddressV1(
    addressId: string,
    body: Partial<{ label: string; area: string; fullText: string; lat: number; lng: number; isDefault: boolean }>
  ) {
    return v1<{ address: { id: string } }>(`/riders/me/addresses/${encodeURIComponent(addressId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  addVehicle(body: Record<string, unknown>) {
    return v1<{ vehicle: unknown }>('/riders/vehicles', { method: 'POST', body: JSON.stringify(body) });
  },

  updateVehicle(id: string, body: Record<string, unknown>) {
    return v1(`/riders/vehicles/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) });
  },

  deleteVehicle(id: string) {
    return v1(`/riders/vehicles/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  discoverOutlets(params: { lat?: number; lng?: number; radiusKm?: number; type?: 'GARAGE' | 'SHOWROOM' | 'ALL'; brand?: string; onlineOnly?: boolean }) {
    const qs = new URLSearchParams();
    if (params.lat !== undefined) qs.set('lat', String(params.lat));
    if (params.lng !== undefined) qs.set('lng', String(params.lng));
    if (params.radiusKm !== undefined) qs.set('radiusKm', String(params.radiusKm));
    if (params.type) qs.set('type', params.type);
    if (params.brand) qs.set('brand', params.brand);
    if (params.onlineOnly !== undefined) qs.set('onlineOnly', String(params.onlineOnly));
    return v1<{ outlets?: unknown[]; garages?: unknown[]; showrooms?: unknown[] }>(`/discovery/outlets?${qs.toString()}`);
  },

  getSosQuote(distanceKm: number) {
    return v1<{
      quote: {
        riderSosFeeInr: number;
        roadDistanceKm: number;
        garageBaseFeeInr: number;
        extraKmBilled: number;
        extraKmFeeInr: number;
        totalGarageFeeInr: number;
        estimatedEtaMinutes: number;
        currency: string;
        pricingPolicyVersion: string;
      };
    }>(`/sos/quote?distanceKm=${encodeURIComponent(String(distanceKm))}`);
  },

  createSosV1(body: {
    vehicleId: string;
    lat: number;
    lng: number;
    area: string;
    address: string;
    gpsAccuracyMeters?: number;
    issueSummary: string;
    idempotencyKey: string;
    paymentId: string;
  }) {
    return v1<{ sos: unknown }>('/sos', { method: 'POST', body: JSON.stringify(body) });
  },

  getActiveSosV1() {
    return v1<{ sosRequests: unknown[] }>('/sos/active');
  },

  getSosHistoryV1() {
    return v1<{ sosRequests: unknown[] }>('/sos/history');
  },

  retrySosV1(sosId: string, location: {
    lat: number;
    lng: number;
    area: string;
    address: string;
    gpsAccuracyMeters?: number;
  }) {
    return v1<{
      status: string;
      sosRequestId: string;
      garageName?: string;
      attemptNumber?: number;
    }>(`/sos/${encodeURIComponent(sosId)}/retry`, {
      method: 'POST',
      body: JSON.stringify(location),
    });
  },

  cancelSosV1(sosId: string, reason: string) {
    return v1(`/sos/${encodeURIComponent(sosId)}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) });
  },

  rateSosV1(sosId: string, score: number, comment?: string) {
    return v1(`/sos/${encodeURIComponent(sosId)}/rate`, { method: 'POST', body: JSON.stringify({ score, comment }) });
  },

  getGarageMe() {
    return v1<{ branches: PartnerBranchApiDto[] }>('/garages/me');
  },

  createGarageServiceV1(branchId: string, body: Omit<OutletService, 'id' | 'isActive'>) {
    return v1<{ service: OutletService }>(`/garages/me/${encodeURIComponent(branchId)}/services`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  updateGarageServiceV1(
    branchId: string,
    serviceId: string,
    body: Partial<Omit<OutletService, 'id'>>
  ) {
    return v1<{ service: OutletService }>(
      `/garages/me/${encodeURIComponent(branchId)}/services/${encodeURIComponent(serviceId)}`,
      { method: 'PATCH', body: JSON.stringify(body) }
    );
  },

  updateGarageScheduleV1(
    branchId: string,
    body: { workingHours: OutletWorkingHour[]; slotIntervalMins: number }
  ) {
    return v1<{ workingHours: OutletWorkingHour[]; slotIntervalMins: number }>(
      `/garages/me/${encodeURIComponent(branchId)}/schedule`,
      { method: 'PUT', body: JSON.stringify(body) }
    );
  },

  updateGarageCapacityV1(branchId: string, slotsPerWindow: number) {
    return v1<{ capacity: { slotsPerWindow: number } }>(
      `/garages/me/${encodeURIComponent(branchId)}/capacity`,
      { method: 'PATCH', body: JSON.stringify({ slotsPerWindow }) }
    );
  },

  createGarageMechanicV1(body: {
    garageBranchId: string;
    name: string;
    phone: string;
    skills: string[];
  }) {
    return v1<{ mechanic: unknown }>('/garages/me/mechanics', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  updateGarageMechanicV1(
    branchId: string,
    mechanicId: string,
    body: { name?: string; phone?: string; status?: 'AVAILABLE' | 'BUSY' | 'ON_BREAK' | 'OFFLINE' }
  ) {
    return v1<{ mechanic: unknown }>(
      `/garages/me/${encodeURIComponent(branchId)}/mechanics/${encodeURIComponent(mechanicId)}`,
      { method: 'PATCH', body: JSON.stringify(body) }
    );
  },

  registerGarageV1(body: Record<string, unknown>) {
    return v1('/garages/register', { method: 'POST', body: JSON.stringify(body) });
  },

  toggleGarageSosV1(branchId: string) {
    return v1(`/garages/me/${encodeURIComponent(branchId)}/sos-toggle`, { method: 'PATCH', body: JSON.stringify({}) });
  },

  updateGarageTemporaryPauseV1(branchId: string, temporaryPause: boolean) {
    return v1(`/garages/me/${encodeURIComponent(branchId)}/temporary-pause`, {
      method: 'PATCH',
      body: JSON.stringify({ temporaryPause }),
    });
  },

  getGarageSosOffers() {
    return v1<{ offers: unknown[] }>('/garages/me/sos-offers');
  },

  acceptSosV1(sosId: string, garageBranchId?: string, mechanicId?: string) {
    return v1(`/garages/me/sos/${encodeURIComponent(sosId)}/accept`, {
      method: 'POST',
      body: JSON.stringify({ garageBranchId, mechanicId }),
    });
  },

  rejectSosV1(sosId: string, garageBranchId?: string, reason?: string) {
    return v1(`/garages/me/sos/${encodeURIComponent(sosId)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ garageBranchId, reason }),
    });
  },

  updateSosJobStatusV1(sosId: string, status: string) {
    return v1(`/garages/me/sos/${encodeURIComponent(sosId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  getShowroomMe() {
    return v1<{ branches: PartnerBranchApiDto[] }>('/showrooms/branches/me');
  },

  createShowroomServiceV1(branchId: string, body: Omit<OutletService, 'id' | 'isActive'>) {
    return v1<{ service: OutletService }>(`/showrooms/branches/${encodeURIComponent(branchId)}/services`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  updateShowroomServiceV1(
    branchId: string,
    serviceId: string,
    body: Partial<Omit<OutletService, 'id'>>
  ) {
    return v1<{ service: OutletService }>(
      `/showrooms/branches/${encodeURIComponent(branchId)}/services/${encodeURIComponent(serviceId)}`,
      { method: 'PATCH', body: JSON.stringify(body) }
    );
  },

  updateShowroomScheduleV1(
    branchId: string,
    body: { workingHours: OutletWorkingHour[]; slotIntervalMins: number }
  ) {
    return v1<{ workingHours: OutletWorkingHour[]; slotIntervalMins: number }>(
      `/showrooms/branches/${encodeURIComponent(branchId)}/schedule`,
      { method: 'PUT', body: JSON.stringify(body) }
    );
  },

  updateShowroomCapacityV1(branchId: string, slotsPerWindow: number) {
    return v1<{ capacity: { slotsPerWindow: number } }>(
      `/showrooms/branches/${encodeURIComponent(branchId)}/capacity`,
      { method: 'PATCH', body: JSON.stringify({ slotsPerWindow }) }
    );
  },

  createShowroomMechanicV1(
    branchId: string,
    body: { name: string; phone: string; specialty: string }
  ) {
    return v1<{ mechanic: unknown }>(
      `/showrooms/branches/${encodeURIComponent(branchId)}/mechanics`,
      { method: 'POST', body: JSON.stringify(body) }
    );
  },

  updateShowroomMechanicV1(
    branchId: string,
    mechanicId: string,
    body: {
      name?: string;
      phone?: string;
      specialty?: string;
      status?: 'AVAILABLE' | 'BUSY' | 'ON_BREAK' | 'OFFLINE';
    }
  ) {
    return v1<{ mechanic: unknown }>(
      `/showrooms/branches/${encodeURIComponent(branchId)}/mechanics/${encodeURIComponent(mechanicId)}`,
      { method: 'PATCH', body: JSON.stringify(body) }
    );
  },

  createShowroomSupervisorV1(
    branchId: string,
    body: { name: string; countryCode?: string; phone: string; password: string; isExtraSeat?: boolean }
  ) {
    return v1<{ supervisor: unknown }>(`/showrooms/branches/${encodeURIComponent(branchId)}/supervisors`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  updateShowroomSupervisorV1(branchId: string, supervisorId: string, active: boolean) {
    return v1<{ supervisor: unknown }>(
      `/showrooms/branches/${encodeURIComponent(branchId)}/supervisors/${encodeURIComponent(supervisorId)}`,
      { method: 'PATCH', body: JSON.stringify({ active }) }
    );
  },

  getBookingsV1() {
    return v1<{ bookings: unknown[] }>('/bookings');
  },

  getBookingSlotsV1(
    outletId: string,
    outletType: 'GARAGE' | 'SHOWROOM',
    date: string,
    serviceId: string
  ) {
    const params = new URLSearchParams({ outletId, outletType, date, serviceId });
    return v1<{
      date: string;
      defaultCapacity: number;
      slotIntervalMins: number;
      slots: Array<{ slotLabel: string; maxCapacity: number; bookedCount: number }>;
      availabilityMessage: string | null;
    }>(`/bookings/slots?${params.toString()}`);
  },

  createBookingV1(body: Record<string, unknown>) {
    return v1<{ booking: { id: string; code?: string } }>('/bookings', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  updateBookingStatusV1(bookingId: string, status: string, notes?: string) {
    return v1(`/bookings/${encodeURIComponent(bookingId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes }),
    });
  },

  assignBookingSupervisorV1(bookingId: string, supervisorId: string) {
    return v1(`/bookings/${encodeURIComponent(bookingId)}/assign-supervisor`, {
      method: 'PATCH',
      body: JSON.stringify({ supervisorId }),
    });
  },

  assignBookingMechanicV1(bookingId: string, mechanicId: string) {
    return v1(`/bookings/${encodeURIComponent(bookingId)}/assign-mechanic`, {
      method: 'PATCH',
      body: JSON.stringify({ mechanicId }),
    });
  },

  respondBookingSpareV1(
    bookingId: string,
    index: number,
    response: 'in_stock' | 'ordered' | 'not_available',
    expectedDate?: string
  ) {
    return v1(`/bookings/${encodeURIComponent(bookingId)}/spares/respond`, {
      method: 'POST',
      body: JSON.stringify({ index, response, expectedDate }),
    });
  },

  rateBookingV1(bookingId: string, score: number) {
    return v1(`/bookings/${encodeURIComponent(bookingId)}/rating`, {
      method: 'POST',
      body: JSON.stringify({ score }),
    });
  },

  requestAdditionalWorkV1(bookingId: string, description: string, costInr: number) {
    return v1(`/bookings/${encodeURIComponent(bookingId)}/additional-work`, {
      method: 'POST',
      body: JSON.stringify({ description, costInr }),
    });
  },

  respondAdditionalWorkV1(bookingId: string, approved: boolean) {
    return v1(`/bookings/${encodeURIComponent(bookingId)}/additional-work/respond`, {
      method: 'POST',
      body: JSON.stringify({ approved }),
    });
  },

  getSubscriptionPlans() {
    return v1<{ plans: SubscriptionPlan[] }>('/payments/subscriptions/plans');
  },

  createPaymentOrder(body: {
    purpose: 'SOS_FEE' | 'SERVICE_INVOICE' | 'SUBSCRIPTION';
    referenceId: string;
    planCode?: string;
    idempotencyKey: string;
  }) {
    return v1<{
      payment: {
        id: string;
        purpose: 'SOS_FEE' | 'SERVICE_INVOICE' | 'SUBSCRIPTION';
        referenceId: string;
        subscriptionPlanCode?: string | null;
        amountInr: number;
        currency: string;
        status: 'CREATED' | 'AUTHORIZED' | 'CAPTURED' | 'FAILED' | 'REFUNDED';
        razorpayOrderId: string | null;
      };
      razorpayOrder: {
        orderId: string;
        amountPaise: number;
        currency: string;
        keyId: string;
      } | null;
    }>('/payments/orders', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  verifyPayment(body: {
    paymentId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) {
    return v1<{
      payment: {
        id: string;
        purpose: 'SOS_FEE' | 'SERVICE_INVOICE' | 'SUBSCRIPTION';
        referenceId: string;
        amountInr: number;
        status: 'CAPTURED';
        razorpayOrderId: string;
        razorpayPaymentId: string;
      };
    }>('/payments/verify', { method: 'POST', body: JSON.stringify(body) });
  },

  async getMarketplaceListings() {
    const response = await v1<{ listings: MarketplaceListingApiDto[] }>('/marketplace/listings');
    return { listings: response.listings.map(mapMarketplaceListing) };
  },

  async getMyMarketplaceListings() {
    const response = await v1<{ listings: MarketplaceListingApiDto[] }>('/marketplace/listings/mine');
    return { listings: response.listings.map(mapMarketplaceListing) };
  },

  async createMarketplaceListing(body: {
    categoryName: MarketplaceVehicle['category'];
    condition: 'NEW' | 'USED';
    brand: string;
    model: string;
    year: number;
    kilometres: number;
    owners: number;
    priceInr: number;
    area: string;
    regNumberMasked: string;
    description: string;
    imageKeys?: string[];
  }) {
    const response = await v1<{ listing: MarketplaceListingApiDto }>('/marketplace/listings', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return { listing: mapMarketplaceListing(response.listing) };
  },

  createMarketplaceEnquiry(listingId: string, message: string) {
    return v1<{ enquiry: { id: string; status: string } }>(
      `/marketplace/listings/${encodeURIComponent(listingId)}/enquiries`,
      { method: 'POST', body: JSON.stringify({ message }) }
    );
  },

  async getMyMarketplaceEnquiries() {
    return v1<{ enquiries: MarketplaceEnquiryRecord[] }>('/marketplace/listings/my-enquiries');
  },

  updateMarketplaceEnquiry(enquiryId: string, status: 'CONTACTED' | 'CLOSED') {
    return v1(`/marketplace/listings/enquiries/${encodeURIComponent(enquiryId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  async getSpareParts() {
    const response = await v1<{ spares: SparePartApiDto[] }>('/marketplace/spares');
    return { spares: response.spares.map(mapSparePart) };
  },

  async getPartnerSpareParts(branchId: string, branchType: 'GARAGE' | 'SHOWROOM') {
    const params = new URLSearchParams({ branchId, branchType });
    const response = await v1<{ spares: SparePartApiDto[] }>(`/marketplace/spares/mine?${params.toString()}`);
    return { spares: response.spares.map(mapSparePart) };
  },

  async createPartnerSparePart(body: {
    branchId: string;
    branchType: 'GARAGE' | 'SHOWROOM';
    name: string;
    brand: string;
    category: string;
    compatibleModels: string[];
    priceInr: number;
    stockQuantity: number;
  }) {
    const response = await v1<{ spare: SparePartApiDto }>('/marketplace/spares', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return { spare: mapSparePart(response.spare) };
  },

  async updatePartnerSparePart(
    sparePartId: string,
    body: Partial<{
      name: string;
      brand: string;
      category: string;
      compatibleModels: string[];
      priceInr: number;
      stockQuantity: number;
      isActive: boolean;
    }>
  ) {
    const response = await v1<{ spare: SparePartApiDto }>(`/marketplace/spares/${encodeURIComponent(sparePartId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
    return { spare: mapSparePart(response.spare) };
  },

  async getPartnerSpareOrders() {
    return v1<{ orders: SparePartOrderRecord[] }>('/marketplace/spares/orders');
  },

  async updatePartnerSpareOrder(orderId: string, status: 'CONFIRMED' | 'DECLINED' | 'FULFILLED') {
    await v1<{ order: unknown }>(`/marketplace/spares/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  createSpareHoldRequest(body: {
    idempotencyKey: string;
    items: Array<{ sparePartId: string; quantity: number }>;
  }) {
    return v1<{
      checkout: {
        id: string;
        createdAt: string;
        orders: Array<{
          id: string;
          code: string;
          status: 'HOLD_REQUESTED';
          totalInr: number;
          items: Array<{ partName: string; quantity: number; unitPriceInr: number }>;
        }>;
      };
    }>('/marketplace/spares/orders', { method: 'POST', body: JSON.stringify(body) });
  },

  getMySpareHoldRequests() {
    return v1<{ checkouts: SparePartCheckoutRecord[] }>('/marketplace/spares/orders/mine');
  },

  getComplaints() {
    return v1<{ complaints: Array<Record<string, unknown>> }>('/cx/complaints');
  },

  createComplaintV1(body: Record<string, unknown>) {
    return v1('/cx/complaints', { method: 'POST', body: JSON.stringify(body) });
  },

  getNotifications() {
    return v1<{ notifications: unknown[] }>('/cx/notifications');
  },

  markNotificationReadV1(id: string) {
    return v1(`/cx/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH', body: JSON.stringify({}) });
  },

  markAllNotificationsReadV1() {
    return v1('/cx/notifications/read-all', { method: 'POST', body: JSON.stringify({}) });
  },

  registerDeviceToken(token: string, platform: 'android' | 'web' = 'android') {
    return v1('/cx/device-tokens', { method: 'POST', body: JSON.stringify({ token, platform }) });
  },

  getSupportTickets() {
    return v1<{ tickets: unknown[] }>('/cx/support-tickets');
  },

  createSupportTicketV1(subject: string, body: string) {
    return v1('/cx/support-tickets', { method: 'POST', body: JSON.stringify({ subject, body }) });
  },

  addSupportTicketMessageV1(ticketId: string, body: string) {
    return v1(`/cx/support-tickets/${encodeURIComponent(ticketId)}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    });
  },

  presignUpload(folder: string, mimeType: string, sizeBytes: number) {
    return v1<{ uploadUrl: string; objectKey: string; bucket: string; expiresInSeconds: number }>('/uploads/presign', {
      method: 'POST',
      body: JSON.stringify({ folder, mimeType, sizeBytes }),
    });
  },

  async uploadMarketplaceImage(file: File) {
    const { uploadUrl, objectKey } = await apiClient.presignUpload('marketplace', file.type, file.size);
    try {
      const uploadResponse = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type },
        body: file,
      });
      if (!uploadResponse.ok) {
        throw new Error(`Image upload failed with status ${uploadResponse.status}.`);
      }
      return objectKey;
    } catch (uploadError) {
      try {
        await apiClient.deleteMarketplaceUpload(objectKey);
      } catch (cleanupError) {
        const uploadMessage = uploadError instanceof Error ? uploadError.message : 'Unknown upload error';
        const cleanupMessage = cleanupError instanceof Error ? cleanupError.message : 'Unknown cleanup error';
        throw new Error(`${uploadMessage} Cleanup also failed: ${cleanupMessage}`);
      }
      throw uploadError;
    }
  },

  deleteMarketplaceUpload(objectKey: string) {
    return v1('/uploads/marketplace-object', {
      method: 'DELETE',
      body: JSON.stringify({ objectKey }),
    });
  },

  diagnoseBikeDoctor(body: {
    vehicleBrand: string;
    vehicleModel: string;
    odometerKm: number;
    symptomText: string;
    imageBase64?: string;
    imageMimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
  }) {
    return v1<{ diagnosis: BikeDoctorApiResult }>('/ai/bike-doctor/diagnose', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  queryAdminAssistant(question: string) {
    return v1<{ assistant: AdminAssistantApiResult }>('/ai/admin-assistant/query', {
      method: 'POST',
      body: JSON.stringify({ question }),
    });
  },

  async adminOverview() {
    const response = await v1<AdminOverviewResponseDto>('/admin/overview');
    return {
      ...response,
      listings: response.listings.map(mapMarketplaceListing),
    };
  },

  adminRiders(params: { page: number; limit: number; search?: string }) {
    const query = new URLSearchParams({
      page: String(params.page),
      limit: String(params.limit),
    });
    if (params.search) query.set('search', params.search);
    return v1<AdminRiderDirectoryPage>(`/admin/riders?${query.toString()}`);
  },

  adminStaff() {
    return v1<{ staff: AdminTeamMember[] }>('/admin/staff');
  },

  adminCreateAnnouncement(body: { title: string; body: string; targetRole: 'RIDER' }) {
    return v1<{
      announcement: { id: string; title: string; body: string; targetRole: string | null };
      recipientCount: number;
    }>(
      '/admin/announcements',
      { method: 'POST', body: JSON.stringify(body) }
    );
  },

  adminVerifyGarage(branchId: string, status: 'APPROVED' | 'REJECTED' | 'SUSPENDED', note?: string) {
    return v1(`/admin/garages/${encodeURIComponent(branchId)}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note }),
    });
  },

  adminVerifyShowroom(branchId: string, status: 'APPROVED' | 'REJECTED' | 'SUSPENDED', note?: string) {
    return v1(`/admin/showrooms/${encodeURIComponent(branchId)}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note }),
    });
  },

  adminSetGarageCallOnlyV1(branchId: string, isCallOnly: boolean) {
    return v1(`/admin/garages/${encodeURIComponent(branchId)}/call-only`, {
      method: 'PATCH',
      body: JSON.stringify({ isCallOnly }),
    });
  },

  adminSetShowroomCallOnlyV1(branchId: string, isCallOnly: boolean) {
    return v1(`/admin/showrooms/${encodeURIComponent(branchId)}/call-only`, {
      method: 'PATCH',
      body: JSON.stringify({ isCallOnly }),
    });
  },

  adminReviewRefundV1(refundId: string, status: 'APPROVED' | 'REJECTED', note?: string) {
    return v1(`/admin/refunds/${encodeURIComponent(refundId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note }),
    });
  },

  adminResolveComplaintV1(complaintId: string, finalStatus: string, adminNote: string) {
    return v1(`/admin/complaints/${encodeURIComponent(complaintId)}/resolve`, {
      method: 'PATCH',
      body: JSON.stringify({ finalStatus, adminNote }),
    });
  },

  adminModerateListingV1(listingId: string, status: string, note?: string) {
    return v1(`/admin/marketplace/${encodeURIComponent(listingId)}/moderate`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note }),
    });
  },

  adminCreateStaffV1(body: {
    fullName: string;
    countryCode?: string;
    phone: string;
    password: string;
    role?: string;
  }) {
    return v1('/admin/staff/create', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  adminUpdateStaffV1(userId: string, body: { fullName?: string; email?: string; active?: boolean }) {
    return v1(`/admin/staff/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  adminDeleteStaffV1(userId: string) {
    return v1(`/admin/staff/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    });
  },

  adminCreateGarageV1(body: {
    legalName: string;
    ownerName: string;
    branchName: string;
    area: string;
    address: string;
    phone: string;
    sosEnabled?: boolean;
    isCallOnly?: boolean;
    verificationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  }) {
    return v1('/admin/garages', { method: 'POST', body: JSON.stringify(body) });
  },

  adminUpdateGarageV1(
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
  ) {
    return v1(`/admin/garages/${encodeURIComponent(branchId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  adminDeleteGarageV1(branchId: string) {
    return v1(`/admin/garages/${encodeURIComponent(branchId)}`, { method: 'DELETE' });
  },

  adminCreateShowroomV1(body: {
    brandName: string;
    showroomName: string;
    branchName: string;
    area: string;
    address: string;
    phone: string;
    isCallOnly?: boolean;
    verificationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  }) {
    return v1('/admin/showrooms', { method: 'POST', body: JSON.stringify(body) });
  },

  adminUpdateShowroomV1(
    branchId: string,
    body: {
      name?: string;
      area?: string;
      address?: string;
      phone?: string;
      isCallOnly?: boolean;
      verificationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
    }
  ) {
    return v1(`/admin/showrooms/${encodeURIComponent(branchId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  adminDeleteShowroomV1(branchId: string) {
    return v1(`/admin/showrooms/${encodeURIComponent(branchId)}`, { method: 'DELETE' });
  },

  adminCreateSubscriptionPlanV1(body: {
    code: string;
    name: string;
    ownerType: 'GARAGE_BRANCH' | 'SHOWROOM_BRANCH' | 'EXTRA_SUPERVISOR';
    cadence: 'MONTHLY' | 'YEARLY';
    priceInr: number;
    isLaunch?: boolean;
    isActive?: boolean;
    description?: string;
  }) {
    return v1('/admin/subscription-plans', { method: 'POST', body: JSON.stringify(body) });
  },

  adminUpdateSubscriptionPlanV1(
    planId: string,
    body: { name?: string; priceInr?: number; isActive?: boolean; description?: string }
  ) {
    return v1(`/admin/subscription-plans/${encodeURIComponent(planId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  adminDeleteSubscriptionPlanV1(planId: string) {
    return v1(`/admin/subscription-plans/${encodeURIComponent(planId)}`, { method: 'DELETE' });
  },

  adminUpsertSettingV1(body: { key: string; value: string; description?: string }) {
    return v1('/admin/settings', { method: 'PATCH', body: JSON.stringify(body) });
  },

  adminDeleteSettingV1(key: string) {
    return v1(`/admin/settings/${encodeURIComponent(key)}`, { method: 'DELETE' });
  },

  adminUpdateAnnouncementV1(id: string, body: { title?: string; body?: string; active?: boolean }) {
    return v1(`/admin/announcements/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  adminDeleteAnnouncementV1(id: string) {
    return v1(`/admin/announcements/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  adminDeleteListingV1(listingId: string) {
    return v1(`/admin/marketplace/${encodeURIComponent(listingId)}`, { method: 'DELETE' });
  },

  adminUpdateSpareV1(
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
  ) {
    return v1(`/admin/spares/${encodeURIComponent(spareId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  adminDeleteSpareV1(spareId: string) {
    return v1(`/admin/spares/${encodeURIComponent(spareId)}`, { method: 'DELETE' });
  },

  adminUpdateRiderV1(riderId: string, body: { fullName?: string; isActive?: boolean }) {
    return v1(`/admin/riders/${encodeURIComponent(riderId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  // --- DEV SANDBOX HELPERS (Only active when ALLOW_DEMO_MODE=true & Postgres unconfigured) ---
  requestOtpSandbox(countryCode: string, phone: string) {
    return rawRequest<{
      sent: boolean;
      maskedPhone: string;
      demoMode: boolean;
      demoOtpHint?: string;
      recognizedRoleLabel: string;
    }>('/api/auth/request-otp', {
      method: 'POST',
      body: JSON.stringify({ countryCode, phone }),
    });
  },

  verifyOtpSandbox(countryCode: string, phone: string, otp: string, name?: string) {
    return rawRequest<{ token: string; user: AuthUser; demoMode: boolean }>('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ countryCode, phone, otp, name }),
    });
  },

  loginWithPasswordSandbox(countryCode: string, phone: string, password: string) {
    return rawRequest<{ token: string; user: AuthUser; demoMode: boolean }>('/api/auth/password-login', {
      method: 'POST',
      body: JSON.stringify({ countryCode, phone, password }),
    });
  },

  registerWithPasswordSandbox(countryCode: string, phone: string, password: string, fullName: string) {
    return rawRequest<{ token: string; user: AuthUser; demoMode: boolean }>('/api/auth/password-register', {
      method: 'POST',
      body: JSON.stringify({ countryCode, phone, password, fullName }),
    });
  },

  registerPartnerSandbox(body: {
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
  }) {
    return rawRequest<{ token: string; user: AuthUser; demoMode: boolean }>('/api/auth/partner-register', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  createSupervisorSandbox(body: {
    branchId: string;
    name: string;
    countryCode?: string;
    phone: string;
    password: string;
  }) {
    return rawRequest('/api/ecosystem/supervisors/create', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  createAdminStaffSandbox(body: {
    fullName: string;
    countryCode?: string;
    phone: string;
    password: string;
    adminRole?: string;
  }) {
    return rawRequest('/api/ecosystem/admin-staff/create', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  getDemoAccounts() {
    return rawRequest<{ demoMode: boolean; accounts: DemoAccountSummary[] }>('/api/auth/demo-accounts');
  },

  demoLogin(accountId: string) {
    return rawRequest<{ token: string; user: AuthUser; demoMode: boolean }>('/api/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ accountId }),
    });
  },

  logoutSandbox() {
    return rawRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  },

  bootstrapSandbox() {
    return rawRequest<{ user: AuthUser; demoMode: boolean; data: Record<string, unknown> }>('/api/ecosystem/bootstrap');
  },

  updateRiderProfileSandbox(patch: Record<string, unknown>) {
    return rawRequest('/api/ecosystem/rider/profile', { method: 'PATCH', body: JSON.stringify(patch) });
  },

  createSOSSandbox(issueSummary: string, paymentMethod: 'UPI' | 'Card', vehicleId: string) {
    return rawRequest<{ sos: unknown }>('/api/ecosystem/sos', {
      method: 'POST',
      body: JSON.stringify({ issueSummary, paymentMethod, vehicleId }),
    });
  },

  respondSOSSandbox(sosId: string, body: { action: 'accept' | 'reject'; garageId?: string; mechanicId?: string; reason?: string }) {
    return rawRequest(`/api/ecosystem/sos/${encodeURIComponent(sosId)}/respond`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  updateSOSStatusSandbox(sosId: string, body: Record<string, unknown>) {
    return rawRequest(`/api/ecosystem/sos/${encodeURIComponent(sosId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  requestRefundSandbox(sosRequestId: string, requestNote?: string) {
    return rawRequest(`/api/ecosystem/refunds/${encodeURIComponent(sosRequestId)}/request`, {
      method: 'POST',
      body: JSON.stringify({ requestNote }),
    });
  },

  reviewRefundSandbox(refundId: string, status: 'APPROVED' | 'REJECTED', note?: string) {
    return rawRequest(`/api/ecosystem/refunds/${encodeURIComponent(refundId)}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note }),
    });
  },

  toggleGarageSOSSandbox(garageId: string) {
    return rawRequest(`/api/ecosystem/outlets/${encodeURIComponent(garageId)}/toggle-sos`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  registerGarageSandbox(data: Record<string, unknown>) {
    return rawRequest('/api/ecosystem/outlets/register', { method: 'POST', body: JSON.stringify(data) });
  },

  createBookingSandbox(data: Record<string, unknown>) {
    return rawRequest<{ booking: { id: string } }>('/api/ecosystem/bookings', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateBookingSandbox(bookingId: string, body: Record<string, unknown>) {
    return rawRequest(`/api/ecosystem/bookings/${encodeURIComponent(bookingId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  resetDemoSandbox() {
    return rawRequest<{ ok: boolean }>('/api/ecosystem/reset', { method: 'POST', body: JSON.stringify({}) });
  },
};
