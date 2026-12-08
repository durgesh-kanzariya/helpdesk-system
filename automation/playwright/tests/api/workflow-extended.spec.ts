import { test, expect } from '../../fixtures/test-fixtures';
import { request as playwrightRequest } from '@playwright/test';

test('extended Phase B/C/D workflow: custom fields, auto-assign, comments, attachments, reject, visit, reports', async ({
  request,
  adminAuth,
  userAuth,
  secondUserAuth,
}) => {
  // 1. Create a Housekeeping-style category with dynamic fields + Scheduled Visit + 2 subcategories
  const catRes = await request.post('/api/categories', {
    headers: adminAuth.headers,
    data: {
      name: `Housekeeping-${Date.now()}`,
      description: 'Building and facility maintenance',
      supportsScheduledVisit: true,
      fieldSchema: [
        { key: 'building', label: 'Building', required: true },
        { key: 'floor', label: 'Floor', required: true },
        { key: 'room', label: 'Room', required: true },
      ],
    },
  });
  expect(catRes.status()).toBe(201);
  const category = await catRes.json();

  const subRes = await request.post(`/api/categories/${category.id}/subcategories`, {
    headers: adminAuth.headers,
    data: {
      name: 'Plumbing',
      description: 'Leaks and pipe repairs',
      defaultPriority: 'High',
    },
  });
  expect(subRes.status()).toBe(201);
  const sub = await subRes.json();

  // Create a second category for testing category-change auto-reassignment
  const otherCatRes = await request.post('/api/categories', {
    headers: adminAuth.headers,
    data: { name: `OtherDept-${Date.now()}`, supportsScheduledVisit: false },
  });
  const otherCat = await otherCatRes.json();
  const otherSubRes = await request.post(`/api/categories/${otherCat.id}/subcategories`, {
    headers: adminAuth.headers,
    data: { name: 'General', defaultPriority: 'Low' },
  });
  const otherSub = await otherSubRes.json();

  // 2. Promote secondUserAuth to Assignee and map ONLY to Housekeeping category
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
        data: { categoryIds: [category.id] },
      })
    ).status()
  ).toBe(204);

  const assigneeLogin = await request.post('/api/auth/login', {
    data: { email: secondUserAuth.email, password: secondUserAuth.password },
  });
  const assigneeHeaders = {
    Authorization: `Bearer ${(await assigneeLogin.json()).accessToken}`,
  };

  // 3. Missing required dynamic fields -> 400
  const missingFields = await request.post('/api/tickets', {
    headers: userAuth.headers,
    data: {
      title: 'Water leak',
      description: 'Pantry tap leaking',
      categoryId: category.id,
      subCategoryId: sub.id,
    },
  });
  expect(missingFields.status()).toBe(400);

  // 4. Valid ticket creation -> auto-assigned to secondUserAuth, unique ReferenceCode & DueAtUtc
  const createdRes = await request.post('/api/tickets', {
    headers: userAuth.headers,
    data: {
      title: 'Water leak in pantry',
      description: 'Tap is dripping continuously',
      categoryId: category.id,
      subCategoryId: sub.id,
      customFields: { building: 'HQ', floor: '2', room: 'Pantry' },
    },
  });
  expect(createdRes.status()).toBe(201);
  const ticket = await createdRes.json();
  expect(ticket.referenceCode).toMatch(/^HD-\d{4}-\d{4,}$/);
  expect(ticket.assignedUserId).toBe(secondUserAuth.userId);
  expect(ticket.customFields).toEqual({ building: 'HQ', floor: '2', room: 'Pantry' });

  // 5. Scheduled visit date by Assignee
  const visitIso = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
  expect(
    (
      await request.patch(`/api/tickets/${ticket.id}/scheduled-visit`, {
        headers: assigneeHeaders,
        data: { scheduledVisitDateUtc: visitIso },
      })
    ).status()
  ).toBe(204);

  // 6. Comments: Public vs Internal Note visibility
  expect(
    (
      await request.post(`/api/tickets/${ticket.id}/comments`, {
        headers: userAuth.headers,
        data: { body: 'Please fix soon', isInternal: true },
      })
    ).status()
  ).toBe(403);

  expect(
    (
      await request.post(`/api/tickets/${ticket.id}/comments`, {
        headers: userAuth.headers,
        data: { body: 'Please fix soon', isInternal: false },
      })
    ).status()
  ).toBe(201);

  expect(
    (
      await request.post(`/api/tickets/${ticket.id}/comments`, {
        headers: assigneeHeaders,
        data: { body: 'Vendor parts needed', isInternal: true },
      })
    ).status()
  ).toBe(201);

  const reqComments = await (
    await request.get(`/api/tickets/${ticket.id}/comments`, { headers: userAuth.headers })
  ).json();
  expect(reqComments).toHaveLength(1);
  expect(reqComments[0].isInternal).toBe(false);

  const agentComments = await (
    await request.get(`/api/tickets/${ticket.id}/comments`, { headers: assigneeHeaders })
  ).json();
  expect(agentComments).toHaveLength(2);

  // 7. Attachments: reject .exe, accept .txt and download
  const uploadCtx = await playwrightRequest.newContext({
    baseURL: 'http://127.0.0.1:5121',
    extraHTTPHeaders: { Authorization: userAuth.headers.Authorization },
  });
  const badUpload = await uploadCtx.post(`/api/tickets/${ticket.id}/attachments`, {
    multipart: {
      file: { name: 'malware.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('MZ') },
    },
  });
  expect(badUpload.status()).toBe(400);

  const goodUpload = await uploadCtx.post(`/api/tickets/${ticket.id}/attachments`, {
    multipart: {
      file: { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('Leak photo notes') },
    },
  });
  expect(goodUpload.status()).toBe(201);
  const att = await goodUpload.json();
  await uploadCtx.dispose();

  const downloadRes = await request.get(`/api/tickets/${ticket.id}/attachments/${att.id}/download`, {
    headers: assigneeHeaders,
  });
  expect(downloadRes.status()).toBe(200);
  expect((await downloadRes.body()).toString()).toBe('Leak photo notes');

  // 8. Approval Rejection -> returns to InProgress with reason
  expect(
    (
      await request.patch(`/api/tickets/${ticket.id}/status`, {
        headers: assigneeHeaders,
        data: { status: 'InProgress' },
      })
    ).status()
  ).toBe(204);
  expect(
    (
      await request.patch(`/api/tickets/${ticket.id}/status`, {
        headers: assigneeHeaders,
        data: { status: 'Blocked', blockingReason: 'WaitingForApproval' },
      })
    ).status()
  ).toBe(204);
  expect(
    (
      await request.post(`/api/tickets/${ticket.id}/reject`, {
        headers: adminAuth.headers,
        data: { reason: 'Need cost estimate first' },
      })
    ).status()
  ).toBe(204);
  const afterReject = await (
    await request.get(`/api/tickets/${ticket.id}`, { headers: adminAuth.headers })
  ).json();
  expect(afterReject.status).toBe('InProgress');

  // 9. Category change when Assignee isn't in new category -> unassigns & resets to New
  expect(
    (
      await request.patch(`/api/tickets/${ticket.id}/category`, {
        headers: assigneeHeaders,
        data: { categoryId: otherCat.id, subCategoryId: otherSub.id },
      })
    ).status()
  ).toBe(204);
  const afterCatChange = await (
    await request.get(`/api/tickets/${ticket.id}`, { headers: adminAuth.headers })
  ).json();
  expect(afterCatChange.assignedUserId).toBeNull();
  expect(afterCatChange.status).toBe('New');

  // 10. Admin Reports endpoint
  const reportRes = await request.get('/api/tickets/reports', { headers: adminAuth.headers });
  expect(reportRes.status()).toBe(200);
  const report = await reportRes.json();
  expect(report.totalTickets).toBeGreaterThanOrEqual(1);
  expect(Array.isArray(report.byCategory)).toBe(true);
});
