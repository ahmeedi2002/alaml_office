import type { PublicBootstrapResponse } from '../../src/shared/types';
import type { Env } from '../types';
import { errorResponse, jsonResponse, parseJsonBody, securityHeaders } from '../lib/http';
import {
  mapAnnouncementRow,
  mapServiceRow,
  mapSettingsRows,
  type AnnouncementRow,
  type ServiceRow,
} from '../lib/mappers';
import { checkRateLimit } from '../lib/rateLimit';
import { verifyMutationCsrf } from '../lib/security';
import { validateInquiryInput } from '../lib/validation';
import { getAuthenticatedAdmin } from './auth';

function publicCacheHeader(env: Env): string {
  const parsed = Number.parseInt(env.PUBLIC_CACHE_MAX_AGE || '60', 10);
  const maxAge = Number.isFinite(parsed) && parsed >= 0 ? Math.min(parsed, 3600) : 60;
  return `public, max-age=${maxAge}, stale-while-revalidate=${maxAge * 2}`;
}

/**
 * Free-tier optimization: fetches all public landing page data in ONE D1 batch call.
 */
export async function handlePublicBootstrap(_request: Request, env: Env): Promise<Response> {
  const [servicesRes, announcementsRes, settingsRes] = await env.DB.batch([
    env.DB.prepare(
      `SELECT id, slug, title, subtitle, short_description, full_description, icon_key,
              features_json, image_media_id, sort_order, is_active, created_at, updated_at
       FROM services
       WHERE is_active = 1
       ORDER BY sort_order ASC, created_at ASC
       LIMIT 50`
    ),
    env.DB.prepare(
      `SELECT id, title, body, badge_text, kind, image_media_id, published_date,
              sort_order, is_active, created_at, updated_at
       FROM announcements
       WHERE is_active = 1
       ORDER BY sort_order ASC, published_date DESC
       LIMIT 30`
    ),
    env.DB.prepare('SELECT setting_key, setting_value FROM site_settings'),
  ]);

  const payload: PublicBootstrapResponse = {
    services: ((servicesRes.results as unknown as ServiceRow[]) || []).map(mapServiceRow),
    announcements: ((announcementsRes.results as unknown as AnnouncementRow[]) || []).map(
      mapAnnouncementRow
    ),
    settings: mapSettingsRows(
      (settingsRes.results as unknown as Array<{ setting_key: string; setting_value: string }>) ||
        []
    ),
  };

  return jsonResponse(payload, {
    headers: {
      'Cache-Control': publicCacheHeader(env),
    },
  });
}

export async function handlePublicServices(_request: Request, env: Env): Promise<Response> {
  const res = await env.DB.prepare(
    `SELECT id, slug, title, subtitle, short_description, full_description, icon_key,
            features_json, image_media_id, sort_order, is_active, created_at, updated_at
     FROM services
     WHERE is_active = 1
     ORDER BY sort_order ASC, created_at ASC
     LIMIT 50`
  ).all<ServiceRow>();

  return jsonResponse(
    { services: (res.results || []).map(mapServiceRow) },
    { headers: { 'Cache-Control': publicCacheHeader(env) } }
  );
}

export async function handlePublicServiceBySlugOrId(
  slugOrId: string,
  env: Env
): Promise<Response> {
  const row = await env.DB.prepare(
    `SELECT id, slug, title, subtitle, short_description, full_description, icon_key,
            features_json, image_media_id, sort_order, is_active, created_at, updated_at
     FROM services
     WHERE (id = ?1 OR slug = ?1) AND is_active = 1
     LIMIT 1`
  )
    .bind(slugOrId)
    .first<ServiceRow>();

  if (!row) {
    return errorResponse('الخدمة المطلوبة غير موجودة.', 404);
  }

  return jsonResponse(
    { service: mapServiceRow(row) },
    { headers: { 'Cache-Control': publicCacheHeader(env) } }
  );
}

export async function handlePublicAnnouncements(_request: Request, env: Env): Promise<Response> {
  const res = await env.DB.prepare(
    `SELECT id, title, body, badge_text, kind, image_media_id, published_date,
            sort_order, is_active, created_at, updated_at
     FROM announcements
     WHERE is_active = 1
     ORDER BY sort_order ASC, published_date DESC
     LIMIT 30`
  ).all<AnnouncementRow>();

  return jsonResponse(
    { announcements: (res.results || []).map(mapAnnouncementRow) },
    { headers: { 'Cache-Control': publicCacheHeader(env) } }
  );
}

