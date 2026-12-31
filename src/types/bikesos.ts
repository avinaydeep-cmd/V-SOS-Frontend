export type AuthRole = 'rider' | 'garage' | 'manager' | 'supervisor' | 'admin';
export type UserRole = 'welcome' | AuthRole;
export type ThemeMode = 'light' | 'dark' | 'system';

export interface AuthUser {
  id: string;
  name: string;
  phone: string;
  role: AuthRole;
  outletId?: string;
  supervisorId?: string;
  area?: string;
  avatarInitials: string;
  isDemoAccount?: boolean;
}

export type LanguageCode = 'en' | 'te' | 'hi';

export type VehicleCategory = 'scooter' | 'sport' | 'cruiser' | 'ev';

export interface Vehicle {
  id: string;
  riderId: string;
  brand: string;
  model: string;
  category: VehicleCategory;
  regNumber: string;
  year: number;
  odometer: number;
  lastServiceDate: string;
  lastServiceOdo: number;
  nextServiceDueDate: string;
  nextServiceDueOdo: number;
  reminderDaysInterval: number;
  reminderKmInterval: number;
  isPrimary: boolean;
  imageUrl?: string;
}

export interface HyderabadArea {
  name: string;
  lat: number;
  lng: number;
  mapX: number; // 0-100 SVG tactical map coordinate
  mapY: number; // 0-100 SVG tactical map coordinate
  sosDemandScore: number;
}

export interface SpareInventoryItem {
  partName: string;
  inStock: boolean;
  price: number;
  expectedDays?: number;
}

export interface OutletService {
  id: string;
  name: string;
  category: string;
  basePriceInr: number;
  durationMins: number;
  isActive?: boolean;
}

export interface OutletWorkingHour {
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
  isClosed: boolean;
}

export interface ServiceOutlet {
  id: string;
  name: string;
  type: 'garage' | 'showroom';
  dealerGroup?: string;
  brand?: string; // e.g., 'Honda', 'Bajaj', 'TVS', or 'All Brands'
  area: string;
  address: string;
  lat: number;
  lng: number;
  mapX: number;
  mapY: number;
  phone: string;
  operatingHours: string;
  isOpenNow: boolean;
  workingHours?: OutletWorkingHour[];
  slotIntervalMins?: number;
  sosEnabled: boolean;
  isVerified: boolean;
  verificationStatus: 'approved' | 'pending' | 'suspended' | 'rejected';
  isCallOnly: boolean;
  rating: number;
  reviewCount: number;
  complaintsCount: number;
  qualityFlagged: boolean;
  servicesOffered: string[];
  serviceCatalog?: OutletService[];
  supportedBrands: string[];
  capacityPerSlot: number;
  bookedSlots: Record<string, string[]>; // date -> array of slot labels
  subscriptionPlan: string;
  subscriptionPlanCode?: string;
  subscriptionStatus?: string;
  renewalDate?: string;
  extraSupervisorsCount: number;
  sparesInventory: SpareInventoryItem[];
  ownerName?: string;
  documents?: string[];
  temporaryPause?: boolean;
  holidayDates?: string[];
}

export interface Mechanic {
  id: string;
  outletId: string;
  supervisorId?: string;
  name: string;
  phone: string;
  skill: string;
  status: 'available' | 'busy';
  activeJobsCount: number;
  completedJobsCount: number;
}

export interface Supervisor {
  id: string;
  branchId: string;
  name: string;
  phone: string;
  active: boolean;
  isExtraSeat?: boolean;
  subscriptionStatus?: string;
  subscriptionPlanCode?: string;
  permissions?: {
    assignMechanics: boolean;
    createWalkIns: boolean;
    updateParts: boolean;
    requestCustomerApproval: boolean;
  };
  assignedJobsCount: number;
  completedJobsCount: number;
}

export type SOSStatus =
  | 'searching'
  | 'offered'
  | 'accepted'
  | 'en_route'
  | 'arrived'
  | 'inspecting'
  | 'repair_possible'
  | 'repair_completed'
  | 'towing_required'
  | 'unable_to_service'
  | 'failed_no_garage'
  | 'cancelled';

