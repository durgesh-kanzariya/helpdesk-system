import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test as base, expect, APIRequestContext } from '@playwright/test';
import { AuthHeaders } from '../utils/tickets-api-client';

export interface TestIdentity {
  userId: number;
  email: string;
  password: string;
  headers: AuthHeaders;
}

type CustomFixtures = {
  adminAuth: TestIdentity;
  userAuth: TestIdentity;
  secondUserAuth: TestIdentity;
};

async function registerAndLoginUser(request: APIRequestContext): Promise<TestIdentity> {
  const email = `playwright-${randomBytes(16).toString('hex')}@example.invalid`;
  const password = `Aa1!${randomBytes(24).toString('hex')}`;
  const registration = await request.post('/api/Auth/register', {
    data: { name: 'Playwright User', email, password }
  });
  expect(registration.status()).toBe(201);
  const registeredUser = await registration.json();

  const login = await request.post('/api/Auth/login', { data: { email, password } });
  expect(login.status()).toBe(200);
  const result = await login.json();

  return {
    userId: registeredUser.id,
    email,
    password,
    headers: { Authorization: `Bearer ${result.accessToken}` }
  };
}

async function loginAdmin(request: APIRequestContext): Promise<TestIdentity> {
  const credentialsPath = process.env.HELPDESK_TEST_CREDENTIALS_FILE;
  if (!credentialsPath) {
    throw new Error('The disposable Playwright host did not provide its temporary Admin credential file.');
  }
  const credentials = JSON.parse(readFileSync(credentialsPath, 'utf8')) as { email: string; password: string };
  const { email, password } = credentials;
  if (!email || !password) throw new Error('Temporary Admin credentials are incomplete.');

  const response = await request.post('/api/Auth/login', { data: { email, password } });
  expect(response.status()).toBe(200);
  const result = await response.json();
  return {
    userId: result.user.id,
    email,
    password,
    headers: { Authorization: `Bearer ${result.accessToken}` }
  };
}

export const test = base.extend<CustomFixtures>({
  adminAuth: async ({ request }, use) => {
    await use(await loginAdmin(request));
  },

  userAuth: async ({ request, adminAuth }, use) => {
    const identity = await registerAndLoginUser(request);
    try {
      await use(identity);
    } finally {
      const cleanup = await request.patch(`/api/Users/${identity.userId}/active`, {
        headers: adminAuth.headers,
        data: { isActive: false }
      });
      expect(cleanup.status()).toBe(204);
    }
  },

  secondUserAuth: async ({ request, adminAuth }, use) => {
    const identity = await registerAndLoginUser(request);
    try {
      await use(identity);
    } finally {
      const cleanup = await request.patch(`/api/Users/${identity.userId}/active`, {
        headers: adminAuth.headers,
        data: { isActive: false }
      });
      expect(cleanup.status()).toBe(204);
    }
  }
});

export { expect } from '@playwright/test';
