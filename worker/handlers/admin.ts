import type { DashboardSummary, InquiryItem, PaginatedResponse } from '../../src/shared/types';
import type { Env } from '../types';
import { errorResponse, jsonResponse, parseJsonBody } from '../lib/http';
import {
  DEFAULT_SETTINGS,
  mapAnnouncementRow,
  mapInquiryRow,
  mapMediaRow,
  mapServiceRow,
  mapSettingsRows,
  type AnnouncementRow,
  type InquiryRow,
  type MediaRow,
  type ServiceRow,
} from '../lib/mappers';
import { checkRateLimit } from '../lib/rateLimit';
import {
  cleanText,
  isValidHttpUrl,
  isValidInquiryStatus,
  normalizeSlug,
  parsePagination,
  validateAnnouncementInput,
  validateImageUpload,
  validateServiceInput,
} from '../lib/validation';
import { requireAdmin } from './auth';

/**
 * Deletes an R2 object + D1 media_objects row ONLY if no service or announcement references it.
 */
async function deleteMediaIfOrphaned(mediaId: string | null, env: Env): Promise<void> {
  if (!mediaId) return;
  const [svcRef, annRef, mediaRow] = await env.DB.batch([
    env.DB.prepare('SELECT COUNT(*) AS count FROM services WHERE image_media_id = ?1').bind(
      mediaId
    ),
    env.DB.prepare('SELECT COUNT(*) AS count FROM announcements WHERE image_media_id = ?1').bind(
      mediaId
    ),
    env.DB.prepare('SELECT object_key FROM media_objects WHERE id = ?1 LIMIT 1').bind(mediaId),
  ]);

  const svcCount = ((svcRef.results?.[0] as { count?: number } | undefined)?.count ?? 0);
  const annCount = ((annRef.results?.[0] as { count?: number } | undefined)?.count ?? 0);
  const objectKey = (mediaRow.results?.[0] as { object_key?: string } | undefined)?.object_key;

  if (svcCount === 0 && annCount === 0 && objectKey) {
    await env.IMAGES.delete(objectKey);
    await env.DB.prepare('DELETE FROM media_objects WHERE id = ?1').bind(mediaId).run();
  }
}

export async function handleAdminDashboard(request: Request, env: Env): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const [svcCounts, annCounts, inqCounts, mediaCount, recentInquiries] = await env.DB.batch([
    env.DB.prepare(
      'SELECT COUNT(*) AS total, SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active FROM services'
    ),
    env.DB.prepare(
      'SELECT COUNT(*) AS total, SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active FROM announcements'
    ),
    env.DB.prepare(
      "SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) AS fresh FROM inquiries"
    ),
    env.DB.prepare('SELECT COUNT(*) AS total FROM media_objects'),
    env.DB.prepare(
      `SELECT id, service_id, service_title, customer_name, customer_phone, message,
              source, status, admin_notes, created_at, updated_at
       FROM inquiries
       ORDER BY created_at DESC
       LIMIT 6`
    ),
  ]);

  const s = (svcCounts.results?.[0] as { total?: number; active?: number }) || {};
  const a = (annCounts.results?.[0] as { total?: number; active?: number }) || {};
  const q = (inqCounts.results?.[0] as { total?: number; fresh?: number }) || {};
  const m = (mediaCount.results?.[0] as { total?: number }) || {};

  const payload: DashboardSummary = {
    counts: {
      services: Number(s.total || 0),
      activeServices: Number(s.active || 0),
      announcements: Number(a.total || 0),
      activeAnnouncements: Number(a.active || 0),
      inquiries: Number(q.total || 0),
      newInquiries: Number(q.fresh || 0),
      media: Number(m.total || 0),
    },
    recentInquiries: ((recentInquiries.results as unknown as InquiryRow[]) || []).map(
      mapInquiryRow
    ),
  };

  return jsonResponse(payload);
}

// =============================================================================
// Services CRUD
// =============================================================================

export async function handleAdminListServices(request: Request, env: Env): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const res = await env.DB.prepare(
    `SELECT id, slug, title, subtitle, short_description, full_description, icon_key,
            features_json, image_media_id, sort_order, is_active, created_at, updated_at
     FROM services
     ORDER BY sort_order ASC, created_at ASC
     LIMIT 100`
  ).all<ServiceRow>();

  return jsonResponse({ services: (res.results || []).map(mapServiceRow) });
}

