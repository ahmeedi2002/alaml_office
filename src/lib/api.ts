import type {
  AdminUser,
  AnnouncementItem,
  AuthStatusResponse,
  DashboardSummary,
  InquiryItem,
  InquiryStatus,
  MediaRecord,
  PaginatedResponse,
  PublicBootstrapResponse,
  ServiceItem,
  SiteSettings,
} from '../shared/types';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    formData?: FormData;
  } = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers: Record<string, string> = {};

  if (method !== 'GET' && method !== 'HEAD') {
    headers['X-Requested-With'] = 'XMLHttpRequest';
  }

  let fetchBody: BodyInit | undefined;
  if (options.formData) {
    fetchBody = options.formData;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    fetchBody = JSON.stringify(options.body);
  }

  const res = await fetch(path, {
    method,
    headers,
    body: fetchBody,
    credentials: 'same-origin',
  });

  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = {};
    }
  }

  if (!res.ok) {
    const message =
      typeof parsed.error === 'string'
        ? parsed.error
        : 'تعذر إتمام الطلب حالياً. يرجى المحاولة مرة أخرى.';
    throw new ApiError(message, res.status, typeof parsed.code === 'string' ? parsed.code : undefined);
  }

  return parsed as unknown as T;
}

export const api = {
  // Public
  getPublicBootstrap: () => requestJson<PublicBootstrapResponse>('/api/public/bootstrap'),
  getPublicService: (slugOrId: string) =>
    requestJson<{ service: ServiceItem }>(`/api/public/services/${encodeURIComponent(slugOrId)}`),
  createInquiry: (payload: {
    serviceId?: string | null;
    serviceTitle: string;
    customerName: string;
    customerPhone: string;
    message?: string;
    source?: 'web' | 'whatsapp';
  }) =>
    requestJson<{ id: string; serviceTitle: string; createdAt: string; message: string }>(
      '/api/inquiries',
      { method: 'POST', body: payload }
    ),

  // Auth
  getAuthStatus: () => requestJson<AuthStatusResponse>('/api/auth/status'),
  setupInitialAdmin: (payload: {
    username: string;
    displayName: string;
    role: string;
    password: string;
    setupToken?: string;
  }) => requestJson<{ admin: AdminUser }>('/api/auth/setup', { method: 'POST', body: payload }),
  login: (payload: { username: string; password: string }) =>
    requestJson<{ admin: AdminUser }>('/api/auth/login', { method: 'POST', body: payload }),
  logout: () => requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  // Admin Dashboard
  getDashboard: () => requestJson<DashboardSummary>('/api/admin/dashboard'),

  // Admin Services
  listServices: () => requestJson<{ services: ServiceItem[] }>('/api/admin/services'),
  createService: (payload: Record<string, unknown>) =>
    requestJson<{ service: ServiceItem }>('/api/admin/services', { method: 'POST', body: payload }),
  updateService: (id: string, payload: Record<string, unknown>) =>
    requestJson<{ service: ServiceItem }>(`/api/admin/services/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
    }),
  toggleService: (id: string) =>
    requestJson<{ service: ServiceItem }>(
      `/api/admin/services/${encodeURIComponent(id)}/toggle`,
      { method: 'PATCH' }
    ),
  deleteService: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/admin/services/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Admin Announcements
  listAnnouncements: () =>
    requestJson<{ announcements: AnnouncementItem[] }>('/api/admin/announcements'),
  createAnnouncement: (payload: Record<string, unknown>) =>
    requestJson<{ announcement: AnnouncementItem }>('/api/admin/announcements', {
      method: 'POST',
      body: payload,
    }),
  updateAnnouncement: (id: string, payload: Record<string, unknown>) =>
    requestJson<{ announcement: AnnouncementItem }>(
      `/api/admin/announcements/${encodeURIComponent(id)}`,
      { method: 'PUT', body: payload }
    ),
  deleteAnnouncement: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/admin/announcements/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Admin Inquiries
  listInquiries: (params: { page?: number; limit?: number; status?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.status && params.status !== 'all') qs.set('status', params.status);
    if (params.q) qs.set('q', params.q);
    return requestJson<PaginatedResponse<InquiryItem>>(`/api/admin/inquiries?${qs.toString()}`);
  },
  updateInquiry: (id: string, payload: { status: InquiryStatus; adminNotes?: string }) =>
    requestJson<{ inquiry: InquiryItem }>(`/api/admin/inquiries/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload,
    }),
  deleteInquiry: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/admin/inquiries/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Admin Settings
  getSettings: () => requestJson<{ settings: SiteSettings }>('/api/admin/settings'),
  updateSettings: (payload: Partial<SiteSettings>) =>
    requestJson<{ settings: SiteSettings }>('/api/admin/settings', {
      method: 'PUT',
      body: payload,
    }),

  // Admin R2 Media
  uploadMedia: (
    file: File,
    options: { visibility?: 'public' | 'private'; replaceMediaId?: string | null } = {}
  ) => {
    const formData = new FormData();
    formData.append('file', file);
    if (options.visibility) formData.append('visibility', options.visibility);
    if (options.replaceMediaId) formData.append('replaceMediaId', options.replaceMediaId);
    return requestJson<{ media: MediaRecord }>('/api/admin/media', {
      method: 'POST',
      formData,
    });
  },
  deleteMedia: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/admin/media/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
