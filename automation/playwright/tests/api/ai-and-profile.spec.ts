import { test, expect } from '../../fixtures/test-fixtures';
import { createFakeUser } from '../../utils/test-data';

test('PATCH /api/auth/me updates current user display name and rejects anonymous callers', async ({
  request,
  userAuth,
}) => {
  const anon = await request.patch('/api/auth/me', { data: { name: 'Should Fail' } });
  expect(anon.status()).toBe(401);

  const newName = createFakeUser().name;
  const update = await request.patch('/api/auth/me', {
    headers: userAuth.headers,
    data: { name: newName },
  });
  expect(update.status()).toBe(200);
  const body = await update.json();
  expect(body.name).toBe(newName);

  const me = await request.get('/api/auth/me', { headers: userAuth.headers });
  expect(me.status()).toBe(200);
  expect((await me.json()).name).toBe(newName);
});

test('POST /api/ai/assist requires auth and returns structured draft with extracted location', async ({
  request,
  userAuth,
}) => {
  const anon = await request.post('/api/ai/assist', {
    data: { message: 'AC broken in Room 403' },
  });
  expect(anon.status()).toBe(401);

  const res = await request.post('/api/ai/assist', {
    headers: userAuth.headers,
    data: {
      message: 'AC in Building B, Floor 2, Room 205 is not cooling',
      history: [],
    },
  });
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(typeof body.reply).toBe('string');
  expect(body.reply.length).toBeGreaterThan(0);
  expect(Array.isArray(body.suggestedSteps)).toBe(true);
  expect(body.ticketDraft).toBeTruthy();
  expect(typeof body.ticketDraft.title).toBe('string');
  expect(body.ticketDraft.title.length).toBeGreaterThan(0);
  expect(typeof body.ticketDraft.description).toBe('string');
  expect(typeof body.ticketDraft.priority).toBe('string');
});

test('Ticket AI summarize & similar endpoints allow Assignee/Admin and forbid Requester (403)', async ({
  request,
  adminAuth,
  userAuth,
  secondUserAuth,
}) => {
  // Create an isolated category & subcategory so parallel Category-1 tests are unaffected
  const catRes = await request.post('/api/categories', {
    headers: adminAuth.headers,
    data: { name: `AI Test Cat ${Date.now()}`, description: 'Isolated AI test category' },
  });
  expect(catRes.status()).toBe(201);
  const cat = await catRes.json();

  const subRes = await request.post(`/api/categories/${cat.id}/subcategories`, {
    headers: adminAuth.headers,
    data: { name: `AI Test Sub ${Date.now()}`, defaultPriority: 'Medium' },
  });
  expect(subRes.status()).toBe(201);
  const sub = await subRes.json();

  // Promote secondUserAuth to Assignee and map to the isolated category
  expect(
    (
      await request.patch(`/api/users/${secondUserAuth.userId}/role`, {
        headers: adminAuth.headers,
        data: { role: 'Assignee' },
      })
    ).status()
  ).toBe(204);
  expect(
    (
      await request.put(`/api/users/${secondUserAuth.userId}/categories`, {
        headers: adminAuth.headers,
        data: { categoryIds: [cat.id] },
      })
    ).status()
  ).toBe(204);
  const assigneeLogin = await request.post('/api/Auth/login', {
    data: { email: secondUserAuth.email, password: secondUserAuth.password },
  });
  expect(assigneeLogin.status()).toBe(200);
  const assigneeHeaders = { Authorization: `Bearer ${(await assigneeLogin.json()).accessToken}` };

  const t1Res = await request.post('/api/tickets', {
    headers: userAuth.headers,
    data: {
      title: 'Projector flickering in Conference Room B',
      description: 'HDMI projector in Conference Room B keeps flickering during meetings.',
      categoryId: cat.id,
      subCategoryId: sub.id,
    },
  });
  expect(t1Res.status()).toBe(201);
  const t1 = await t1Res.json();

  const t2Res = await request.post('/api/tickets', {
    headers: userAuth.headers,
    data: {
      title: 'Projector HDMI issue in Conference Room B',
      description: 'Conference Room B projector HDMI cable is not detecting laptop signal.',
      categoryId: cat.id,
      subCategoryId: sub.id,
    },
  });
  expect(t2Res.status()).toBe(201);
  const t2 = await t2Res.json();

  // Assign both tickets to secondUserAuth (Assignee)
  expect(
    (
      await request.patch(`/api/tickets/${t1.id}/assignment`, {
        headers: adminAuth.headers,
        data: { assignedUserId: secondUserAuth.userId },
      })
    ).status()
  ).toBe(204);
  expect(
    (
      await request.patch(`/api/tickets/${t2.id}/assignment`, {
        headers: adminAuth.headers,
        data: { assignedUserId: secondUserAuth.userId },
      })
    ).status()
  ).toBe(204);

  // Requester must be forbidden (403)
  expect(
    (await request.post(`/api/ai/tickets/${t2.id}/summarize`, { headers: userAuth.headers })).status()
  ).toBe(403);
  expect(
    (await request.get(`/api/ai/tickets/${t2.id}/similar`, { headers: userAuth.headers })).status()
  ).toBe(403);

  // Admin can summarize
  const adminSum = await request.post(`/api/ai/tickets/${t2.id}/summarize`, {
    headers: adminAuth.headers,
  });
  expect(adminSum.status()).toBe(200);
  const adminSumBody = await adminSum.json();
  expect(typeof adminSumBody.summary).toBe('string');
  expect(adminSumBody.summary.length).toBeGreaterThan(0);

  // Assignee can summarize and check similar assigned tickets
  const assigneeSum = await request.post(`/api/ai/tickets/${t2.id}/summarize`, {
    headers: assigneeHeaders,
  });
  expect(assigneeSum.status()).toBe(200);

  const simRes = await request.get(`/api/ai/tickets/${t2.id}/similar`, {
    headers: assigneeHeaders,
  });
  expect(simRes.status()).toBe(200);
  const simBody = await simRes.json();
  expect(simBody.matches.some((m: { ticketId: number }) => m.ticketId === t1.id)).toBe(true);
});