export async function handleAdminCreateService(request: Request, env: Env): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const parsed = await parseJsonBody(request, 32 * 1024);
  if (parsed.error || !parsed.body) {
    return errorResponse(parsed.error || 'بيانات غير صالحة.', 400);
  }

  const validated = validateServiceInput(parsed.body);
  if (validated.error || !validated.data) {
    return errorResponse(validated.error || 'بيانات الخدمة غير مكتملة.', 400);
  }
  const data = validated.data;

  if (data.imageMediaId) {
    const exists = await env.DB.prepare('SELECT id FROM media_objects WHERE id = ?1 LIMIT 1')
      .bind(data.imageMediaId)
      .first();
    if (!exists) {
      return errorResponse('الصورة المحددة غير موجودة في التخزين.', 400);
    }
  }

  const id = `srv-${crypto.randomUUID().slice(0, 12)}`;
  const slug = `${normalizeSlug(data.title, 'service')}-${id.slice(-4)}`;
  const now = new Date().toISOString();

  const maxSortRow = await env.DB.prepare(
    'SELECT COALESCE(MAX(sort_order), 0) AS max_sort FROM services'
  ).first<{ max_sort: number }>();
  const sortOrder = data.sortOrder > 0 ? data.sortOrder : Number(maxSortRow?.max_sort ?? 0) + 1;

  await env.DB.prepare(
    `INSERT INTO services (
      id, slug, title, subtitle, short_description, full_description, icon_key,
      features_json, image_media_id, sort_order, is_active, created_at, updated_at
    ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?12)`
  )
    .bind(
      id,
      slug,
      data.title,
      data.subtitle,
      data.shortDescription,
      data.fullDescription,
      data.iconKey,
      JSON.stringify(data.features),
      data.imageMediaId,
      sortOrder,
      data.isActive ? 1 : 0,
      now
    )
    .run();

  const created = await env.DB.prepare('SELECT * FROM services WHERE id = ?1 LIMIT 1')
    .bind(id)
    .first<ServiceRow>();

  return jsonResponse({ service: created ? mapServiceRow(created) : null }, { status: 201 });
}

