import { test, expect } from '../../fixtures/test-fixtures';

test('anonymous callers are rejected and employees cannot manage protected resources', async ({ request, userAuth }) => {
  expect((await request.get('/api/tickets')).status()).toBe(401);
  expect((await request.get('/api/users')).status()).toBe(401);
  expect((await request.get('/api/categories')).status()).toBe(401);
  expect((await request.post('/api/categories', { headers: userAuth.headers, data: { name: 'Nope' } })).status()).toBe(403);
  expect((await request.patch('/api/tickets/1/assignment', { headers: userAuth.headers, data: { assignedUserId: null } })).status()).toBe(403);
  expect((await request.post('/api/tickets/1/archive', { headers: userAuth.headers, data: {} })).status()).toBe(403);
});

test('configured React origin receives a CORS preflight response', async ({ request }) => {
  const response = await request.fetch('/api/auth/login', {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:5173',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type,authorization'
    }
  });
  expect(response.status()).toBe(204);
  expect(response.headers()['access-control-allow-origin']).toBe('http://localhost:5173');
  expect(response.headers()).not.toHaveProperty('access-control-allow-credentials');
});

test('active status and role changes revoke existing tokens; last active Admin is protected', async ({ request, adminAuth, userAuth }) => {
  expect((await request.get('/api/auth/me', { headers: userAuth.headers })).status()).toBe(200);
  expect((await request.patch(`/api/users/${userAuth.userId}/role`, { headers: adminAuth.headers, data: { role: 'Admin' } })).status()).toBe(204);
  expect((await request.get('/api/auth/me', { headers: userAuth.headers })).status()).toBe(401);

  const login = await request.post('/api/auth/login', { data: { email: userAuth.email, password: userAuth.password } });
  expect(login.status()).toBe(200);
  const newToken = (await login.json()).accessToken;
  expect((await request.patch(`/api/users/${userAuth.userId}/role`, { headers: adminAuth.headers, data: { role: 'Requester' } })).status()).toBe(204);
  expect((await request.get('/api/auth/me', { headers: { Authorization: `Bearer ${newToken}` } })).status()).toBe(401);

  expect((await request.patch(`/api/users/${userAuth.userId}/active`, { headers: adminAuth.headers, data: { isActive: false } })).status()).toBe(204);
  expect((await request.get('/api/auth/me', { headers: userAuth.headers })).status()).toBe(401);
  expect((await request.post('/api/auth/login', { data: { email: userAuth.email, password: userAuth.password } })).status()).toBe(401);
  expect((await request.patch(`/api/users/${adminAuth.userId}/active`, { headers: adminAuth.headers, data: { isActive: false } })).status()).toBe(409);
  expect((await request.patch(`/api/users/${userAuth.userId}/active`, { headers: adminAuth.headers, data: { isActive: true } })).status()).toBe(204);
});

test('inactive names remain reserved and subcategory names are unique only within their category', async ({ request, adminAuth }) => {
  const categoryName = `Unique ${Date.now()}`;
  const first = await request.post('/api/categories', { headers: adminAuth.headers, data: { name: ` ${categoryName} ` } });
  expect(first.status()).toBe(201);
  const categoryId = (await first.json()).id;
  expect((await request.post('/api/categories', { headers: adminAuth.headers, data: { name: categoryName.toUpperCase() } })).status()).toBe(409);

  const a = await request.post(`/api/categories/${categoryId}/subcategories`, { headers: adminAuth.headers,
    data: { name: ' General ', defaultPriority: 'Low' } });
  expect(a.status()).toBe(201);
  expect((await request.post(`/api/categories/${categoryId}/subcategories`, { headers: adminAuth.headers,
    data: { name: 'general' } })).status()).toBe(409);

  const secondCategory = await request.post('/api/categories', { headers: adminAuth.headers, data: { name: `Other ${Date.now()}` } });
  const secondCategoryId = (await secondCategory.json()).id;
  expect((await request.post(`/api/categories/${secondCategoryId}/subcategories`, { headers: adminAuth.headers,
    data: { name: 'General' } })).status()).toBe(201);

  expect((await request.patch(`/api/categories/${categoryId}/active`, { headers: adminAuth.headers, data: { isActive: false } })).status()).toBe(204);
  expect((await request.post('/api/categories', { headers: adminAuth.headers, data: { name: categoryName } })).status()).toBe(409);
});
