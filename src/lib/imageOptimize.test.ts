import assert from 'node:assert/strict';
import test from 'node:test';
import { buildWhatsAppUrl, computeScaledDimensions, formatFileSizeKb } from './imageOptimize';

test('buildWhatsAppUrl normalizes phone number and encodes Arabic message', () => {
  const url = buildWhatsAppUrl('+966 54-181-3728', 'مرحباً بكم');
  assert.ok(url.startsWith('https://wa.me/966541813728?text='));
  assert.ok(url.includes(encodeURIComponent('مرحباً بكم')));
});

test('computeScaledDimensions scales proportionally within maxEdge', () => {
  assert.deepEqual(computeScaledDimensions(2800, 1400, 1400), { width: 1400, height: 700 });
  assert.deepEqual(computeScaledDimensions(800, 600, 1400), { width: 800, height: 600 });
});

test('formatFileSizeKb formats bytes, KB, and MB cleanly', () => {
  assert.equal(formatFileSizeKb(512), '512 B');
  assert.equal(formatFileSizeKb(120 * 1024), '120 KB');
  assert.equal(formatFileSizeKb(1.5 * 1024 * 1024), '1.50 MB');
});