export async function handleAdminUpdateService(
  serviceId: string,
  request: Request,
  env: Env
): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const existing = await env.DB.prepare('SELECT * FROM services WHERE id = ?1 LIMIT 1')
    .bind(serviceId)
    .first<ServiceRow>();
  if (!existing) {
    return errorResponse('الخدمة غير موجودة.', 404);
  }

  const parsed = await parseJsonBody(request, 32 * 1024);
  if (parsed.error || !parsed.body) {
    return errorResponse(parsed.error || 'بيانات غير صالحة.', 400);
  }

  const validated = validateServiceInput(parsed.body);
  if (validated.error || !validated.data) {
    return errorResponse(validated.error || 'بيانات الخدمة غير صالحة.', 400);
  }
  const data = validated.data;

  if (data.imageMediaId && data.imageMediaId !== existing.image_media_id) {
    const exists = await env.DB.prepare('SELECT id FROM media_objects WHERE id = ?1 LIMIT 1')
      .bind(data.imageMediaId)
      .first();
    if (!exists) {
      return errorResponse('الصورة المحددة غير موجودة.', 400);
    }
  }

  const now = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE services
     SET title = ?1, subtitle = ?2, short_description = ?3, full_description = ?4,
         icon_key = ?5, features_json = ?6, image_media_id = ?7,
         sort_order = ?8, is_active = ?9, updated_at = ?10
     WHERE id = ?11`
  )
    .bind(
      data.title,
      data.subtitle,
      data.shortDescription,
      data.fullDescription,
      data.iconKey,
      JSON.stringify(data.features),
      data.imageMediaId,
      data.sortOrder || existing.sort_order,
      data.isActive ? 1 : 0,
      now,
      serviceId
    )
    .run();

  // Safely clean up previous R2 image if replaced or removed
  if (existing.image_media_id && existing.image_media_id !== data.imageMediaId) {
    await deleteMediaIfOrphaned(existing.image_media_id, env);
  }

  const updated = await env.DB.prepare('SELECT * FROM services WHERE id = ?1 LIMIT 1')
    .bind(serviceId)
    .first<ServiceRow>();

  return jsonResponse({ service: updated ? mapServiceRow(updated) : null });
}

export async function handleAdminToggleService(
  serviceId: string,
  request: Request,
  env: Env
): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const existing = await env.DB.prepare('SELECT is_active FROM services WHERE id = ?1 LIMIT 1')
    .bind(serviceId)
    .first<{ is_active: number }>();
  if (!existing) {
    return errorResponse('الخدمة غير موجودة.', 404);
  }

  const nextState = existing.is_active === 1 ? 0 : 1;
  const now = new Date().toISOString();
  await env.DB.prepare('UPDATE services SET is_active = ?1, updated_at = ?2 WHERE id = ?3')
    .bind(nextState, now, serviceId)
    .run();

  const updated = await env.DB.prepare('SELECT * FROM services WHERE id = ?1 LIMIT 1')
    .bind(serviceId)
    .first<ServiceRow>();

  return jsonResponse({ service: updated ? mapServiceRow(updated) : null });
}

export async function handleAdminDeleteService(
  serviceId: string,
  request: Request,
  env: Env
): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const existing = await env.DB.prepare('SELECT image_media_id FROM services WHERE id = ?1 LIMIT 1')
    .bind(serviceId)
    .first<{ image_media_id: string | null }>();
  if (!existing) {
    return errorResponse('الخدمة غير موجودة.', 404);
  }

  await env.DB.prepare('DELETE FROM services WHERE id = ?1').bind(serviceId).run();
  if (existing.image_media_id) {
    await deleteMediaIfOrphaned(existing.image_media_id, env);
  }

  return jsonResponse({ deleted: true, id: serviceId });
}

// =============================================================================
// Announcements CRUD
// =============================================================================

export async function handleAdminListAnnouncements(request: Request, env: Env): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const res = await env.DB.prepare(
    `SELECT id, title, body, badge_text, kind, image_media_id, published_date,
            sort_order, is_active, created_at, updated_at
     FROM announcements
     ORDER BY sort_order ASC, published_date DESC
     LIMIT 100`
  ).all<AnnouncementRow>();

  return jsonResponse({ announcements: (res.results || []).map(mapAnnouncementRow) });
}

export async function handleAdminCreateAnnouncement(request: Request, env: Env): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const parsed = await parseJsonBody(request, 24 * 1024);
  if (parsed.error || !parsed.body) {
    return errorResponse(parsed.error || 'بيانات غير صالحة.', 400);
  }

  const validated = validateAnnouncementInput(parsed.body);
  if (validated.error || !validated.data) {
    return errorResponse(validated.error || 'بيانات الإعلان غير مكتملة.', 400);
  }
  const data = validated.data;

  if (data.imageMediaId) {
    const exists = await env.DB.prepare('SELECT id FROM media_objects WHERE id = ?1 LIMIT 1')
      .bind(data.imageMediaId)
      .first();
    if (!exists) {
      return errorResponse('الصورة المحددة غير موجودة.', 400);
    }
  }

  const id = `ann-${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO announcements (
      id, title, body, badge_text, kind, image_media_id, published_date, sort_order, is_active, created_at, updated_at
    ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10)`
  )
    .bind(
      id,
      data.title,
      data.body,
      data.badgeText,
      data.kind,
      data.imageMediaId,
      data.publishedDate,
      data.sortOrder,
      data.isActive ? 1 : 0,
      now
    )
    .run();

  const created = await env.DB.prepare('SELECT * FROM announcements WHERE id = ?1 LIMIT 1')
    .bind(id)
    .first<AnnouncementRow>();

  return jsonResponse(
    { announcement: created ? mapAnnouncementRow(created) : null },
    { status: 201 }
  );
}

export async function handleAdminUpdateAnnouncement(
  annId: string,
  request: Request,
  env: Env
): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const existing = await env.DB.prepare('SELECT * FROM announcements WHERE id = ?1 LIMIT 1')
    .bind(annId)
    .first<AnnouncementRow>();
  if (!existing) {
    return errorResponse('الإعلان غير موجود.', 404);
  }

  const parsed = await parseJsonBody(request, 24 * 1024);
  if (parsed.error || !parsed.body) {
    return errorResponse(parsed.error || 'بيانات غير صالحة.', 400);
  }

  const validated = validateAnnouncementInput(parsed.body);
  if (validated.error || !validated.data) {
    return errorResponse(validated.error || 'بيانات الإعلان غير صالحة.', 400);
  }
  const data = validated.data;

  if (data.imageMediaId && data.imageMediaId !== existing.image_media_id) {
    const exists = await env.DB.prepare('SELECT id FROM media_objects WHERE id = ?1 LIMIT 1')
      .bind(data.imageMediaId)
      .first();
    if (!exists) {
      return errorResponse('الصورة المحددة غير موجودة.', 400);
    }
  }

  const now = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE announcements
     SET title = ?1, body = ?2, badge_text = ?3, kind = ?4, image_media_id = ?5,
         published_date = ?6, sort_order = ?7, is_active = ?8, updated_at = ?9
     WHERE id = ?10`
  )
    .bind(
      data.title,
      data.body,
      data.badgeText,
      data.kind,
      data.imageMediaId,
      data.publishedDate,
      data.sortOrder,
      data.isActive ? 1 : 0,
      now,
      annId
    )
    .run();

  if (existing.image_media_id && existing.image_media_id !== data.imageMediaId) {
    await deleteMediaIfOrphaned(existing.image_media_id, env);
  }

  const updated = await env.DB.prepare('SELECT * FROM announcements WHERE id = ?1 LIMIT 1')
    .bind(annId)
    .first<AnnouncementRow>();

  return jsonResponse({ announcement: updated ? mapAnnouncementRow(updated) : null });
}

