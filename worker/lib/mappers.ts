import type {
  AnnouncementItem,
  AnnouncementKind,
  InquiryItem,
  InquiryStatus,
  MediaRecord,
  ServiceIconKey,
  ServiceItem,
  SiteSettings,
} from '../../src/shared/types';

export interface ServiceRow {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  short_description: string;
  full_description: string;
  icon_key: string;
  features_json: string;
  image_media_id: string | null;
  sort_order: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  badge_text: string;
  kind: string;
  image_media_id: string | null;
  published_date: string;
  sort_order: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface InquiryRow {
  id: string;
  service_id: string | null;
  service_title: string;
  customer_name: string;
  customer_phone: string;
  message: string;
  source: string;
  status: string;
  admin_notes: string;
  created_at: string;
  updated_at: string;
}

export interface MediaRow {
  id: string;
  object_key: string;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  visibility: string;
  created_at: string;
}

export const DEFAULT_SETTINGS: SiteSettings = {
  office_name: 'مكتب الأمل للخدمات العامة',
  hero_tagline: 'نتشرف بخدمتكم أصدقائي الكرام',
  footer_motto: 'خدمتكم شرف لنا',
  about_summary:
    'مكتب الأمل للخدمات العامة هو وجهتكم الموثوقة لإنجاز معاملاتكم الحكومية والخاصة بكل سهولة ويسر، ونفخر بتقديم خدمات احترافية بجودة عالية واهتمام بأدق التفاصيل.',
  about_goal: 'هدفنا راحتكم وتوفير وقتكم',
  phone_display: '0541813728',
  whatsapp_number: '966541813728',
  working_hours: 'من 5:00 مساءً إلى 10:00 مساءً',
  working_days: 'جميع أيام الأسبوع',
  address_line_1: 'الرياض - الصناعية القديمة العنوز',
  address_line_2: 'شارع الأمير محمد بن سعود - تقاطع شارع المطاعم المنادي',
  address_line_3: 'بجانب مطعم حطب الريف',
  maps_url:
    'https://maps.google.com/?q=الرياض+الصناعية+القديمة+العنوز+شارع+الأمير+محمد+بن+سعود',
};

export function mapServiceRow(row: ServiceRow): ServiceItem {
  let features: string[] = [];
  try {
    const parsed = JSON.parse(row.features_json);
    if (Array.isArray(parsed)) {
      features = parsed.filter((item): item is string => typeof item === 'string');
    }
  } catch {
    features = [];
  }

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    shortDescription: row.short_description,
    fullDescription: row.full_description,
    iconKey: (row.icon_key as ServiceIconKey) || 'briefcase',
    features,
    imageMediaId: row.image_media_id,
    imageUrl: row.image_media_id ? `/api/media/${row.image_media_id}` : null,
    sortOrder: row.sort_order,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapAnnouncementRow(row: AnnouncementRow): AnnouncementItem {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    badgeText: row.badge_text,
    kind: (row.kind === 'notice' ? 'notice' : 'offer') as AnnouncementKind,
    imageMediaId: row.image_media_id,
    imageUrl: row.image_media_id ? `/api/media/${row.image_media_id}` : null,
    publishedDate: row.published_date,
    sortOrder: row.sort_order,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapInquiryRow(row: InquiryRow): InquiryItem {
  return {
    id: row.id,
    serviceId: row.service_id,
    serviceTitle: row.service_title,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    message: row.message,
    source: row.source === 'whatsapp' ? 'whatsapp' : 'web',
    status: (row.status as InquiryStatus) || 'new',
    adminNotes: row.admin_notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapMediaRow(row: MediaRow): MediaRecord {
  return {
    id: row.id,
    objectKey: row.object_key,
    originalFilename: row.original_filename,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    visibility: row.visibility === 'private' ? 'private' : 'public',
    url: `/api/media/${row.id}`,
    createdAt: row.created_at,
  };
}

export function mapSettingsRows(
  rows: Array<{ setting_key: string; setting_value: string }>
): SiteSettings {
  const merged: Record<string, string> = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (row.setting_key in DEFAULT_SETTINGS) {
      merged[row.setting_key] = row.setting_value;
    }
  }
  return merged as unknown as SiteSettings;
}
