import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_IMAGE_SIZE_BYTES,
  isValidHttpUrl,
  validateImageUpload,
  validateInquiryInput,
  validateStrongPassword,
} from './validation';

const VALID_PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

test('validateStrongPassword enforces length and character diversity', () => {
  assert.ok(validateStrongPassword('short1A'));
  assert.ok(validateStrongPassword('alllowercase123'));
  assert.equal(validateStrongPassword('AlAmalOffice2026'), null);
});

test('validateInquiryInput rejects invalid phone and accepts Saudi mobile numbers', () => {
  const bad = validateInquiryInput({
    customerName: 'سعد العتيبي',
    customerPhone: '123',
    serviceTitle: 'الجوازات',
  });
  assert.ok(bad.error);

  const good = validateInquiryInput({
    customerName: 'سعد العتيبي',
    customerPhone: '0541813728',
    serviceTitle: 'الجوازات',
    message: 'تجديد إقامة',
  });
  assert.equal(good.error, undefined);
  assert.equal(good.data?.customerName, 'سعد العتيبي');
});

test('validateImageUpload verifies MIME, extension, size, and binary magic bytes', () => {
  const ok = validateImageUpload({
    filename: 'car.png',
    mimeType: 'image/png',
    bytes: VALID_PNG_BYTES,
  });
  assert.equal(ok.ok, true);

  // Reject SVG XSS attempt
  const svg = validateImageUpload({
    filename: 'evil.svg',
    mimeType: 'image/svg+xml',
    bytes: new TextEncoder().encode('<svg onload="alert(1)"/>'),
  });
  assert.equal(svg.ok, false);

  // Reject spoofed MIME with mismatched magic bytes
  const spoofed = validateImageUpload({
    filename: 'fake.png',
    mimeType: 'image/png',
    bytes: new TextEncoder().encode('not-a-real-png-binary-payload'),
  });
  assert.equal(spoofed.ok, false);

  // Reject oversized image
  const oversized = new Uint8Array(MAX_IMAGE_SIZE_BYTES + 16);
  oversized.set(VALID_PNG_BYTES, 0);
  const tooBig = validateImageUpload({
    filename: 'huge.png',
    mimeType: 'image/png',
    bytes: oversized,
  });
  assert.equal(tooBig.ok, false);
});

test('isValidHttpUrl allows https/http and blocks javascript/data schemes', () => {
  assert.equal(isValidHttpUrl('https://maps.google.com/?q=riyadh'), true);
  assert.equal(isValidHttpUrl('javascript:alert(1)'), false);
  assert.equal(isValidHttpUrl('data:text/html,<script>alert(1)</script>'), false);
});
