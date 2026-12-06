import type { AuthStatusResponse } from '../../src/shared/types';
import type { AuthenticatedAdmin, Env } from '../types';
import { errorResponse, jsonResponse, parseJsonBody } from '../lib/http';
import { checkRateLimit } from '../lib/rateLimit';
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  buildClearSessionCookie,
  buildSessionCookie,
  generateOpaqueToken,
  hashClientIp,
  hashPassword,
  parseCookies,
  sha256Hex,
  timingSafeStringEqual,
  verifyMutationCsrf,
  verifyPassword,
} from '../lib/security';
import { cleanText, validateStrongPassword, validateUsername } from '../lib/validation';

export async function getAuthenticatedAdmin(
  request: Request,
  env: Env
): Promise<AuthenticatedAdmin | null> {
  const cookies = parseCookies(request.headers.get('cookie'));
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken || rawToken.length < 32) {
    return null;
  }

  const tokenHash = await sha256Hex(rawToken);
  const nowIso = new Date().toISOString();

  const row = await env.DB.prepare(
    `SELECT s.id AS session_id, a.id, a.username, a.display_name, a.role
     FROM sessions s
     INNER JOIN admins a ON a.id = s.admin_id
     WHERE s.token_hash = ?1 AND s.expires_at > ?2
     LIMIT 1`
  )
    .bind(tokenHash, nowIso)
    .first<{
      session_id: string;
      id: string;
      username: string;
      display_name: string;
      role: string;
    }>();

  if (!row) return null;

  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    sessionId: row.session_id,
  };
}

export async function requireAdmin(
  request: Request,
  env: Env
): Promise<{ admin?: AuthenticatedAdmin; response?: Response }> {
  const csrfError = verifyMutationCsrf(request, env);
  if (csrfError) {
    return { response: errorResponse(csrfError, 403, { code: 'CSRF_FAILED' }) };
  }

  const admin = await getAuthenticatedAdmin(request, env);
  if (!admin) {
    return {
      response: errorResponse('يتطلب هذا الإجراء تسجيل الدخول كمدير للنظام.', 401, {
        code: 'UNAUTHORIZED',
      }),
    };
  }
  return { admin };
}

async function createSessionForAdmin(
  adminId: string,
  request: Request,
  env: Env
): Promise<string> {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = await sha256Hex(rawToken);
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
  const ipHash = await hashClientIp(request, env.SESSION_SECRET || '');
  const userAgent = cleanText(request.headers.get('user-agent') || '', 200);

  // Clean up expired sessions occasionally & insert the new session in one batch
  const nowIso = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?1').bind(nowIso),
    env.DB.prepare(
      `INSERT INTO sessions (id, admin_id, token_hash, ip_hash, user_agent, expires_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6)`
    ).bind(sessionId, adminId, tokenHash, ipHash, userAgent, expiresAt),
  ]);

  return rawToken;
}

export async function handleAuthStatus(request: Request, env: Env): Promise<Response> {
  const countRow = await env.DB.prepare('SELECT COUNT(*) AS count FROM admins').first<{
    count: number;
  }>();
  const initialized = (countRow?.count ?? 0) > 0;
  const admin = initialized ? await getAuthenticatedAdmin(request, env) : null;
  const requiresSetupToken = Boolean(
    !initialized &&
      env.ADMIN_SETUP_TOKEN &&
      env.ADMIN_SETUP_TOKEN.trim().length > 0 &&
      !env.ADMIN_SETUP_TOKEN.startsWith('REPLACE_WITH_')
  );

  const payload: AuthStatusResponse = {
    initialized,
    requiresSetupToken,
    authenticated: Boolean(admin),
    admin: admin
      ? {
          id: admin.id,
          username: admin.username,
          displayName: admin.displayName,
          role: admin.role,
        }
      : null,
  };

  return jsonResponse(payload);
}

/**
 * Safe one-time initial administrator setup.
 * Permanently locks itself once the first administrator record exists in D1.
 */