export type RefundStatus = 'none' | 'initiated' | 'processing' | 'refunded' | 'rejected' | 'failed';

export interface SOSTimelineEvent {
  time: string;
  label: string;
  detail: string;
}

export interface SOSRequest {
  id: string;
  code?: string;
  riderId: string;
  riderName: string;
  vehicleId: string;
  vehicleLabel: string;
  vehicleBrand: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  mapX: number;
  mapY: number;
  gpsAccuracyMeters: number;
  issueSummary: string;
  status: SOSStatus;
  eligibleGarageIds: string[];
  currentGarageId: string | null;
  hasAssignment: boolean;
  currentGarageName?: string;
  currentGarageArea?: string;
  currentGaragePhone?: string;
  rejectedGarageIds: string[];
  attemptNumber: number;
  countdownSeconds: number;
  assignedMechanicId?: string;
  assignedMechanicName?: string;
  garageDistanceKm: number;
  etaMinutes: number;
  bikeSosFee: number;
  garageBaseFee: number; // ₹250 for first 5 km
  extraKmFee: number; // ₹10 per additional km
  totalGarageFee: number;
  paymentMethod?: 'UPI' | 'Card';
  bikeSosFeePaid: boolean;
  sosFeePayment?: {
    status: string;
    amountInr: number;
    orderId?: string;
    paymentId?: string;
    createdAt?: string;
  };
  refundStatus: RefundStatus;
  refundEligibility?: string;
  refundReason?: string;
  cancellationReason?: string;
  rating?: number;
  review?: string;
  createdAt: string;
  timeline: SOSTimelineEvent[];
}

export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'not_started'
  | 'inspection'
  | 'in_progress'
  | 'waiting_for_parts'
  | 'waiting_for_approval'
  | 'quality_check'
  | 'ready'
  | 'completed'
  | 'declined'
  | 'cancelled';

export interface RequestedSpare {
  partName: string;
  response: 'pending' | 'in_stock' | 'ordered' | 'not_available';
  expectedDate?: string;
  price?: number;
}

export interface ServiceBooking {
  id: string;
  code?: string;
  riderId: string;
  riderName: string;
  riderPhoneMasked: string;
  vehicleId: string;
  vehicleLabel: string;
  vehicleBrand: string;
  outletId: string;
  outletName: string;
  outletType: 'garage' | 'showroom';
  serviceType: string;
  problemDescription: string;
  date: string;
  timeSlot: string;
  sparesRequested: RequestedSpare[];
  status: BookingStatus;
  supervisorId?: string;
  supervisorName?: string;
  mechanicId?: string;
  mechanicName?: string;
  estimatedCost: number;
  technicianNotes?: string;
  additionalWork?: {
    description: string;
    cost: number;
    approved: boolean | null;
  };
  isWalkIn?: boolean;
  createdAt: string;
  photos?: string[];
  rating?: number;
}

export interface ServiceHistoryRecord {
  id: string;
  vehicleId: string;
  vehicleLabel: string;
  date: string;
  outletName: string;
  serviceCategory: string;
  partsReplaced: string[];
  labourDetails: string;
  cost: number;
  odometer: number;
  invoiceId: string;
  technicianNotes: string;
  rating?: number;
  source: 'sos' | 'booking' | 'walk_in';
}

export interface MarketplaceVehicle {
  id: string;
  code?: string;
  condition: 'New' | 'Used';
  category: 'Motorcycle' | 'Scooter' | 'Electric';
  brand: string;
  model: string;
  year: number;
  kilometres: number;
  owners: number;
  price: number;
  area: string;
  sellerName: string;
  sellerType: string;
  verified: boolean;
  regNumberMasked: string;
  description: string;
  imageUrl?: string;
  status: 'approved' | 'pending_review' | 'rejected' | 'inactive';
  enquiriesCount: number;
  moderationNote?: string | null;
  createdAt?: string;
}

