import type { AnnouncementKind, InquiryStatus, ServiceIconKey } from '../../src/shared/types';

export const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

export const ALLOWED_IMAGE_MIME_TYPES = new Map<string, string[]>([
  ['image/jpeg', ['jpg', 'jpeg']],
  ['image/png', ['png']],
  ['image/webp', ['webp']],
]);

const VALID_ICON_KEYS = new Set<ServiceIconKey>([
  'passport',
  'medical',
  'vehicle',
  'labor',
  'municipality',
  'government',
  'briefcase',
  'shield',
]);

const VALID_ANNOUNCEMENT_KINDS = new Set<AnnouncementKind>(['offer', 'notice']);
const VALID_INQUIRY_STATUSES = new Set<InquiryStatus>([
  'new',
  'in_progress',
  'completed',
  'cancelled',
]);

export function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

export function isValidHttpUrl(value: string): boolean {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateUsername(username: string): string | null {
  if (username.length < 3 || username.length > 32) {
    return 'اسم المستخدم يجب أن يكون بين 3 و 32 حرفاً.';
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(username)) {
    return 'اسم المستخدم يقبل أحرفاً إنجليزية وأرقاماً والرموز (._-) فقط.';
  }
  return null;
}

export function validateStrongPassword(password: string): string | null {
  if (password.length < 10 || password.length > 128) {
    return 'كلمة المرور يجب أن لا تقل عن 10 أحرف.';
  }
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  if (!(hasUpper && hasLower && hasDigit)) {
    return 'كلمة المرور يجب أن تحتوي على حرف كبير وحرف صغير ورقم على الأقل.';
  }
  return null;
}

export function validateSaudiOrIntlPhone(phone: string): string | null {
  const digits = phone.replace(/[\s\-()+]/g, '');
  if (!/^[0-9]{9,15}$/.test(digits)) {
    return 'يرجى إدخال رقم جوال صحيح (مثال: 0541813728).';
  }
  return null;
}

export function normalizeSlug(input: string, fallbackPrefix = 'service'): string {
  const ascii = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  if (ascii.length >= 2) return ascii;
  return `${fallbackPrefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export interface ValidatedServiceInput {
  title: string;
  subtitle: string;
  shortDescription: string;
  fullDescription: string;
  iconKey: ServiceIconKey;
  features: string[];
  imageMediaId: string | null;
  sortOrder: number;
  isActive: boolean;
}

export function validateServiceInput(
  body: Record<string, unknown>
): { data?: ValidatedServiceInput; error?: string } {
  const title = cleanText(body.title, 100);
  if (title.length < 2) {
    return { error: 'يرجى إدخال اسم الخدمة (حرفان على الأقل).' };
  }

  const shortDescription = cleanText(body.shortDescription, 280);
  if (shortDescription.length < 5) {
    return { error: 'يرجى إدخال وصف مختصر للخدمة (5 أحرف على الأقل).' };
  }

  const subtitle = cleanText(body.subtitle, 120);
  const fullDescription = cleanText(body.fullDescription, 1500) || shortDescription;

  const rawIcon = typeof body.iconKey === 'string' ? (body.iconKey as ServiceIconKey) : 'briefcase';
  const iconKey: ServiceIconKey = VALID_ICON_KEYS.has(rawIcon) ? rawIcon : 'briefcase';

  const rawFeatures = Array.isArray(body.features) ? body.features : [];
  const features = rawFeatures
    .map((f) => cleanText(f, 120))
    .filter((f) => f.length > 0)
    .slice(0, 10);

  const imageMediaId =
    typeof body.imageMediaId === 'string' && body.imageMediaId.trim().length > 0
      ? body.imageMediaId.trim().slice(0, 64)
      : null;

  const sortOrder =
    typeof body.sortOrder === 'number' && Number.isFinite(body.sortOrder)
      ? Math.max(0, Math.min(999, Math.trunc(body.sortOrder)))
      : 0;

  const isActive = body.isActive === undefined ? true : Boolean(body.isActive);

  return {
    data: {
      title,
      subtitle,
      shortDescription,
      fullDescription,
      iconKey,
      features,
      imageMediaId,
      sortOrder,
      isActive,
    },
  };
}

export interface ValidatedAnnouncementInput {
  title: string;
  body: string;
  badgeText: string;
  kind: AnnouncementKind;
  imageMediaId: string | null;
  publishedDate: string;
  sortOrder: number;
  isActive: boolean;
}

export function validateAnnouncementInput(
  body: Record<string, unknown>
): { data?: ValidatedAnnouncementInput; error?: string } {
  const title = cleanText(body.title, 120);
  if (title.length < 3) {
    return { error: 'يرجى إدخال عنوان الإعلان (3 أحرف على الأقل).' };
  }

  const textBody = cleanText(body.body, 1000);
  if (textBody.length < 5) {
    return { error: 'يرجى إدخال تفاصيل الإعلان (5 أحرف على الأقل).' };
  }

  const badgeText = cleanText(body.badgeText, 40);
  const rawKind = typeof body.kind === 'string' ? (body.kind as AnnouncementKind) : 'offer';
  const kind: AnnouncementKind = VALID_ANNOUNCEMENT_KINDS.has(rawKind) ? rawKind : 'offer';

  const imageMediaId =
    typeof body.imageMediaId === 'string' && body.imageMediaId.trim().length > 0
      ? body.imageMediaId.trim().slice(0, 64)
      : null;

  const rawDate = cleanText(body.publishedDate, 20);
  const publishedDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
    ? rawDate
    : new Date().toISOString().slice(0, 10);

  const sortOrder =
    typeof body.sortOrder === 'number' && Number.isFinite(body.sortOrder)
      ? Math.max(0, Math.min(999, Math.trunc(body.sortOrder)))
      : 0;

  const isActive = body.isActive === undefined ? true : Boolean(body.isActive);

  return {
    data: {
      title,
      body: textBody,
      badgeText,
      kind,
      imageMediaId,
      publishedDate,
      sortOrder,
      isActive,
    },
  };
}

export interface ValidatedInquiryInput {
  serviceId: string | null;
  serviceTitle: string;
  customerName: string;
  customerPhone: string;
  message: string;
  source: 'web' | 'whatsapp';
}

export function validateInquiryInput(
  body: Record<string, unknown>
): { data?: ValidatedInquiryInput; error?: string } {
  const customerName = cleanText(body.customerName, 80);
  if (customerName.length < 2) {
    return { error: 'يرجى إدخال الاسم الكامل.' };
  }

  const customerPhone = cleanText(body.customerPhone, 24);
  const phoneError = validateSaudiOrIntlPhone(customerPhone);
  if (phoneError) {
    return { error: phoneError };
  }

  const serviceTitle = cleanText(body.serviceTitle, 100) || 'استفسار عام';
  const serviceId =
    typeof body.serviceId === 'string' && body.serviceId.trim().length > 0
      ? body.serviceId.trim().slice(0, 64)
      : null;

  const message = cleanText(body.message, 800);
  const source = body.source === 'whatsapp' ? 'whatsapp' : 'web';

  return {
    data: {
      serviceId,
      serviceTitle,
      customerName,
      customerPhone,
      message,
      source,
    },
  };
}

export function isValidInquiryStatus(value: unknown): value is InquiryStatus {
  return typeof value === 'string' && VALID_INQUIRY_STATUSES.has(value as InquiryStatus);
}

export function parsePagination(url: URL, defaultLimit = 12, maxLimit = 50): {
  page: number;
  limit: number;
  offset: number;
} {
  const rawPage = Number.parseInt(url.searchParams.get('page') || '1', 10);
  const rawLimit = Number.parseInt(url.searchParams.get('limit') || String(defaultLimit), 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.min(rawPage, 500) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, maxLimit) : defaultLimit;
  return { page, limit, offset: (page - 1) * limit };
}

/**
 * Validates image MIME type, filename extension, byte size, and actual binary magic bytes.
 */
export function validateImageUpload(params: {
  filename: string;
  mimeType: string;
  bytes: Uint8Array;
}): { ok: true; ext: string; mimeType: string } | { ok: false; error: string } {
  const { filename, mimeType, bytes } = params;

  if (bytes.byteLength === 0) {
    return { ok: false, error: 'الملف المرفوع فارغ.' };
  }

  if (bytes.byteLength > MAX_IMAGE_SIZE_BYTES) {
    return { ok: false, error: 'حجم الصورة يتجاوز الحد الأقصى المسموح به (2 ميجابايت).' };
  }

  const normalizedMime = mimeType.toLowerCase().trim();
  const allowedExts = ALLOWED_IMAGE_MIME_TYPES.get(normalizedMime);
  if (!allowedExts) {
    return { ok: false, error: 'نوع الملف غير مدعوم. يُسمح فقط بصور JPG و PNG و WebP.' };
  }

  const ext = filename.includes('.') ? filename.split('.').pop()!.toLowerCase().trim() : '';
  if (!ext || !allowedExts.includes(ext)) {
    return { ok: false, error: 'امتداد الملف لا يطابق نوع الصورة المسموح به.' };
  }

  if (!matchesMagicBytes(normalizedMime, bytes)) {
    return { ok: false, error: 'محتوى الملف لا يطابق صيغة الصورة المحددة.' };
  }

  return { ok: true, ext: ext === 'jpeg' ? 'jpg' : ext, mimeType: normalizedMime };
}

export function matchesMagicBytes(mimeType: string, bytes: Uint8Array): boolean {
  if (bytes.byteLength < 12) return false;
  if (mimeType === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mimeType === 'image/webp') {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}
