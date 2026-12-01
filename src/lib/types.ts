/** "rescheduled": the doctor's side set another time (confirmed); "rejected": request declined. */
export type AppointmentStatus = 'pending' | 'approved' | 'rescheduled' | 'rejected' | 'cancelled' | 'completed';

export type Role = 'doctor' | 'mr' | 'receptionist';

export interface AdminUser {
  id: string;
  role: 'admin';
  name: string;
  email?: string;
  mustChangePassword?: boolean;
}

export type Permission =
  | 'dashboard'
  | 'users'
  | 'access'
  | 'appointments'
  | 'conferences'
  | 'banners'
  | 'billing'
  | 'tickets'
  | 'faqs'
  | 'content'
  | 'settings'
  | 'reports'
  | 'audit';

export interface AdminAccess {
  isSuper: boolean;
  roleName: string | null;
  permissions: Permission[];
}

export interface AdminRoleRow {
  id: string;
  name: string;
  description: string;
  permissions: Permission[];
  isSuper: boolean;
  isSystem: boolean;
  members: number;
}

export interface StaffRow {
  id: string;
  name: string;
  email: string;
  status: 'active' | 'inactive';
  role: { id: string | null; name: string; isSuper: boolean };
  permissions: Permission[];
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  isSelf: boolean;
}

export interface ReportResult {
  type: string;
  title: string;
  from: string;
  to: string;
  columns: { key: string; label: string }[];
  rows: Record<string, string | number | null>[];
  truncated: boolean;
}

/** A report in the catalogue; the panel also gets who it is for (15 Nov 2026). */
export interface ReportDef {
  type: string;
  title: string;
  audience?: 'doctor' | 'mr';
  panelOnly?: boolean;
}

export interface ReportFilters {
  reports: ReportDef[];
  companies: string[];
  mrs: Person[];
  doctors: Person[];
  specialties: string[];
  cities: string[];
  states?: string[];
}

/** Admin downloads shown in the panel before saving (SM summary, consultation report). */
export interface ExportReport {
  title: string;
  period: string;
  columns: { key: string; label: string }[];
  rows: Record<string, string | number | null>[];
  truncated?: boolean;
  total?: number;
  sheets?: { title: string; columns: { key: string; label: string }[]; rows: Record<string, string | number | null>[] }[];
}

export interface Person {
  id: string;
  name: string;
  mobile?: string;
  role?: string;
  /** Mio code (DR00012 / RC00003) where the API sends it. */
  code?: string | null;
}

/** Doctor ↔ receptionist link shown in the user list (active or pending). */
export interface UserLink {
  id: string;
  code: string | null;
  name: string;
  status: 'active' | 'pending';
}

export interface Dashboard {
  users: { doctor: number; mr: number; receptionist: number; inactive: number; deleted: number };
  newUsersLast7Days: number;
  appointmentsToday: Partial<Record<AppointmentStatus, number>>;
  upcomingNext7Days: number;
  openTickets: number;
  pendingAccessRequests: number;
  activeSubscriptions: number;
  revenueLast30Days: { paise: number; orders: number };
  appointmentTrend: { date: string; appointments: number }[];
}

export interface UserRow {
  id: string;
  role: Role;
  name: string;
  mobile?: string;
  email?: string;
  status: 'active' | 'inactive' | 'deleted';
  code?: string;
  detail?: string | null;
  onboarded: boolean;
  /** Doctors: their receptionists; receptionists: the doctors they are tagged to. */
  links?: UserLink[];
  lastLoginAt?: string;
  createdAt: string;
}

export interface UserDetail {
  user: UserRow & { onboarding: { profile: boolean; final: boolean } };
  profile: Record<string, unknown> | null;
  subscription: { plan: { name: string; period: string }; endsAt: string | null } | null;
  access: { id: string; status: string; permissions: string[]; with: Person | null }[];
  appointments: Record<string, number>;
}

export interface AccessRow {
  id: string;
  doctor: Person | null;
  receptionist: Person | null;
  status: 'pending' | 'active' | 'inactive';
  permissions: string[];
  requestedAt?: string;
  grantedAt?: string;
  updatedAt: string;
}

export interface Appointment {
  id: string;
  doctor: { id: string; name: string; specialty?: string; clinicName?: string };
  mr: Person | null;
  visitor: { name: string; company?: string; division?: string };
  startAt: string;
  date: string;
  timeLabel: string;
  status: AppointmentStatus;
  purpose?: string;
  createdBy?: string;
  cancel?: { role: string; reason?: string };
  can: { approve: boolean; reject: boolean; complete: boolean; reschedule: boolean; cancel: boolean };
}

export interface Conference {
  id: string;
  title: string;
  organizer?: string;
  startDate: string;
  endDate: string;
  venue?: string;
  city?: string;
  specialty?: string;
  logoUrl?: string;
  /** Set when the logo was uploaded (15 Nov 2026); `logoUrl` is then its address. */
  logoKey?: string;
  website?: string;
  description?: string;
  status: 'draft' | 'published' | 'cancelled';
  participants?: { planning: number; registered: number; more_info: number };
}

