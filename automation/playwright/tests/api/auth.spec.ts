import { randomBytes } from 'node:crypto';
import { test, expect } from '../../fixtures/test-fixtures';

test.describe.serial('HelpDesk Authentication API', () => {
  const email = `playwright-${Date.now()}@example.invalid`;
  const password = `Aa1!${randomBytes(24).toString('hex')}`;
  let accessToken = '';
  let registeredUserId: number | undefined;

  test('registers a regular user and never returns password data', async ({ request }) => {
    const response = await request.post('/api/Auth/register', {
      data: {
        name: 'Playwright Authentication User',
        email,
        password,
        role: 'Admin'
      }
    });

    expect(response.status()).toBe(201);
    const body = await response.json();
    registeredUserId = body.id;
    expect(body).toMatchObject({ email, role: 'Requester', name: 'Playwright Authentication User' });
    expect(body).not.toHaveProperty('password');
    expect(body).not.toHaveProperty('passwordHash');
    expect(body).not.toHaveProperty('normalizedEmail');
  });

  test('rejects duplicate email addresses regardless of casing', async ({ request }) => {
    const response = await request.post('/api/Auth/register', {
      data: { name: 'Duplicate', email: email.toUpperCase(), password }
    });

    expect(response.status()).toBe(409);
  });

  test('rejects passwords shorter than eight characters', async ({ request }) => {
    const response = await request.post('/api/Auth/register', {
      data: { name: 'Weak Password', email: `weak-${Date.now()}@example.invalid`, password: 'short7!' }
    });

    expect(response.status()).toBe(400);
  });

  test('logs in case-insensitively and returns a 60-minute JWT', async ({ request }) => {
    const response = await request.post('/api/Auth/login', {
      data: { email: email.toUpperCase(), password }
    });

    expect(response.status()).toBe(200);
    const body = await response.json();
    accessToken = body.accessToken;
    expect(body.accessToken.split('.')).toHaveLength(3);
    expect(body.user).toMatchObject({ email, role: 'Requester' });
    expect(body).not.toHaveProperty('passwordHash');
    expect(body.user).not.toHaveProperty('passwordHash');

    const lifetimeMs = new Date(body.expiresAtUtc).getTime() - Date.now();
    expect(lifetimeMs).toBeGreaterThan(59 * 60 * 1000);
    expect(lifetimeMs).toBeLessThanOrEqual(60 * 60 * 1000);
  });

  test('validates JWTs on the current-user endpoint', async ({ request }) => {
    const authenticated = await request.get('/api/Auth/me', {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    expect(authenticated.status()).toBe(200);
    expect(await authenticated.json()).toMatchObject({ email, role: 'Requester' });

    const invalid = await request.get('/api/Auth/me', {
      headers: { Authorization: 'Bearer invalid.token.value' }
    });
    expect(invalid.status()).toBe(401);

    const missing = await request.get('/api/Auth/me');
    expect(missing.status()).toBe(401);
  });

  test('rejects an incorrect password with a generic unauthorized response', async ({ request }) => {
    const response = await request.post('/api/Auth/login', {
      data: { email, password: 'Wrong password 123!' }
    });

    expect(response.status()).toBe(401);
    expect(await response.text()).not.toContain(email);
  });

  test('deactivates the registered test account during cleanup', async ({ request, adminAuth }) => {
    if (registeredUserId === undefined) {
      return;
    }

    const response = await request.patch(`/api/Users/${registeredUserId}/active`, {
      headers: adminAuth.headers,
      data: { isActive: false }
    });
    expect(response.status()).toBe(204);
  });
});
