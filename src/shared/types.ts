export type ServiceIconKey =
  | 'passport'
  | 'medical'
  | 'vehicle'
  | 'labor'
  | 'municipality'
  | 'government'
  | 'briefcase'
  | 'shield';

export interface ServiceItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  shortDescription: string;
  fullDescription: string;
  iconKey: ServiceIconKey;
  features: string[];
  imageMediaId: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AnnouncementKind = 'offer' | 'notice';

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  badgeText: string;
  kind: AnnouncementKind;
  imageMediaId: string | null;
  imageUrl: string | null;
  publishedDate: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type InquiryStatus = 'new' | 'in_progress' | 'completed' | 'cancelled';

export interface InquiryItem {
  id: string;
  serviceId: string | null;
  serviceTitle: string;
  customerName: string;
  customerPhone: string;
  message: string;
  source: 'web' | 'whatsapp';
  status: InquiryStatus;
  adminNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SiteSettings {
  office_name: string;
  hero_tagline: string;
  footer_motto: string;
  about_summary: string;
  about_goal: string;
  phone_display: string;
  whatsapp_number: string;
  working_hours: string;
  working_days: string;
  address_line_1: string;
  address_line_2: string;
  address_line_3: string;
  maps_url: string;
}

export interface MediaRecord {
  id: string;
  objectKey: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  visibility: 'public' | 'private';
  url: string;
  createdAt: string;
}

export interface AdminUser {
  id: string;
  username: string;
  displayName: string;
  role: string;
}

export interface AuthStatusResponse {
  initialized: boolean;
  requiresSetupToken: boolean;
  authenticated: boolean;
  admin: AdminUser | null;
}

export interface PublicBootstrapResponse {
  services: ServiceItem[];
  announcements: AnnouncementItem[];
  settings: SiteSettings;
}

export interface DashboardSummary {
  counts: {
    services: number;
    activeServices: number;
    announcements: number;
    activeAnnouncements: number;
    inquiries: number;
    newInquiries: number;
    media: number;
  };
  recentInquiries: InquiryItem[];
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
