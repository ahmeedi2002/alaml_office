import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createLocalCloudflareEnv } from '../dev/local-cf-env';
import worker from './index';
import type { Env } from './types';

const VALID_PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
]);

async function callWorker(
  env: Env,
  urlPath: string,
  init: RequestInit & { cookie?: string; csrf?: boolean } = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.cookie) {
    headers.set('Cookie', init.cookie);
  }
  const method = (init.method || 'GET').toUpperCase();
  if (init.csrf !== false && method !== 'GET' && method !== 'HEAD') {
    headers.set('X-Requested-With', 'XMLHttpRequest');
    headers.set('Origin', 'https://al-amal.example.com');
  }
  const req = new Request(`https://al-amal.example.com${urlPath}`, {
    ...init,
    method,
    headers,
  });
  return worker.fetch!(
    req as unknown as Parameters<NonNullable<typeof worker.fetch>>[0],
    env,
    {} as ExecutionContext
  );
}

function extractCookiePair(res: Response): string {
  const setCookie = res.headers.get('set-cookie') || '';
  return setCookie.split(';')[0] || '';
}

test('D1 migration 0001_init.sql is repeatable and seeds 6 active services without default admins', async () => {
  const { env } = createLocalCloudflareEnv();
  // Apply migration a second time to verify idempotency
  const sql = fs.readFileSync(path.resolve(process.cwd(), 'migrations/0001_init.sql'), 'utf8');
  (env.DB as unknown as { exec: (s: string) => void }).exec(sql);

  const bootstrapRes = await callWorker(env, '/api/public/bootstrap');
  assert.equal(bootstrapRes.status, 200);
  const bootstrap = (await bootstrapRes.json()) as {
    services: Array<{ id: string }>;
    announcements: Array<{ id: string }>;
    settings: { office_name: string };
  };
  assert.equal(bootstrap.services.length, 6);
  assert.equal(bootstrap.announcements.length, 4);
  assert.equal(bootstrap.settings.office_name, 'مكتب الأمل للخدمات العامة');

  const statusRes = await callWorker(env, '/api/auth/status');
  const status = (await statusRes.json()) as { initialized: boolean; authenticated: boolean };
  assert.equal(status.initialized, false);
  assert.equal(status.authenticated, false);
});

