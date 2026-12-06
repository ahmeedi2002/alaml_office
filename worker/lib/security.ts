import type { Env } from '../types';

export const SESSION_COOKIE_NAME = 'al_amal_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const PBKDF2_ITERATIONS = 100_000; // Cloudflare Workers Web Crypto maximum supported iterations

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) {
    throw new Error('Invalid hex string');
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const ab = encoder.encode(a);
  const bb = encoder.encode(b);
  if (ab.length !== bb.length) {
    // Still run constant-time loop on equal length to avoid trivial length timing leak
    timingSafeEqual(ab, ab);
    return false;
  }
  return timingSafeEqual(ab, bb);
}

export async function hashPassword(
  password: string,
  saltHex?: string
): Promise<{ hash: string; salt: string }> {
  const saltBytes = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes as unknown as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  return {
    hash: bytesToHex(new Uint8Array(derived)),
    salt: bytesToHex(saltBytes),
  };
}

export async function verifyPassword(
  password: string,
  expectedHashHex: string,
  saltHex: string
): Promise<boolean> {
  try {
    const { hash } = await hashPassword(password, saltHex);
    return timingSafeEqual(hexToBytes(hash), hexToBytes(expectedHashHex));
  } catch {
    return false;
  }
}

export function generateOpaqueToken(byteLength = 32): string {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength));
  return bytesToHex(bytes);
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return bytesToHex(new Uint8Array(digest));
}

export async function hashClientIp(request: Request, secret = ''): Promise<string> {
  const ip =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';
  return (await sha256Hex(`${ip}:${secret}`)).slice(0, 32);
}

export function parseCookies(cookieHeader: string | null): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

export function isHttpsRequest(request: Request): boolean {
  try {
    const url = new URL(request.url);
    if (url.protocol === 'https:') return true;
  } catch {
    // ignore
  }
  return request.headers.get('x-forwarded-proto') === 'https';
}

export function buildSessionCookie(
  token: string,
  request: Request,
  env: Env,
  maxAge = SESSION_TTL_SECONDS
): string {
  const isHttps = isHttpsRequest(request);
  const configuredSameSite = (env.COOKIE_SAMESITE || 'Lax').trim();
  const sameSite = isHttps && configuredSameSite === 'None' ? 'None' : 'Lax';

  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAge}`,
    `SameSite=${sameSite}`,
  ];

  if (isHttps) {
    parts.push('Secure');
    if (sameSite === 'None') {
      parts.push('Partitioned');
    }
  }

  return parts.join('; ');
}

export function buildClearSessionCookie(request: Request, env: Env): string {
  return buildSessionCookie('', request, env, 0);
}

/**
 * Defense-in-depth CSRF verification for cookie-authenticated mutations.
 * Verifies same-origin Origin header (when present) and requires X-Requested-With header.
 */
export function verifyMutationCsrf(request: Request, env: Env): string | null {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return null;
  }

  const reqWith = request.headers.get('x-requested-with');
  if (!reqWith || reqWith.toLowerCase() !== 'xmlhttprequest') {
    return 'Missing required CSRF protection header.';
  }

  const origin = request.headers.get('origin');
  if (origin) {
    const requestUrl = new URL(request.url);
    const forwardedHost = request.headers.get('x-forwarded-host') || request.headers.get('host');
    const allowedOrigins = new Set<string>([requestUrl.origin]);
    if (forwardedHost) {
      allowedOrigins.add(`https://${forwardedHost}`);
      allowedOrigins.add(`http://${forwardedHost}`);
    }
    if (env.APP_ORIGIN) {
      try {
        allowedOrigins.add(new URL(env.APP_ORIGIN).origin);
      } catch {
        // ignore invalid configured APP_ORIGIN
      }
    }

    if (!allowedOrigins.has(origin)) {
      return 'Cross-origin mutation request rejected.';
    }
  }

  return null;
}
