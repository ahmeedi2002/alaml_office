import type { Env } from './types';
import { errorResponse, handleWorkerError, jsonResponse } from './lib/http';
import {
  handleAuthMe,
  handleAuthStatus,
  handleInitialAdminSetup,
  handleLogin,
  handleLogout,
} from './handlers/auth';
import {
  handleCreateInquiry,
  handleGetMedia,
  handlePublicAnnouncements,
  handlePublicBootstrap,
  handlePublicServiceBySlugOrId,
  handlePublicServices,
} from './handlers/public';
import {
  handleAdminCreateAnnouncement,
  handleAdminCreateService,
  handleAdminDashboard,
  handleAdminDeleteAnnouncement,
  handleAdminDeleteInquiry,
  handleAdminDeleteMedia,
  handleAdminDeleteService,
  handleAdminGetSettings,
  handleAdminListAnnouncements,
  handleAdminListInquiries,
  handleAdminListMedia,
  handleAdminListServices,
  handleAdminToggleService,
  handleAdminUpdateAnnouncement,
  handleAdminUpdateInquiry,
  handleAdminUpdateService,
  handleAdminUpdateSettings,
  handleAdminUploadMedia,
} from './handlers/admin';

async function routeApiRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();

  // Health probe
  if (path === '/api/health' && method === 'GET') {
    return jsonResponse({ ok: true, runtime: 'cloudflare-workers' });
  }

  // Public routes
  if (path === '/api/public/bootstrap' && method === 'GET') {
    return handlePublicBootstrap(request, env);
  }
  if (path === '/api/public/services' && method === 'GET') {
    return handlePublicServices(request, env);
  }
  const publicServiceMatch = path.match(/^\/api\/public\/services\/([^/]+)$/);
  if (publicServiceMatch && method === 'GET') {
    return handlePublicServiceBySlugOrId(decodeURIComponent(publicServiceMatch[1]), env);
  }
  if (path === '/api/public/announcements' && method === 'GET') {
    return handlePublicAnnouncements(request, env);
  }
  if (path === '/api/inquiries' && method === 'POST') {
    return handleCreateInquiry(request, env);
  }
  const mediaMatch = path.match(/^\/api\/media\/([^/]+)$/);
  if (mediaMatch && method === 'GET') {
    return handleGetMedia(decodeURIComponent(mediaMatch[1]), request, env);
  }

  // Authentication routes
  if (path === '/api/auth/status' && method === 'GET') {
    return handleAuthStatus(request, env);
  }
  if (path === '/api/auth/setup' && method === 'POST') {
    return handleInitialAdminSetup(request, env);
  }
  if (path === '/api/auth/login' && method === 'POST') {
    return handleLogin(request, env);
  }
  if (path === '/api/auth/logout' && method === 'POST') {
    return handleLogout(request, env);
  }
  if (path === '/api/auth/me' && method === 'GET') {
    return handleAuthMe(request, env);
  }

  // Admin routes (all enforce server-side session auth + CSRF checks)
  if (path === '/api/admin/dashboard' && method === 'GET') {
    return handleAdminDashboard(request, env);
  }

  if (path === '/api/admin/services') {
    if (method === 'GET') return handleAdminListServices(request, env);
    if (method === 'POST') return handleAdminCreateService(request, env);
  }
  const adminServiceToggleMatch = path.match(/^\/api\/admin\/services\/([^/]+)\/toggle$/);
  if (adminServiceToggleMatch && method === 'PATCH') {
    return handleAdminToggleService(decodeURIComponent(adminServiceToggleMatch[1]), request, env);
  }
  const adminServiceMatch = path.match(/^\/api\/admin\/services\/([^/]+)$/);
  if (adminServiceMatch) {
    const id = decodeURIComponent(adminServiceMatch[1]);
    if (method === 'PUT') return handleAdminUpdateService(id, request, env);
    if (method === 'DELETE') return handleAdminDeleteService(id, request, env);
  }

  if (path === '/api/admin/announcements') {
    if (method === 'GET') return handleAdminListAnnouncements(request, env);
    if (method === 'POST') return handleAdminCreateAnnouncement(request, env);
  }
  const adminAnnMatch = path.match(/^\/api\/admin\/announcements\/([^/]+)$/);
  if (adminAnnMatch) {
    const id = decodeURIComponent(adminAnnMatch[1]);
    if (method === 'PUT') return handleAdminUpdateAnnouncement(id, request, env);
    if (method === 'DELETE') return handleAdminDeleteAnnouncement(id, request, env);
  }

  if (path === '/api/admin/inquiries' && method === 'GET') {
    return handleAdminListInquiries(request, env);
  }
  const adminInquiryMatch = path.match(/^\/api\/admin\/inquiries\/([^/]+)$/);
  if (adminInquiryMatch) {
    const id = decodeURIComponent(adminInquiryMatch[1]);
    if (method === 'PATCH') return handleAdminUpdateInquiry(id, request, env);
    if (method === 'DELETE') return handleAdminDeleteInquiry(id, request, env);
  }

  if (path === '/api/admin/settings') {
    if (method === 'GET') return handleAdminGetSettings(request, env);
    if (method === 'PUT') return handleAdminUpdateSettings(request, env);
  }

  if (path === '/api/admin/media') {
    if (method === 'GET') return handleAdminListMedia(request, env);
    if (method === 'POST') return handleAdminUploadMedia(request, env);
  }
  const adminMediaMatch = path.match(/^\/api\/admin\/media\/([^/]+)$/);
  if (adminMediaMatch && method === 'DELETE') {
    return handleAdminDeleteMedia(decodeURIComponent(adminMediaMatch[1]), request, env);
  }

  return errorResponse('المسار المطلوب غير موجود.', 404, { code: 'NOT_FOUND' });
}

const worker: ExportedHandler<Env> = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      try {
        return await routeApiRequest(request, env);
      } catch (err) {
        return handleWorkerError(err);
      }
    }

    // Serve built frontend static assets via Cloudflare Workers Static Assets binding
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Static assets binding (ASSETS) not configured.', { status: 404 });
  },
};

export default worker;