export interface MarketplaceEnquiryRecord {
  id: string;
  listingId: string;
  listingCode: string;
  listingLabel: string;
  riderName: string;
  riderPhone: string;
  message: string;
  status: 'NEW' | 'CONTACTED' | 'CLOSED';
  createdAt: string;
}

export interface SparePartListing {
  id: string;
  outletId?: string;
  outletType?: 'garage' | 'showroom';
  name: string;
  brand: string;
  category: string;
  compatibleModels: string[];
  price: number;
  stockStatus: string;
  stockQuantity?: number;
  isActive?: boolean;
  shopName: string;
  area: string;
  distanceKm?: number;
  imageUrl?: string;
}

export interface SparePartOrderRecord {
  id: string;
  code: string;
  status: 'HOLD_REQUESTED' | 'CONFIRMED' | 'DECLINED' | 'FULFILLED';
  totalInr: number;
  createdAt: string;
  outletId?: string;
  outletName?: string;
  riderName?: string;
  riderPhone?: string;
  items: Array<{
    id?: string;
    sparePartId?: string;
    partName: string;
    quantity: number;
    unitPriceInr: number;
    sparePart?: { name: string; brand: string; category: string };
  }>;
}

export interface SparePartCheckoutRecord {
  id: string;
  createdAt: string;
  orders: SparePartOrderRecord[];
}

export interface RefundRecord {
  id: string;
  refundId?: string | null;
  code?: string;
  sosRequestId: string;
  sosCode?: string;
  riderId: string;
  riderName: string;
  amount: number;
  reason: string;
  eligibility: string;
  status: RefundStatus;
  paymentRef: string;
  createdAt: string;
  requestedAt?: string;
  requestNote?: string;
  reviewedAt?: string;
  reviewerName?: string;
  reviewNote?: string;
  failureReason?: string;
}

export interface Complaint {
  id: string;
  code?: string;
  riderId: string;
  riderName: string;
  outletId: string;
  outletName: string;
  type: string;
  description: string;
  status: 'new' | 'open' | 'investigating' | 'resolved' | 'rejected';
  resolutionNote?: string;
  createdAt: string;
}

export interface SubscriptionInvoice {
  id: string;
  outletId: string;
  outletName: string;
  outletType: 'Garage' | 'Showroom Branch' | 'Extra Supervisor' | 'Spares Shop (Planned)' | 'Exchange Dealer (Planned)';
  planName: string;
  amount: number;
  cadence: 'Monthly' | 'Yearly';
  status: 'paid' | 'pending' | 'failed' | 'expiring';
  renewalDate: string;
  date: string;
}

export interface SubscriptionPlan {
  id: string;
  code: string;
  name: string;
  ownerType: 'GARAGE_BRANCH' | 'SHOWROOM_BRANCH' | 'EXTRA_SUPERVISOR';
  cadence: 'MONTHLY' | 'YEARLY';
  priceInr: number;
  isLaunch: boolean;
  isActive?: boolean;
  description?: string | null;
}

export interface SystemSettingRecord {
  id: string;
  key: string;
  value: string;
  description?: string | null;
  updatedAt?: string;
}

export interface AnnouncementRecord {
  id: string;
  title: string;
  body: string;
  targetRole?: string | null;
  active: boolean;
  createdAt?: string;
}

export interface AppNotification {
  id: string;
  targetRole: UserRole | 'all';
  title: string;
  message: string;
  type: 'sos' | 'booking' | 'spares' | 'refund' | 'reminder' | 'subscription' | 'complaint' | 'announcement';
  read: boolean;
  timestamp: string;
}

export interface SupportTicket {
  id: string;
  displayId?: string;
  riderName: string;
  subject: string;
  status: 'open' | 'in_progress' | 'resolved';
  messages: { sender: 'rider' | 'support'; text: string; time: string }[];
}

export interface AuditLog {
  id: string;
  actor: string;
  role: string;
  action: string;
  module: string;
  entity: string;
  previousValue: string;
  updatedValue: string;
  timestamp: string;
}

export interface AdminTeamMember {
  id: string;
  name: string;
  email: string;
  phone?: string;
  adminRole: string;
  active: boolean;
  permissions: string[];
}