export async function handleAdminDeleteAnnouncement(
  annId: string,
  request: Request,
  env: Env
): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const existing = await env.DB.prepare(
    'SELECT image_media_id FROM announcements WHERE id = ?1 LIMIT 1'
  )
    .bind(annId)
    .first<{ image_media_id: string | null }>();
  if (!existing) {
    return errorResponse('الإعلان غير موجود.', 404);
  }

  await env.DB.prepare('DELETE FROM announcements WHERE id = ?1').bind(annId).run();
  if (existing.image_media_id) {
    await deleteMediaIfOrphaned(existing.image_media_id, env);
  }

  return jsonResponse({ deleted: true, id: annId });
}

// =============================================================================
// Inquiries (Paginated & Filtered for Free-Tier Efficiency)
// =============================================================================

export async function handleAdminListInquiries(request: Request, env: Env): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const url = new URL(request.url);
  const { page, limit, offset } = parsePagination(url, 10, 50);
  const statusFilter = url.searchParams.get('status') || '';
  const query = cleanText(url.searchParams.get('q') || '', 80);

  const conditions: string[] = [];
  const bindings: unknown[] = [];

  if (statusFilter && statusFilter !== 'all' && isValidInquiryStatus(statusFilter)) {
    bindings.push(statusFilter);
    conditions.push(`status = ?${bindings.length}`);
  }

  if (query) {
    const likeTerm = `%${query}%`;
    bindings.push(likeTerm);
    const p1 = bindings.length;
    bindings.push(likeTerm);
    const p2 = bindings.length;
    bindings.push(likeTerm);
    const p3 = bindings.length;
    conditions.push(
      `(customer_name LIKE ?${p1} OR customer_phone LIKE ?${p2} OR service_title LIKE ?${p3})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limitParam = bindings.length + 1;
  const offsetParam = bindings.length + 2;

  const [countRes, rowsRes] = await env.DB.batch([
    env.DB.prepare(`SELECT COUNT(*) AS total FROM inquiries ${whereClause}`).bind(...bindings),
    env.DB.prepare(
      `SELECT id, service_id, service_title, customer_name, customer_phone, message,
              source, status, admin_notes, created_at, updated_at
       FROM inquiries
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT ?${limitParam} OFFSET ?${offsetParam}`
    ).bind(...bindings, limit, offset),
  ]);

  const total = Number((countRes.results?.[0] as { total?: number } | undefined)?.total || 0);
  const items = ((rowsRes.results as unknown as InquiryRow[]) || []).map(mapInquiryRow);

  const payload: PaginatedResponse<InquiryItem> = {
    items,
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };

  return jsonResponse(payload);
}

export async function handleAdminUpdateInquiry(
  inquiryId: string,
  request: Request,
  env: Env
): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const existing = await env.DB.prepare('SELECT id FROM inquiries WHERE id = ?1 LIMIT 1')
    .bind(inquiryId)
    .first();
  if (!existing) {
    return errorResponse('الطلب غير موجود.', 404);
  }

  const parsed = await parseJsonBody(request, 16 * 1024);
  if (parsed.error || !parsed.body) {
    return errorResponse(parsed.error || 'بيانات غير صالحة.', 400);
  }

  const status = parsed.body.status;
  if (!isValidInquiryStatus(status)) {
    return errorResponse('حالة الطلب غير صالحة.', 400);
  }
  const adminNotes = cleanText(parsed.body.adminNotes, 500);
  const now = new Date().toISOString();

  await env.DB.prepare(
    'UPDATE inquiries SET status = ?1, admin_notes = ?2, updated_at = ?3 WHERE id = ?4'
  )
    .bind(status, adminNotes, now, inquiryId)
    .run();

  const updated = await env.DB.prepare('SELECT * FROM inquiries WHERE id = ?1 LIMIT 1')
    .bind(inquiryId)
    .first<InquiryRow>();

  return jsonResponse({ inquiry: updated ? mapInquiryRow(updated) : null });
}

export async function handleAdminDeleteInquiry(
  inquiryId: string,
  request: Request,
  env: Env
): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const res = await env.DB.prepare('DELETE FROM inquiries WHERE id = ?1').bind(inquiryId).run();
  if (!res.meta || res.meta.changes === 0) {
    return errorResponse('الطلب غير موجود.', 404);
  }
  return jsonResponse({ deleted: true, id: inquiryId });
}

// =============================================================================
// Site Settings
// =============================================================================

export async function handleAdminGetSettings(request: Request, env: Env): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const res = await env.DB.prepare('SELECT setting_key, setting_value FROM site_settings').all<{
    setting_key: string;
    setting_value: string;
  }>();

  return jsonResponse({ settings: mapSettingsRows(res.results || []) });
}

export async function handleAdminUpdateSettings(request: Request, env: Env): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const parsed = await parseJsonBody(request, 24 * 1024);
  if (parsed.error || !parsed.body) {
    return errorResponse(parsed.error || 'بيانات غير صالحة.', 400);
  }

  const allowedKeys = Object.keys(DEFAULT_SETTINGS) as Array<keyof typeof DEFAULT_SETTINGS>;
  const now = new Date().toISOString();
  const statements: D1PreparedStatement[] = [];

  for (const key of allowedKeys) {
    if (parsed.body[key] === undefined) continue;
    const value = cleanText(parsed.body[key], key === 'about_summary' ? 1000 : 250);
    if (key === 'maps_url' && value && !isValidHttpUrl(value)) {
      return errorResponse('رابط الخريطة يجب أن يبدأ بـ https:// أو http://', 400);
    }
    statements.push(
      env.DB.prepare(
        `INSERT INTO site_settings (setting_key, setting_value, updated_at)
         VALUES (?1, ?2, ?3)
         ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = excluded.updated_at`
      ).bind(key, value, now)
    );
  }

  if (statements.length > 0) {
    await env.DB.batch(statements);
  }

  const res = await env.DB.prepare('SELECT setting_key, setting_value FROM site_settings').all<{
    setting_key: string;
    setting_value: string;
  }>();

  return jsonResponse({ settings: mapSettingsRows(res.results || []) });
}

// =============================================================================
// Cloudflare R2 Media Upload, Replacement & Safe Deletion
// =============================================================================

export async function handleAdminListMedia(request: Request, env: Env): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const url = new URL(request.url);
  const { page, limit, offset } = parsePagination(url, 20, 50);

  const [countRes, rowsRes] = await env.DB.batch([
    env.DB.prepare('SELECT COUNT(*) AS total FROM media_objects'),
    env.DB.prepare(
      `SELECT id, object_key, original_filename, mime_type, size_bytes, visibility, created_at
       FROM media_objects
       ORDER BY created_at DESC
       LIMIT ?1 OFFSET ?2`
    ).bind(limit, offset),
  ]);

  const total = Number((countRes.results?.[0] as { total?: number } | undefined)?.total || 0);
  return jsonResponse({
    items: ((rowsRes.results as unknown as MediaRow[]) || []).map(mapMediaRow),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
}

export async function handleAdminUploadMedia(request: Request, env: Env): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response || !auth.admin) return auth.response!;

  const rate = await checkRateLimit(request, env, 'admin_media_upload', 30, 600);
  if (!rate.allowed) {
    return errorResponse(
      'تم تجاوز حد رفع الصور المؤقت. يرجى المحاولة لاحقاً.',
      429,
      { code: 'RATE_LIMITED' },
      { 'Retry-After': String(rate.retryAfterSeconds) }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse('صيغة رفع الملف غير صالحة (multipart/form-data مطلوب).', 400);
  }

  const fileEntry = formData.get('file');
  if (!fileEntry || typeof fileEntry === 'string') {
    return errorResponse('يرجى اختيار ملف صورة للرفع.', 400);
  }

  const file = fileEntry as File;
  const visibilityRaw = formData.get('visibility');
  const visibility: 'public' | 'private' = visibilityRaw === 'private' ? 'private' : 'public';
  const replaceMediaId =
    typeof formData.get('replaceMediaId') === 'string'
      ? String(formData.get('replaceMediaId')).trim()
      : '';

  const bytes = new Uint8Array(await file.arrayBuffer());
  const validation = validateImageUpload({
    filename: file.name || 'upload.webp',
    mimeType: file.type || '',
    bytes,
  });

  if (!validation.ok) {
    return errorResponse(validation.error, 400, { code: 'INVALID_IMAGE' });
  }

  const mediaId = `med_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const objectKey = `media/${visibility}/${mediaId}.${validation.ext}`;
  const safeFilename = cleanText(file.name || `image.${validation.ext}`, 120);
  const now = new Date().toISOString();

  await env.IMAGES.put(objectKey, bytes, {
    httpMetadata: {
      contentType: validation.mimeType,
      cacheControl:
        visibility === 'public' ? 'public, max-age=86400, immutable' : 'private, no-store',
    },
    customMetadata: {
      mediaId,
      visibility,
      uploadedBy: auth.admin.id,
    },
  });

  try {
    await env.DB.prepare(
      `INSERT INTO media_objects (
        id, object_key, original_filename, mime_type, size_bytes, visibility, uploaded_by, created_at
      ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`
    )
      .bind(
        mediaId,
        objectKey,
        safeFilename,
        validation.mimeType,
        bytes.byteLength,
        visibility,
        auth.admin.id,
        now
      )
      .run();
  } catch (err) {
    // Roll back R2 object if D1 insert fails so no orphaned object remains
    await env.IMAGES.delete(objectKey).catch(() => {});
    throw err;
  }

  // Optional safe replacement when swapping an existing image
  if (replaceMediaId && replaceMediaId !== mediaId) {
    await deleteMediaIfOrphaned(replaceMediaId, env).catch(() => {});
  }

  return jsonResponse(
    {
      media: {
        id: mediaId,
        objectKey,
        originalFilename: safeFilename,
        mimeType: validation.mimeType,
        sizeBytes: bytes.byteLength,
        visibility,
        url: `/api/media/${mediaId}`,
        createdAt: now,
      },
    },
    { status: 201 }
  );
}

export async function handleAdminDeleteMedia(
  mediaId: string,
  request: Request,
  env: Env
): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const existing = await env.DB.prepare(
    'SELECT id, object_key FROM media_objects WHERE id = ?1 LIMIT 1'
  )
    .bind(mediaId)
    .first<{ id: string; object_key: string }>();

  if (!existing) {
    return errorResponse('الملف غير موجود.', 404);
  }

  // Clear references first, then delete D1 row and R2 object safely
  await env.DB.batch([
    env.DB.prepare('UPDATE services SET image_media_id = NULL WHERE image_media_id = ?1').bind(
      mediaId
    ),
    env.DB.prepare('UPDATE announcements SET image_media_id = NULL WHERE image_media_id = ?1').bind(
      mediaId
    ),
    env.DB.prepare('DELETE FROM media_objects WHERE id = ?1').bind(mediaId),
  ]);

  await env.IMAGES.delete(existing.object_key);

  return jsonResponse({ deleted: true, id: mediaId });
}
