import { AuthRole, AuthUser } from '../types/bikesos';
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
      const refreshToken = await nativeBridge.getRefreshToken();
      if (!refreshToken) return null;
      const res = await fetch(`${getApiBaseUrl()}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'BikeSOS' },
        credentials: 'include',
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        memoryAccessToken = null;
        await nativeBridge.clearRefreshToken();
        return null;
      }
      const json = (await res.json()) as {
        success: boolean;
        data?: { accessToken: string; refreshToken: string };
      };
      if (json.success && json.data) {
        memoryAccessToken = json.data.accessToken;
        await nativeBridge.setRefreshToken(json.data.refreshToken);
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
      refreshToken: string;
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
    await nativeBridge.setRefreshToken(data.refreshToken);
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
      refreshToken: string;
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
    await nativeBridge.setRefreshToken(data.refreshToken);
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
      refreshToken: string;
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
    await nativeBridge.setRefreshToken(data.refreshToken);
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
      refreshToken: string;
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
    await nativeBridge.setRefreshToken(data.refreshToken);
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

  updateRiderMe(patch: Record<string, unknown>) {
    return v1<{ profile: unknown }>('/riders/me', { method: 'PATCH', body: JSON.stringify(patch) });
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

  discoverOutlets(params: { lat?: number; lng?: number; radiusKm?: number; type?: 'GARAGE' | 'SHOWROOM' | 'ALL'; brand?: string }) {
    const qs = new URLSearchParams();
    if (params.lat !== undefined) qs.set('lat', String(params.lat));
    if (params.lng !== undefined) qs.set('lng', String(params.lng));
    if (params.radiusKm !== undefined) qs.set('radiusKm', String(params.radiusKm));
    if (params.type) qs.set('type', params.type);
    if (params.brand) qs.set('brand', params.brand);
    return v1<{ outlets?: unknown[]; garages?: unknown[]; showrooms?: unknown[] }>(`/discovery/outlets?${qs.toString()}`);
  },

  getSosQuote(distanceKm: number) {
    return v1<{ quote: Record<string, number> }>(`/sos/quote?distanceKm=${encodeURIComponent(String(distanceKm))}`);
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
    paymentId?: string;
  }) {
    return v1<{ sos: unknown }>('/sos', { method: 'POST', body: JSON.stringify(body) });
  },

  getActiveSosV1() {
    return v1<{ sosRequests: unknown[] }>('/sos/active');
  },

  cancelSosV1(sosId: string, reason: string) {
    return v1(`/sos/${encodeURIComponent(sosId)}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) });
  },

  rateSosV1(sosId: string, score: number, comment?: string) {
    return v1(`/sos/${encodeURIComponent(sosId)}/rate`, { method: 'POST', body: JSON.stringify({ score, comment }) });
  },

  getGarageMe() {
    return v1<{ branches: unknown[] }>('/garages/me');
  },

  registerGarageV1(body: Record<string, unknown>) {
    return v1('/garages/register', { method: 'POST', body: JSON.stringify(body) });
  },

  toggleGarageSosV1(branchId: string) {
    return v1(`/garages/me/${encodeURIComponent(branchId)}/sos-toggle`, { method: 'PATCH', body: JSON.stringify({}) });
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
    return v1<{ branches: unknown[] }>('/showrooms/branches/me');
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

  getBookingsV1() {
    return v1<{ bookings: unknown[] }>('/bookings');
  },

  createBookingV1(body: Record<string, unknown>) {
    return v1<{ booking: unknown }>('/bookings', { method: 'POST', body: JSON.stringify(body) });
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
    return v1<{ plans: unknown[] }>('/payments/subscriptions/plans');
  },

  createPaymentOrder(body: { purpose: string; referenceId: string; planCode?: string; idempotencyKey: string }) {
    return v1<{ payment: unknown; razorpayOrder: Record<string, unknown> }>('/payments/orders', {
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
    return v1('/payments/verify', { method: 'POST', body: JSON.stringify(body) });
  },

  getMarketplaceListings() {
    return v1<{ listings: unknown[] }>('/marketplace/listings');
  },

  createMarketplaceListing(body: Record<string, unknown>) {
    return v1('/marketplace/listings', { method: 'POST', body: JSON.stringify(body) });
  },

  getSpareParts() {
    return v1<{ spares: unknown[] }>('/marketplace/spares');
  },

  getComplaints() {
    return v1<{ complaints: unknown[] }>('/cx/complaints');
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

  presignUpload(folder: string, mimeType: string, sizeBytes: number) {
    return v1<{ uploadUrl: string; objectKey: string; bucket: string; expiresInSeconds: number }>('/uploads/presign', {
      method: 'POST',
      body: JSON.stringify({ folder, mimeType, sizeBytes }),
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

  adminOverview() {
    return v1<Record<string, unknown>>('/admin/overview');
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

  adminUpdateRefundV1(refundId: string, status: string, note?: string) {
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
    return rawRequest('/api/ecosystem/bookings', { method: 'POST', body: JSON.stringify(data) });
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
