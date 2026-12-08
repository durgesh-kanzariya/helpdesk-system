import { randomBytes } from 'node:crypto';
import { test, expect } from '../../fixtures/test-fixtures';

test('security headers are present and tampered JWTs are rejected', async ({ request }) => {
  const res = await request.get('/api/auth/me', {
    headers: { Authorization: 'Bearer tampered.jwt.token' },
  });
  expect(res.status()).toBe(401);
  expect(res.headers()['x-content-type-options']).toBe('nosniff');
  expect(res.headers()['x-frame-options']).toBe('DENY');
  expect(res.headers()['referrer-policy']).toBe('strict-origin-when-cross-origin');
});

test('account locks out after 5 consecutive failed logins (HTTP 423)', async ({ request }) => {
  const email = `lockout-${Date.now()}@example.invalid`;
  const password = `Aa1!${randomBytes(12).toString('hex')}`;

  const reg = await request.post('/api/auth/register', {
    data: { name: 'Lockout User', email, password },
  });
  expect(reg.status()).toBe(201);

  for (let i = 0; i < 5; i++) {
    const fail = await request.post('/api/auth/login', {
      data: { email, password: 'WrongPassword123!' },
    });
    expect(fail.status()).toBe(401);
  }

  // 6th attempt even with the right password must return 423 Locked
  const locked = await request.post('/api/auth/login', {
    data: { email, password },
  });
  expect(locked.status()).toBe(423);
});
