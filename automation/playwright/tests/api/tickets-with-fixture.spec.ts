import { test, expect } from '../../fixtures/test-fixtures';

test('requesters can edit new tickets and administrators can edit users and catalog entries', async ({ request, userAuth, adminAuth }) => {
  const created = await request.post('/api/tickets', { headers: userAuth.headers, data: {
    title: 'Created through fixture', description: 'Initial', categoryId: 1, subCategoryId: 1
  } });
  expect(created.status()).toBe(201);
  const ticket = await created.json();
  expect(ticket).toMatchObject({ status: 'New', priority: 'High', assignedUserId: null });

  const edit = await request.patch(`/api/tickets/${ticket.id}/details`, { headers: userAuth.headers,
    data: { title: 'Updated by requester', description: 'Updated details' } });
  expect(edit.status()).toBe(204);

  const category = await request.post('/api/categories', { headers: adminAuth.headers,
    data: { name: `Playwright ${Date.now()}` } });
  expect(category.status()).toBe(201);
  const categoryId = (await category.json()).id;
  const subcategory = await request.post(`/api/categories/${categoryId}/subcategories`, { headers: adminAuth.headers,
    data: { name: 'General', defaultPriority: 'Critical' } });
  expect(subcategory.status()).toBe(201);
  const subCategoryId = (await subcategory.json()).id;

  expect((await request.patch(`/api/tickets/${ticket.id}/category`, { headers: userAuth.headers,
    data: { categoryId, subCategoryId } })).status()).toBe(403);
  expect((await request.get('/api/users', { headers: userAuth.headers })).status()).toBe(403);
  expect((await request.patch(`/api/tickets/${ticket.id}/category`, { headers: adminAuth.headers,
    data: { categoryId, subCategoryId } })).status()).toBe(204);

  const updated = await request.get(`/api/tickets/${ticket.id}`, { headers: adminAuth.headers });
  expect(await updated.json()).toMatchObject({ title: 'Updated by requester', priority: 'Critical', categoryId, subCategoryId });

  const history = await request.get(`/api/tickets/${ticket.id}/history`, { headers: adminAuth.headers });
  expect((await history.json()).map((entry: { eventType: string }) => entry.eventType)).toEqual(expect.arrayContaining([
    'TicketDetailsUpdated', 'CategoryChanged', 'SubCategoryChanged', 'PriorityChanged'
  ]));
});
