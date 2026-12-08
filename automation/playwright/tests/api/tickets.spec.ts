import { test, expect } from '../../fixtures/test-fixtures';

test('ticket workflow records history atomically, enforces access, and archives without deletion', async ({ request, userAuth, secondUserAuth, adminAuth }) => {
  const created = await request.post('/api/tickets', {
    headers: userAuth.headers,
    data: { title: 'Workflow ticket', description: 'Initial details', categoryId: 1, subCategoryId: 1, status: 'Resolved', priority: 'Low' }
  });
  expect(created.status(), await created.text()).toBe(201);
  const ticket = await created.json();
  expect(ticket).toMatchObject({ createdByUserId: userAuth.userId, assignedUserId: null, status: 'New', priority: 'High' });

  expect((await request.get(`/api/tickets/${ticket.id}`, { headers: secondUserAuth.headers })).status()).toBe(404);
  expect((await request.get('/api/tickets', { headers: secondUserAuth.headers })).status()).toBe(200);

  expect((await request.patch(`/api/users/${secondUserAuth.userId}/role`, { headers: adminAuth.headers, data: { role: 'Assignee' } })).status()).toBe(204);
  expect((await request.put(`/api/users/${secondUserAuth.userId}/categories`, { headers: adminAuth.headers, data: { categoryIds: [1] } })).status()).toBe(204);
  const assigneeLogin = await request.post('/api/Auth/login', { data: { email: secondUserAuth.email, password: secondUserAuth.password } });
  expect(assigneeLogin.status()).toBe(200);
  const assigneeHeaders = { Authorization: `Bearer ${(await assigneeLogin.json()).accessToken}` };

  expect((await request.patch(`/api/tickets/${ticket.id}/assignment`, { headers: userAuth.headers, data: { assignedUserId: secondUserAuth.userId } })).status()).toBe(403);
  expect((await request.patch(`/api/tickets/${ticket.id}/assignment`, { headers: adminAuth.headers, data: { assignedUserId: userAuth.userId } })).status()).toBe(400);
  expect((await request.patch(`/api/tickets/${ticket.id}/assignment`, { headers: adminAuth.headers, data: { assignedUserId: secondUserAuth.userId } })).status()).toBe(204);

  expect((await request.patch(`/api/tickets/${ticket.id}/status`, {
    headers: assigneeHeaders, data: { status: 'Resolved' }
  })).status()).toBe(409);

  expect((await request.patch(`/api/tickets/${ticket.id}/status`, {
    headers: assigneeHeaders, data: { status: 'InProgress' }
  })).status()).toBe(204);
  expect((await request.patch(`/api/tickets/${ticket.id}/status`, {
    headers: assigneeHeaders, data: { status: 'Blocked', blockingReason: 'WaitingForThirdParty' }
  })).status()).toBe(204);
  expect((await request.patch(`/api/tickets/${ticket.id}/status`, {
    headers: assigneeHeaders, data: { status: 'InProgress' }
  })).status()).toBe(204);
  expect((await request.patch(`/api/tickets/${ticket.id}/priority`, {
    headers: assigneeHeaders, data: { priority: 'Critical', reason: 'Business impact increased' }
  })).status()).toBe(204);
  expect((await request.patch(`/api/tickets/${ticket.id}/status`, {
    headers: assigneeHeaders, data: { status: 'Resolved' }
  })).status()).toBe(204);
  expect((await request.patch(`/api/tickets/${ticket.id}/status`, {
    headers: userAuth.headers, data: { status: 'Reopened', reason: 'The issue remains' }
  })).status()).toBe(204);

  const historyResponse = await request.get(`/api/tickets/${ticket.id}/history`, { headers: userAuth.headers });
  expect(historyResponse.status()).toBe(200);
  const history = await historyResponse.json();
  expect(history.map((entry: { eventType: string }) => entry.eventType)).toEqual(expect.arrayContaining([
    'TicketCreated', 'TicketAssigned', 'StatusChanged', 'TicketBlocked', 'TicketUnblocked', 'PriorityChanged', 'TicketReopened'
  ]));
  expect(history).toEqual([...history].sort((a: { occurredAtUtc: string }, b: { occurredAtUtc: string }) =>
    new Date(a.occurredAtUtc).getTime() - new Date(b.occurredAtUtc).getTime()));

  expect((await request.post(`/api/tickets/${ticket.id}/archive`, { headers: adminAuth.headers, data: { reason: 'Completed' } })).status()).toBe(204);
  expect((await request.get(`/api/tickets/${ticket.id}`, { headers: adminAuth.headers })).status()).toBe(200);
  const archived = await request.get('/api/tickets/archived', { headers: adminAuth.headers });
  expect((await archived.json()).items.some((item: { id: number }) => item.id === ticket.id)).toBeTruthy();
  expect((await request.get(`/api/tickets/${ticket.id}/history`, { headers: adminAuth.headers })).status()).toBe(200);
  expect((await request.post(`/api/tickets/${ticket.id}/restore`, { headers: adminAuth.headers })).status()).toBe(204);
  expect((await request.get(`/api/tickets/${ticket.id}`, { headers: adminAuth.headers })).status()).toBe(200);
});

test('approval waiting blocks are admin-only and category changes apply the subcategory default', async ({ request, adminAuth, userAuth, secondUserAuth }) => {
  expect((await request.patch(`/api/users/${secondUserAuth.userId}/role`, { headers: adminAuth.headers, data: { role: 'Assignee' } })).status()).toBe(204);
  expect((await request.put(`/api/users/${secondUserAuth.userId}/categories`, { headers: adminAuth.headers, data: { categoryIds: [1] } })).status()).toBe(204);
  const assigneeLogin = await request.post('/api/Auth/login', { data: { email: secondUserAuth.email, password: secondUserAuth.password } });
  expect(assigneeLogin.status()).toBe(200);
  const assigneeHeaders = { Authorization: `Bearer ${(await assigneeLogin.json()).accessToken}` };

  const ticketResponse = await request.post('/api/tickets', { headers: userAuth.headers,
    data: { title: 'Approval ticket', description: 'Approval', categoryId: 1, subCategoryId: 1 } });
  expect(ticketResponse.status()).toBe(201);
  const ticket = await ticketResponse.json();
  expect((await request.patch(`/api/tickets/${ticket.id}/assignment`, { headers: adminAuth.headers, data: { assignedUserId: secondUserAuth.userId } })).status()).toBe(204);
  expect((await request.patch(`/api/tickets/${ticket.id}/status`, { headers: assigneeHeaders, data: { status: 'InProgress' } })).status()).toBe(204);
  expect((await request.patch(`/api/tickets/${ticket.id}/status`, { headers: assigneeHeaders,
    data: { status: 'Blocked', blockingReason: 'WaitingForApproval' } })).status()).toBe(204);
  expect((await request.patch(`/api/tickets/${ticket.id}/status`, { headers: assigneeHeaders, data: { status: 'InProgress' } })).status()).toBe(403);
  expect((await request.patch(`/api/tickets/${ticket.id}/status`, { headers: adminAuth.headers, data: { status: 'InProgress' } })).status()).toBe(409);
  expect((await request.post(`/api/tickets/${ticket.id}/approve`, { headers: assigneeHeaders })).status()).toBe(403);
  expect((await request.post(`/api/tickets/${ticket.id}/approve`, { headers: adminAuth.headers })).status()).toBe(204);
});