export async function handleInitialAdminSetup(request: Request, env: Env): Promise<Response> {
  const csrfError = verifyMutationCsrf(request, env);
  if (csrfError) {
    return errorResponse(csrfError, 403, { code: 'CSRF_FAILED' });
  }

  const rate = await checkRateLimit(request, env, 'auth_setup', 5, 600);
  if (!rate.allowed) {
    return errorResponse(
      'تم تجاوز عدد محاولات الإعداد المسموح بها. يرجى الانتظار قليلاً.',
      429,
      { code: 'RATE_LIMITED' },
      { 'Retry-After': String(rate.retryAfterSeconds) }
    );
  }

  const existing = await env.DB.prepare('SELECT COUNT(*) AS count FROM admins').first<{
    count: number;
  }>();
  if ((existing?.count ?? 0) > 0) {
    return errorResponse('تم إعداد حساب المدير مسبقاً ولا يمكن تكرار التهيئة.', 409, {
      code: 'ALREADY_INITIALIZED',
    });
  }

  const parsed = await parseJsonBody(request, 8 * 1024);
  if (parsed.error || !parsed.body) {
    return errorResponse(parsed.error || 'بيانات غير صالحة.', 400);
  }

  const configuredToken =
    env.ADMIN_SETUP_TOKEN && !env.ADMIN_SETUP_TOKEN.startsWith('REPLACE_WITH_')
      ? env.ADMIN_SETUP_TOKEN.trim()
      : '';
  if (configuredToken) {
    const providedToken = cleanText(parsed.body.setupToken, 200);
    if (!providedToken || !timingSafeStringEqual(providedToken, configuredToken)) {
      return errorResponse('رمز التهيئة الأولية غير صحيح.', 403, {
        code: 'INVALID_SETUP_TOKEN',
      });
    }
  }

  const username = cleanText(parsed.body.username, 32).toLowerCase();
  const displayName = cleanText(parsed.body.displayName, 80);
  const role = cleanText(parsed.body.role, 60) || 'مدير المكتب';
  const password = typeof parsed.body.password === 'string' ? parsed.body.password : '';

  const userErr = validateUsername(username);
  if (userErr) return errorResponse(userErr, 400);
  if (displayName.length < 2) {
    return errorResponse('يرجى إدخال اسم المدير الكامل.', 400);
  }
  const passErr = validateStrongPassword(password);
  if (passErr) return errorResponse(passErr, 400);

  const { hash, salt } = await hashPassword(password);
  const adminId = crypto.randomUUID();

  // Atomic guard: insert only if table is still empty to prevent race condition
  const insertResult = await env.DB.prepare(
    `INSERT INTO admins (id, username, display_name, role, password_hash, password_salt)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6
     WHERE NOT EXISTS (SELECT 1 FROM admins)`
  )
    .bind(adminId, username, displayName, role, hash, salt)
    .run();

  if (!insertResult.meta || insertResult.meta.changes === 0) {
    return errorResponse('تم إعداد حساب المدير مسبقاً.', 409, {
      code: 'ALREADY_INITIALIZED',
    });
  }

  const rawToken = await createSessionForAdmin(adminId, request, env);
  return jsonResponse(
    {
      admin: { id: adminId, username, displayName, role },
    },
    {
      status: 201,
      headers: {
        'Set-Cookie': buildSessionCookie(rawToken, request, env),
      },
    }
  );
}

export async function handleLogin(request: Request, env: Env): Promise<Response> {
  const csrfError = verifyMutationCsrf(request, env);
  if (csrfError) {
    return errorResponse(csrfError, 403, { code: 'CSRF_FAILED' });
  }

  const rate = await checkRateLimit(request, env, 'auth_login', 8, 300);
  if (!rate.allowed) {
    return errorResponse(
      'عدد محاولات تسجيل الدخول كبير جداً. يرجى المحاولة بعد دقائق.',
      429,
      { code: 'RATE_LIMITED' },
      { 'Retry-After': String(rate.retryAfterSeconds) }
    );
  }

  const parsed = await parseJsonBody(request, 8 * 1024);
  if (parsed.error || !parsed.body) {
    return errorResponse(parsed.error || 'بيانات غير صالحة.', 400);
  }

  const username = cleanText(parsed.body.username, 32).toLowerCase();
  const password = typeof parsed.body.password === 'string' ? parsed.body.password : '';

  if (!username || !password) {
    return errorResponse('يرجى إدخال اسم المستخدم وكلمة المرور.', 400);
  }

  const adminRow = await env.DB.prepare(
    `SELECT id, username, display_name, role, password_hash, password_salt
     FROM admins WHERE username = ?1 LIMIT 1`
  )
    .bind(username)
    .first<{
      id: string;
      username: string;
      display_name: string;
      role: string;
      password_hash: string;
      password_salt: string;
    }>();

  if (!adminRow) {
    return errorResponse('اسم المستخدم أو كلمة المرور غير صحيحة.', 401, {
      code: 'INVALID_CREDENTIALS',
    });
  }

  const ok = await verifyPassword(password, adminRow.password_hash, adminRow.password_salt);
  if (!ok) {
    return errorResponse('اسم المستخدم أو كلمة المرور غير صحيحة.', 401, {
      code: 'INVALID_CREDENTIALS',
    });
  }

  const rawToken = await createSessionForAdmin(adminRow.id, request, env);
  return jsonResponse(
    {
      admin: {
        id: adminRow.id,
        username: adminRow.username,
        displayName: adminRow.display_name,
        role: adminRow.role,
      },
    },
    {
      headers: {
        'Set-Cookie': buildSessionCookie(rawToken, request, env),
      },
    }
  );
}

export async function handleLogout(request: Request, env: Env): Promise<Response> {
  const csrfError = verifyMutationCsrf(request, env);
  if (csrfError) {
    return errorResponse(csrfError, 403, { code: 'CSRF_FAILED' });
  }

  const cookies = parseCookies(request.headers.get('cookie'));
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (rawToken) {
    const tokenHash = await sha256Hex(rawToken);
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(tokenHash).run();
  }

  return jsonResponse(
    { ok: true },
    {
      headers: {
        'Set-Cookie': buildClearSessionCookie(request, env),
      },
    }
  );
}

export async function handleAuthMe(request: Request, env: Env): Promise<Response> {
  const admin = await getAuthenticatedAdmin(request, env);
  if (!admin) {
    return errorResponse('غير مصرح.', 401, { code: 'UNAUTHORIZED' });
  }
  return jsonResponse({
    admin: {
      id: admin.id,
      username: admin.username,
      displayName: admin.displayName,
      role: admin.role,
    },
  });
}
