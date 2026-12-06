export function securityHeaders(): Record<string, string> {
  return {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
}

export function jsonResponse(
  data: unknown,
  init: { status?: number; headers?: Record<string, string> } = {}
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...securityHeaders(),
    ...(init.headers || {}),
  });

  return new Response(JSON.stringify(data), {
    status: init.status ?? 200,
    headers,
  });
}

export function errorResponse(
  message: string,
  status = 400,
  extra: Record<string, unknown> = {},
  headers: Record<string, string> = {}
): Response {
  return jsonResponse({ error: message, ...extra }, { status, headers });
}

export async function parseJsonBody(
  request: Request,
  maxBytes = 64 * 1024
): Promise<{ body?: Record<string, unknown>; error?: string }> {
  const contentLength = request.headers.get('content-length');
  if (contentLength && Number.parseInt(contentLength, 10) > maxBytes) {
    return { error: 'حجم البيانات المرسلة كبير جداً.' };
  }

  try {
    const text = await request.text();
    if (text.length > maxBytes) {
      return { error: 'حجم البيانات المرسلة كبير جداً.' };
    }
    if (!text.trim()) return { body: {} };
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { error: 'صيغة البيانات المرسلة غير صالحة.' };
    }
    return { body: parsed as Record<string, unknown> };
  } catch {
    return { error: 'تعذر قراءة بيانات الطلب (JSON غير صالح).' };
  }
}

/**
 * Gracefully translates Cloudflare D1/R2 quota, rate-limit, and transient errors
 * without leaking internal stack traces or SQL details.
 */
export function handleWorkerError(err: unknown): Response {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  if (
    lower.includes('quota') ||
    lower.includes('limit exceeded') ||
    lower.includes('too many requests') ||
    lower.includes('overloaded')
  ) {
    return errorResponse(
      'الخدمة مشغولة حالياً بسبب تجاوز الحد المؤقت للطلبات. يرجى المحاولة بعد قليل.',
      429,
      { code: 'QUOTA_OR_RATE_LIMIT' },
      { 'Retry-After': '30' }
    );
  }

  if (lower.includes('no such table')) {
    return errorResponse(
      'قاعدة البيانات غير مهيأة بعد. يرجى تطبيق ترحيلات D1 أولاً.',
      503,
      { code: 'MIGRATIONS_REQUIRED' }
    );
  }

  return errorResponse(
    'حدث خطأ غير متوقع أثناء معالجة الطلب. يرجى المحاولة لاحقاً.',
    500,
    { code: 'INTERNAL_ERROR' }
  );
}