test('Full end-to-end API lifecycle: auth, RBAC, inquiries pagination, CRUD, and R2 upload/privacy/cleanup', async () => {
  const { env, r2 } = createLocalCloudflareEnv({ COOKIE_SAMESITE: 'Lax' });

  // 1. Unauthenticated admin access must return 401
  const unauthDash = await callWorker(env, '/api/admin/dashboard');
  assert.equal(unauthDash.status, 401);

  // 2. Public inquiry creation works and validates inputs
  const inqRes = await callWorker(env, '/api/inquiries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      serviceId: 'srv-vehicle-insurance',
      serviceTitle: 'تأمين المركبات',
      customerName: 'فهد الشمري',
      customerPhone: '0551234567',
      message: 'تأمين شامل سيارة 2025',
      source: 'whatsapp',
    }),
  });
  assert.equal(inqRes.status, 201);

  // 3. Initial admin setup works once and locks permanently afterward
  const setupRes = await callWorker(env, '/api/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'admin',
      displayName: 'أحمد بامخشب',
      role: 'مدير المكتب',
      password: 'AlAmalPassword2026',
    }),
  });
  assert.equal(setupRes.status, 201);
  const setCookieHeader = setupRes.headers.get('set-cookie') || '';
  assert.match(setCookieHeader, /HttpOnly/);
  assert.match(setCookieHeader, /Secure/);
  assert.match(setCookieHeader, /SameSite=Lax/);
  const adminCookie = extractCookiePair(setupRes);

  // Second setup attempt must be blocked (409)
  const repeatSetup = await callWorker(env, '/api/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'hacker',
      displayName: 'Test',
      role: 'Admin',
      password: 'AnotherPassword2026',
    }),
  });
  assert.equal(repeatSetup.status, 409);

  // 4. Upload public image and private image to R2
  const publicForm = new FormData();
  publicForm.append('file', new File([VALID_PNG_BYTES], 'service.png', { type: 'image/png' }));
  publicForm.append('visibility', 'public');

  const uploadPublicRes = await callWorker(env, '/api/admin/media', {
    method: 'POST',
    cookie: adminCookie,
    body: publicForm,
  });
  assert.equal(uploadPublicRes.status, 201);
  const uploadedPublic = (await uploadPublicRes.json()) as {
    media: { id: string; objectKey: string; url: string };
  };
  assert.equal(r2.has(uploadedPublic.media.objectKey), true);

  // Public media is retrievable without auth and supports ETag 304
  const getPublicMedia = await callWorker(env, uploadedPublic.media.url);
  assert.equal(getPublicMedia.status, 200);
  const etag = getPublicMedia.headers.get('etag');
  assert.ok(etag);
  const cachedMedia = await callWorker(env, uploadedPublic.media.url, {
    headers: { 'If-None-Match': etag! },
  });
  assert.equal(cachedMedia.status, 304);

  // Private media is blocked for unauthenticated visitors (403) and accessible to admin (200)
  const privateForm = new FormData();
  privateForm.append('file', new File([VALID_PNG_BYTES], 'secret.png', { type: 'image/png' }));
  privateForm.append('visibility', 'private');
  const uploadPrivateRes = await callWorker(env, '/api/admin/media', {
    method: 'POST',
    cookie: adminCookie,
    body: privateForm,
  });
  assert.equal(uploadPrivateRes.status, 201);
  const uploadedPrivate = (await uploadPrivateRes.json()) as { media: { id: string; url: string } };

  const publicAttemptPrivate = await callWorker(env, uploadedPrivate.media.url);
  assert.equal(publicAttemptPrivate.status, 403);
  const adminAttemptPrivate = await callWorker(env, uploadedPrivate.media.url, {
    cookie: adminCookie,
  });
  assert.equal(adminAttemptPrivate.status, 200);

  // 5. Create service referencing uploaded R2 image, then delete service and confirm R2 cleanup
  const createSvcRes = await callWorker(env, '/api/admin/services', {
    method: 'POST',
    cookie: adminCookie,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'خدمات المرور',
      subtitle: 'تجديد الاستمارات ونقل الملكية',
      shortDescription: 'إنجاز جميع معاملات المرور بأسرع وقت.',
      iconKey: 'vehicle',
      features: ['تجديد الاستمارة', 'إصدار اللوحات'],
      imageMediaId: uploadedPublic.media.id,
      isActive: true,
    }),
  });
  assert.equal(createSvcRes.status, 201);
  const createdSvc = (await createSvcRes.json()) as { service: { id: string } };

  // Toggle active state
  const toggleRes = await callWorker(env, `/api/admin/services/${createdSvc.service.id}/toggle`, {
    method: 'PATCH',
    cookie: adminCookie,
  });
  assert.equal(toggleRes.status, 200);
  const toggled = (await toggleRes.json()) as { service: { isActive: boolean } };
  assert.equal(toggled.service.isActive, false);

  // Delete service -> orphaned R2 image must be safely deleted
  const deleteSvcRes = await callWorker(env, `/api/admin/services/${createdSvc.service.id}`, {
    method: 'DELETE',
    cookie: adminCookie,
  });
  assert.equal(deleteSvcRes.status, 200);
  assert.equal(r2.has(uploadedPublic.media.objectKey), false);

  // 6. Paginated inquiries listing and status update
  const listInqRes = await callWorker(env, '/api/admin/inquiries?page=1&limit=5&status=new', {
    cookie: adminCookie,
  });
  assert.equal(listInqRes.status, 200);
  const listInq = (await listInqRes.json()) as { items: Array<{ id: string }>; total: number };
  assert.equal(listInq.total, 1);

  const patchInqRes = await callWorker(env, `/api/admin/inquiries/${listInq.items[0].id}`, {
    method: 'PATCH',
    cookie: adminCookie,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'completed', adminNotes: 'تم التواصل وإصدار الوثيقة' }),
  });
  assert.equal(patchInqRes.status, 200);

  // 7. Logout invalidates session
  const logoutRes = await callWorker(env, '/api/auth/logout', {
    method: 'POST',
    cookie: adminCookie,
  });
  assert.equal(logoutRes.status, 200);

  const postLogoutDash = await callWorker(env, '/api/admin/dashboard', { cookie: adminCookie });
  assert.equal(postLogoutDash.status, 401);

  // 8. Re-login with valid credentials succeeds
  const loginRes = await callWorker(env, '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'AlAmalPassword2026' }),
  });
  assert.equal(loginRes.status, 200);
});