export interface Plan {
  id: string;
  code: string;
  role: Role;
  name: string;
  period: 'monthly' | 'quarterly' | 'yearly' | 'lifetime' | 'trial';
  pricePaise: number;
  mrpPaise: number | null;
  taxPercent: number;
  sacCode: string | null;
  durationDays: number | null;
  howToAvail: string[];
  features: string[];
  active: boolean;
  sort: number;
  activeSubscribers: number;
}

export interface Order {
  id: string;
  number: string;
  user: Person | null;
  plan: { code: string; name: string } | null;
  amountPaise: number;
  method: string;
  provider: string;
  status: 'created' | 'paid' | 'failed' | 'expired';
  failureReason?: string;
  paidAt?: string;
  createdAt: string;
}

export interface SubscriptionRow {
  id: string;
  user: Person | null;
  plan: { code: string; name: string; period: string };
  startsAt: string;
  endsAt: string | null;
  active: boolean;
}

export interface Ticket {
  id: string;
  number: string;
  category: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  role?: Role;
  user?: Person;
  assignedTo?: { id: string; name?: string } | null;
  replyCount: number;
  createdAt: string;
  replies?: { role: string; message: string; at: string; fromSupport: boolean }[];
}

export interface Faq {
  id: string;
  audience: 'all' | Role;
  question: string;
  answer: string;
  sort: number;
  active: boolean;
}

export interface ContentPage {
  key: string;
  title: string;
  effectiveDate: string;
  intro?: string;
  sections: { title: string; body?: string; points: string[] }[];
  version: number;
  updatedAt?: string;
}

export interface SupportSettings {
  topics: string[];
  whatsapp: string | null;
  emails: { mr: string; doctor: string; receptionist: string };
}

/** Mio Doctors' own social media pages, per app (30 Nov 2026). */
export interface SocialPages {
  whatsapp: string | null;
  youtube: string | null;
  linkedin: string | null;
  instagram: string | null;
  facebook: string | null;
}

export interface SocialSettings {
  mr: SocialPages;
  doctor: SocialPages;
}

export interface AuditRow {
  id: string;
  at: string;
  actor: { id?: string; name?: string; role?: string; contact?: string };
  action: string;
  module: string;
  entityType?: string;
  entityId?: string;
  before?: unknown;
  after?: unknown;
  ip?: string;
}

export type BannerTargeting = 'all' | 'state' | 'city' | 'multiple';
export type BannerStatus = 'draft' | 'active' | 'inactive';
export type BannerEffectiveStatus = BannerStatus | 'scheduled' | 'expired';
export type RedirectType = 'none' | 'internal' | 'external';

export interface Banner {
  id: string;
  title: string;
  description: string;
  imageKey: string;
  imageUrl: string | null;
  imageMissing: boolean;
  mobileImageKey: string | null;
  mobileImageUrl: string | null;
  mediaType: BannerMediaType;
  videoKey: string | null;
  videoUrl: string | null;
  videoMissing: boolean;
  specialties: string[];
  genders: Gender[];
  locationClasses: LocationClass[];
  showText: boolean;
  redirectType: RedirectType;
  redirectTarget: string | null;
  targeting: BannerTargeting;
  locations: { id: string; name: string; type: 'state' | 'city' | null; status: string }[];
  status: BannerStatus;
  effectiveStatus: BannerEffectiveStatus;
  startDate: string | null;
  endDate: string | null;
  priority: number;
  createdAt: string;
  updatedAt: string;
}

export type BannerMediaType = 'image' | 'video';
export type Gender = 'male' | 'female' | 'other';
export type LocationClass = 'Metro' | 'Non-Metro';

export interface BannerOptions {
  internalTargets: { key: string; label: string }[];
  specialties: string[];
  genders: Gender[];
  locationClasses: LocationClass[];
  states: { id: string; name: string; cities: { id: string; name: string }[] }[];
}

export interface UploadedVideo {
  key: string;
  url: string;
  bytes: number;
}

export interface RecoveryRequest {
  id: string;
  role: Role;
  oldMobile: string;
  newMobile: string;
  code: string | null;
  name: string | null;
  note: string | null;
  account: { id: string; name: string; mobile: string | null; status: string } | null;
  codeMatches: boolean;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string | null;
  reviewedBy: { id: string; name: string } | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface LocationRow {
  id: string;
  name: string;
  code: string | null;
  type: 'country' | 'state' | 'city';
  parentId: string | null;
  parentName: string | null;
  aliases: string[];
  status: 'active' | 'inactive';
}

export interface UploadedImage {
  key: string;
  url: string;
  width: number;
  height: number;
  bytes: number;
}