export async function handleCreateInquiry(request: Request, env: Env): Promise<Response> {
  const csrfError = verifyMutationCsrf(request, env);
  if (csrfError) {
    return errorResponse(csrfError, 403, { code: 'CSRF_FAILED' });
  }

  const rate = await checkRateLimit(request, env, 'public_inquiry', 10, 600);
  if (!rate.allowed) {
    return errorResponse(
      'تم إرسال عدة طلبات خلال وقت قصير. يرجى المحاولة بعد دقائق.',
      429,
      { code: 'RATE_LIMITED' },
      { 'Retry-After': String(rate.retryAfterSeconds) }
    );
  }

  const parsed = await parseJsonBody(request, 16 * 1024);
  if (parsed.error || !parsed.body) {
    return errorResponse(parsed.error || 'بيانات غير صالحة.', 400);
  }

  const validated = validateInquiryInput(parsed.body);
  if (validated.error || !validated.data) {
    return errorResponse(validated.error || 'يرجى التحقق من الحقول المطلوبة.', 400);
  }

  const data = validated.data;
  let verifiedServiceId: string | null = null;
  let serviceTitle = data.serviceTitle;

  if (data.serviceId) {
    const svc = await env.DB.prepare(
      'SELECT id, title FROM services WHERE id = ?1 AND is_active = 1 LIMIT 1'
    )
      .bind(data.serviceId)
      .first<{ id: string; title: string }>();
    if (svc) {
      verifiedServiceId = svc.id;
      serviceTitle = svc.title;
    }
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO inquiries (
      id, service_id, service_title, customer_name, customer_phone, message, source, status, created_at, updated_at
    ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'new', ?8, ?8)`
  )
    .bind(
      id,
      verifiedServiceId,
      serviceTitle,
      data.customerName,
      data.customerPhone,
      data.message,
      data.source,
      createdAt
    )
    .run();

  return jsonResponse(
    {
      id,
      serviceTitle,
      createdAt,
      message: 'تم استلام طلبكم بنجاح وسيتواصل معكم فريق مكتب الأمل في أقرب وقت.',
    },
    { status: 201 }
  );
}

/**
 * Secure R2 media retrieval.
 * Checks D1 media_objects visibility first; private files require an authenticated admin session.
 */
export async function handleGetMedia(
  mediaId: string,
  request: Request,
  env: Env
): Promise<Response> {
  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(mediaId)) {
    return errorResponse('معرف الملف غير صالح.', 400);
  }

  const meta = await env.DB.prepare(
    `SELECT id, object_key, mime_type, size_bytes, visibility
     FROM media_objects WHERE id = ?1 LIMIT 1`
  )
    .bind(mediaId)
    .first<{
      id: string;
      object_key: string;
      mime_type: string;
      size_bytes: number;
      visibility: string;
    }>();

  if (!meta) {
    return errorResponse('الملف غير موجود.', 404);
  }

  if (meta.visibility !== 'public') {
    const admin = await getAuthenticatedAdmin(request, env);
    if (!admin) {
      return errorResponse('غير مصرح بالوصول إلى هذا الملف.', 403);
    }
  }

  const r2Obj = await env.IMAGES.get(meta.object_key);
  if (!r2Obj) {
    return errorResponse('تعذر العثور على الملف في التخزين.', 404);
  }

  const etag = r2Obj.httpEtag || `"${meta.id}"`;
  if (request.headers.get('if-none-match') === etag) {
    return new Response(null, {
      status: 304,
      headers: {
        ETag: etag,
        ...securityHeaders(),
      },
    });
  }

  const headers = new Headers({
    'Content-Type': meta.mime_type,
    'Content-Length': String(r2Obj.size ?? meta.size_bytes),
    ETag: etag,
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Cache-Control':
      meta.visibility === 'public'
        ? 'public, max-age=86400, immutable'
        : 'private, no-store',
    ...securityHeaders(),
  });

  return new Response(r2Obj.body, { status: 200, headers });
}
