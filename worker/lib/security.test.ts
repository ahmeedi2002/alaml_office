import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSessionCookie,
  hashPassword,
  parseCookies,
  verifyMutationCsrf,
  verifyPassword,
} from './security';
import type { Env } from '../types';

test('PBKDF2 password hashing verifies correct password and rejects wrong password', async () => {
  const { hash, salt } = await hashPassword('AlAmalSecure2026');
  assert.equal(hash.length, 64);
  assert.equal(salt.length, 32);

  assert.equal(await verifyPassword('AlAmalSecure2026', hash, salt), true);
  assert.equal(await verifyPassword('WrongPassword123', hash, salt), false);
});

test('buildSessionCookie emits HttpOnly, Secure, and SameSite flags on HTTPS', () => {
  const req = new Request('https://al-amal.example.com/api/auth/login', { method: 'POST' });
  const env = { COOKIE_SAMESITE: 'Lax' } as Env;
  const cookie = buildSessionCookie('tok123', req, env);

  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Lax/);
  assert.equal(parseCookies('al_amal_session=tok123; other=1').al_amal_session, 'tok123');
});

test('verifyMutationCsrf blocks missing header and cross-origin mutations', () => {
  const env = {} as Env;
  const missingHeaderReq = new Request('https://al-amal.example.com/api/inquiries', {
    method: 'POST',
  });
  assert.ok(verifyMutationCsrf(missingHeaderReq, env));

  const crossOriginReq = new Request('https://al-amal.example.com/api/inquiries', {
    method: 'POST',
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
      Origin: 'https://evil.example.net',
    },
  });
  assert.ok(verifyMutationCsrf(crossOriginReq, env));

  const validReq = new Request('https://al-amal.example.com/api/inquiries', {
    method: 'POST',
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
      Origin: 'https://al-amal.example.com',
    },
  });
  assert.equal(verifyMutationCsrf(validReq, env), null);
});
