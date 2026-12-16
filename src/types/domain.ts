export enum UserRole {
  PUBLIC = 'public',
  VOLUNTEER = 'volunteer',
  NGO = 'ngo',
  ADMIN = 'admin',
}

export enum DisasterType {
  FLOOD = 'Flood',
  CYCLONE = 'Cyclone',
  EARTHQUAKE = 'Earthquake',
  LANDSLIDE = 'Landslide',
  FIRE = 'Fire',
  OTHER = 'Other',
}

export enum SeverityLevel {
  CRITICAL = 'Critical',
  HIGH = 'High',
  MEDIUM = 'Medium',
  LOW = 'Low',
}

export enum ReportStatus {
  PENDING = 'Pending',
  UNDER_REVIEW = 'Under Review',
  VERIFIED = 'Verified',
  REJECTED = 'Rejected',
  RESOLVED = 'Resolved',
}

export enum ResourceCategory {
  FOOD_PACKETS = 'Food packets',
  DRINKING_WATER = 'Drinking water',
  MEDICINES = 'Medicines',
  CLOTHES = 'Clothes',
  BLANKETS = 'Blankets',
  MEDICAL_KITS = 'Medical kits',
  RESCUE_EQUIPMENT = 'Rescue equipment',
  SHELTER_MATERIALS = 'Shelter materials',
}

export enum TaskStatus {
  AVAILABLE = 'Available',
  ASSIGNED = 'Assigned',
  ACCEPTED = 'Accepted',
  IN_PROGRESS = 'In Progress',
  COMPLETED = 'Completed',
  CANCELLED = 'Cancelled',
}

export enum DeliveryStatus {
  PENDING = 'Pending',
  ASSIGNED = 'Assigned',
  IN_TRANSIT = 'In Transit',
  DELIVERED = 'Delivered',
  COMPLETED = 'Completed',
}

export type AvailabilityStatus = 'Available' | 'On Mission' | 'Unavailable';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  organizationName?: string;
  skills?: string[];
  availability?: AvailabilityStatus;
  currentLat?: number;
  currentLng?: number;
  isDemo: boolean;
  createdBy: string;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DisasterReport {
  id: string;
  reportCode: string;
  title: string;
  disasterType: DisasterType;
  description: string;
  affectedLocation: string;
  state: string;
  district: string;
  villageTown: string;
  latitude: number;
  longitude: number;
  affectedPeople: number;
  severity: SeverityLevel;
  requiredCategory: ResourceCategory;
  requiredQuantity: number;
  allocatedQuantity: number;
  deliveredQuantity: number;
  photoUrl?: string;
  status: ReportStatus;
  isDuplicateOf?: string;
  clientReportId?: string;
  isDemo: boolean;
  createdBy: string;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReportVerification {
  id: string;
  reportId: string;
  duplicateReportId?: string;
  similarityScore: number;
  locationComparison: string;
  conflictSummary: string;
  missingInfoFlags: string[];
  suggestedAction: 'Verify' | 'Mark Duplicate' | 'Request More Info' | 'Reject';
  aiReasoning: string;
  decision: 'Verified' | 'Rejected' | 'Under Review' | 'Duplicate Linked';
  adminNotes: string;
  reviewedBy: string;
  isDemo: boolean;
  createdAt?: unknown;
}

export interface AIVerificationAnalysis {
  duplicateReportId: string;
  duplicateReportCode: string;
  similarityScore: number;
  locationComparison: string;
  conflictSummary: string;
  missingInfoFlags: string[];
  suggestedCategory: string;
  suggestedAction: 'Verify' | 'Mark Duplicate' | 'Request More Info' | 'Reject';
  aiReasoning: string;
}

export interface ReliefResource {
  id: string;
  name: string;
  category: ResourceCategory;
  availableQuantity: number;
  totalQuantity: number;
  unit: string;
  donorOrg: string;
  ownerUid: string;
  storageLocation: string;
  storageLat: number;
  storageLng: number;
  expiryDate?: string;
  description: string;
  isDemo: boolean;
  createdBy: string;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ResourceAllocation {
  id: string;
  reportId: string;
  reportTitle: string;
  villageTown: string;
  resourceId: string;
  resourceName: string;
  category: string;
  donorUid: string;
  donorOrg: string;
  requiredQuantity: number;
  suggestedQuantity: number;
  allocatedQuantity: number;
  remainingShortage: number;
  priorityReason: string;
  status: 'Pending Approval' | 'Approved' | 'Rejected' | 'Dispatched' | 'Completed';
  approvedBy: string;
  isDemo: boolean;
  createdBy: string;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AllocationRecommendation {
  reportId: string;
  reportCode: string;
  reportTitle: string;
  villageTown: string;
  severity: SeverityLevel;
  affectedPeople: number;
  latitude: number;
  longitude: number;
  category: ResourceCategory;
  outstandingNeed: number;
  resourceId: string;
  resourceName: string;
  donorUid: string;
  donorOrg: string;
  availableStock: number;
  suggestedQuantity: number;
  remainingShortage: number;
  distanceKm: number;
  expiryDate?: string;
  priorityScore: number;
  priorityReason: string;
}

export interface VolunteerTask {
  id: string;
  title: string;
  description: string;
  reportId?: string;
  allocationId?: string;
  deliveryId?: string;
  locationName: string;
  latitude: number;
  longitude: number;
  requiredSkills: string[];
  priority: SeverityLevel;
  assignedTo: string;
  assignedToName: string;
  status: TaskStatus;
  progressNotes: string;
  isDemo: boolean;
  createdBy: string;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DeliveryRecord {
  id: string;
  allocationId: string;
  reportId: string;
  resourceId: string;
  resourceCategory: string;
  resourceName: string;
  quantityDispatched: number;
  quantityDelivered: number;
  destination: string;
  latitude: number;
  longitude: number;
  assignedVolunteerId: string;
  assignedVolunteerName: string;
  dispatchDate: string;
  status: DeliveryStatus;
  confirmationNote: string;
  isDemo: boolean;
  createdBy: string;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppNotification {
  id: string;
  recipientUid: string;
  title: string;
  message: string;
  type: 'report' | 'verification' | 'task' | 'allocation' | 'delivery' | 'critical';
  linkPath: string;
  read: boolean;
  isDemo: boolean;
  createdBy: string;
  createdAt?: unknown;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  actorUid: string;
  actorRole: string;
  isDemo: boolean;
  createdAt?: unknown;
}

export type OfflineSyncStatus =
  | 'Saved Offline'
  | 'Waiting to Sync'
  | 'Syncing'
  | 'Successfully Synced'
  | 'Sync Failed';

export interface OfflineReportPayload {
  clientReportId: string;
  title: string;
  disasterType: DisasterType;
  description: string;
  affectedLocation: string;
  state: string;
  district: string;
  villageTown: string;
  latitude: number;
  longitude: number;
  affectedPeople: number;
  severity: SeverityLevel;
  requiredCategory: ResourceCategory;
  requiredQuantity: number;
  contactInfo: string;
  photoDataUrl?: string;
  createdBy: string;
  syncStatus: OfflineSyncStatus;
  errorMessage?: string;
  createdAtIso: string;
  retryCount: number;
}
