import { test, expect } from '../../fixtures/test-fixtures';

test('data-driven authorization matrix across Anonymous, Requester, Assignee, and Admin', async ({
  request,
  adminAuth,
  userAuth,
  secondUserAuth,
}) => {
  // Promote secondUserAuth to Assignee
  expect(
    (
      await request.patch(`/api/users/${secondUserAuth.userId}/role`, {
        headers: adminAuth.headers,
        data: { role: 'Assignee' },
      })
    ).status()
  ).toBe(204);
  const assigneeLogin = await request.post('/api/auth/login', {
    data: { email: secondUserAuth.email, password: secondUserAuth.password },
  });
  expect(assigneeLogin.status()).toBe(200);
  const assigneeHeaders = {
    Authorization: `Bearer ${(await assigneeLogin.json()).accessToken}`,
  };

  type RoleKey = 'anonymous' | 'requester' | 'assignee' | 'admin';
  const roleHeaders: Record<RoleKey, Record<string, string> | undefined> = {
    anonymous: undefined,
    requester: userAuth.headers,
    assignee: assigneeHeaders,
    admin: adminAuth.headers,
  };

  const matrix: Array<{
    name: string;
    method: 'GET' | 'POST';
    url: string;
    data?: unknown;
    expected: Record<RoleKey, number>;
  }> = [
    {
      name: 'GET /api/users',
      method: 'GET',
      url: '/api/users',
      expected: { anonymous: 401, requester: 403, assignee: 403, admin: 200 },
    },
    {
      name: 'GET /api/tickets/reports',
      method: 'GET',
      url: '/api/tickets/reports',
      expected: { anonymous: 401, requester: 403, assignee: 403, admin: 200 },
    },
    {
      name: 'GET /api/tickets/archived',
      method: 'GET',
      url: '/api/tickets/archived',
      expected: { anonymous: 401, requester: 403, assignee: 403, admin: 200 },
    },
    {
      name: 'GET /api/categories',
      method: 'GET',
      url: '/api/categories',
      expected: { anonymous: 401, requester: 200, assignee: 200, admin: 200 },
    },
    {
      name: 'POST /api/categories',
      method: 'POST',
      url: '/api/categories',
      data: { name: `MatrixCat-${Date.now()}` },
      expected: { anonymous: 401, requester: 403, assignee: 403, admin: 201 },
    },
    {
      name: 'GET /api/tickets/my-requests',
      method: 'GET',
      url: '/api/tickets/my-requests',
      expected: { anonymous: 401, requester: 200, assignee: 200, admin: 200 },
    },
    {
      name: 'GET /api/tickets/assigned-to-me',
      method: 'GET',
      url: '/api/tickets/assigned-to-me',
      expected: { anonymous: 401, requester: 200, assignee: 200, admin: 200 },
    },
  ];

  for (const row of matrix) {
    for (const role of ['anonymous', 'requester', 'assignee', 'admin'] as const) {
      const res = await request.fetch(row.url, {
        method: row.method,
        headers: roleHeaders[role],
        data: row.data,
      });
      expect(
        res.status(),
        `${row.name} as ${role} expected ${row.expected[role]}, got ${res.status()}`
      ).toBe(row.expected[role]);
    }
  }
});
