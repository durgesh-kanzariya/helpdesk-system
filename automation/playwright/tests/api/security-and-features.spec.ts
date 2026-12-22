import { test, expect } from '../../fixtures/test-fixtures';
import { createFakeUser } from '../../utils/test-data';

test.describe('HelpDesk Security, Subcategory Assignment, Notifications & Analytics API', () => {
  test('refresh token rotation, reuse detection, and logout revocation work end-to-end', async ({
    request,
    userAuth,
  }) => {
    const loginRes = await request.post('/api/auth/login', {
      data: { email: userAuth.email, password: userAuth.password },
    });
    expect(loginRes.status()).toBe(200);
    const loginBody = await loginRes.json();
    expect(loginBody.refreshToken).toBeTruthy();

    // Rotate refresh token
    const refreshRes = await request.post('/api/auth/refresh', {
      data: { refreshToken: loginBody.refreshToken },
    });
    expect(refreshRes.status()).toBe(200);
    const rotated = await refreshRes.json();
    expect(rotated.accessToken).toBeTruthy();
    expect(rotated.refreshToken).not.toBe(loginBody.refreshToken);

    // Reusing already-rotated token fails and revokes successor
    const replayRes = await request.post('/api/auth/refresh', {
      data: { refreshToken: loginBody.refreshToken },
    });
    expect(replayRes.status()).toBe(401);

    const revokedSuccessorRes = await request.post('/api/auth/refresh', {
      data: { refreshToken: rotated.refreshToken },
    });
    expect(revokedSuccessorRes.status()).toBe(401);

    // Logout revokes a fresh token
    const login2 = await request.post('/api/auth/login', {
      data: { email: userAuth.email, password: userAuth.password },
    });
    const body2 = await login2.json();
    const logoutRes = await request.post('/api/auth/logout', {
      data: { refreshToken: body2.refreshToken },
    });
    expect(logoutRes.status()).toBe(204);

    const afterLogout = await request.post('/api/auth/refresh', {
      data: { refreshToken: body2.refreshToken },
    });
    expect(afterLogout.status()).toBe(401);
  });

  test('change password, forgot-password anti-enumeration, and admin unlock + audit log work', async ({
    request,
    adminAuth,
    userAuth,
  }) => {
    // Forgot-password always returns 200 to avoid email enumeration
    const forgotKnown = await request.post('/api/auth/forgot-password', {
      data: { email: userAuth.email },
    });
    expect(forgotKnown.status()).toBe(200);

    const forgotUnknown = await request.post('/api/auth/forgot-password', {
      data: { email: `nonexistent-${Date.now()}@example.invalid` },
    });
    expect(forgotUnknown.status()).toBe(200);

    // Change password
    const newPassword = `${userAuth.password}New1!`;
    const wrongCurrent = await request.post('/api/auth/change-password', {
      headers: userAuth.headers,
      data: { currentPassword: 'WrongPassword1!', newPassword },
    });
    expect(wrongCurrent.status()).toBe(400);

    const changed = await request.post('/api/auth/change-password', {
      headers: userAuth.headers,
      data: { currentPassword: userAuth.password, newPassword },
    });
    expect(changed.status()).toBe(204);

    // Lock account with 5 bad attempts -> 423 -> Admin unlock -> 200
    for (let i = 0; i < 5; i++) {
      await request.post('/api/auth/login', {
        data: { email: userAuth.email, password: 'WrongPassword!' },
      });
    }
    const lockedRes = await request.post('/api/auth/login', {
      data: { email: userAuth.email, password: newPassword },
    });
    expect(lockedRes.status()).toBe(423);

    const unlockRes = await request.post(`/api/users/${userAuth.userId}/unlock`, {
      headers: adminAuth.headers,
    });
    expect(unlockRes.status()).toBe(204);

    const unlockedLogin = await request.post('/api/auth/login', {
      data: { email: userAuth.email, password: newPassword },
    });
    expect(unlockedLogin.status()).toBe(200);

    const auditRes = await request.get('/api/users/audit-logs?page=1&pageSize=25', {
      headers: adminAuth.headers,
    });
    expect(auditRes.status()).toBe(200);
    const auditBody = await auditRes.json();
    expect(
      auditBody.items.some(
        (l: { action: string; targetUserId: number }) =>
          l.action === 'AccountUnlocked' && l.targetUserId === userAuth.userId
      )
    ).toBe(true);
  });

  test('subcategory auto-assignment, specialist manual restriction, search, bulk, CSV, notifications, and analytics work', async ({
    request,
    adminAuth,
    userAuth,
  }) => {
    // Create an isolated Category & SubCategory so parallel tests on seeded Categories 1..3 are unaffected
    const catRes = await request.post('/api/categories', {
      headers: adminAuth.headers,
      data: { name: `SpecCat-${Date.now()}` },
    });
    expect(catRes.status()).toBe(201);
    const isolatedCat = await catRes.json();

    const subCatCreateRes = await request.post(`/api/categories/${isolatedCat.id}/subcategories`, {
      headers: adminAuth.headers,
      data: { name: `SpecSub-${Date.now()}`, defaultPriority: 'High' },
    });
    expect(subCatCreateRes.status()).toBe(201);
    const isolatedSub = await subCatCreateRes.json();

    // Register & promote a specialist Assignee mapped ONLY to isolatedSub
    const spec = createFakeUser();
    const specReg = await request.post('/api/auth/register', { data: spec });
    expect(specReg.status()).toBe(201);
    const specUser = await specReg.json();

    try {
      const roleRes = await request.patch(`/api/users/${specUser.id}/role`, {
        headers: adminAuth.headers,
        data: { role: 'Assignee' },
      });
      expect(roleRes.status()).toBe(204);

      const subRes = await request.put(`/api/users/${specUser.id}/subcategories`, {
        headers: adminAuth.headers,
        data: { subCategoryIds: [isolatedSub.id] },
      });
      expect(subRes.status()).toBe(204);

      // Re-saving identical subcategories should not create a duplicate audit log
      const logsBeforeRes = await request.get('/api/users/audit-logs?page=1&pageSize=50', {
        headers: adminAuth.headers,
      });
      const logsBefore = await logsBeforeRes.json();
      const subCountBefore = logsBefore.items.filter(
        (l: { action: string; targetUserId: number }) =>
          l.action === 'SubCategoriesUpdated' && l.targetUserId === specUser.id
      ).length;

      await request.put(`/api/users/${specUser.id}/subcategories`, {
        headers: adminAuth.headers,
        data: { subCategoryIds: [isolatedSub.id] },
      });
      const logsAfterRes = await request.get('/api/users/audit-logs?page=1&pageSize=50', {
        headers: adminAuth.headers,
      });
      const logsAfter = await logsAfterRes.json();
      const subCountAfter = logsAfter.items.filter(
        (l: { action: string; targetUserId: number }) =>
          l.action === 'SubCategoriesUpdated' && l.targetUserId === specUser.id
      ).length;
      expect(subCountAfter).toBe(subCountBefore);

      // Create a Software ticket (Category 2, SubCategory 2) -> must NOT assign to isolated specialist
      const softwareTicketRes = await request.post('/api/tickets', {
        headers: userAuth.headers,
        data: {
          title: `Software Searchable ${Date.now()}`,
          description: 'Need software license renewal',
          categoryId: 2,
          subCategoryId: 2,
        },
      });
      expect(softwareTicketRes.status()).toBe(201);
      const softwareTicket = await softwareTicketRes.json();
      expect(softwareTicket.assignedUserId).not.toBe(specUser.id);

      // Admin manually assigning Software ticket to isolated specialist must be rejected (400)
      const badManualAssign = await request.patch(`/api/tickets/${softwareTicket.id}/assignment`, {
        headers: adminAuth.headers,
        data: { assignedUserId: specUser.id },
      });
      expect(badManualAssign.status()).toBe(400);

      // Create a ticket in isolatedSub -> auto-assigned to specialist
      const laptopTitle = `Specialist Issue ${Date.now()}`;
      const laptopTicketRes = await request.post('/api/tickets', {
        headers: userAuth.headers,
        data: {
          title: laptopTitle,
          description: 'Isolated subcategory test ticket',
          categoryId: isolatedCat.id,
          subCategoryId: isolatedSub.id,
          isSafetyHazard: true,
        },
      });
      expect(laptopTicketRes.status()).toBe(201);
      const laptopTicket = await laptopTicketRes.json();
      expect(laptopTicket.assignedUserId).toBe(specUser.id);

      // Specialist received an in-app notification & can mark all read
      const specLogin = await request.post('/api/auth/login', {
        data: { email: spec.email, password: spec.password },
      });
      const specAuthHeaders = { Authorization: `Bearer ${(await specLogin.json()).accessToken}` };

      const unreadRes = await request.get('/api/notifications/unread-count', {
        headers: specAuthHeaders,
      });
      expect(unreadRes.status()).toBe(200);
      expect((await unreadRes.json()).unreadCount).toBeGreaterThanOrEqual(1);

      const readAllRes = await request.post('/api/notifications/read-all', {
        headers: specAuthHeaders,
      });
      expect(readAllRes.status()).toBe(204);

      // Search & safetyHazardOnly filter
      const searchRes = await request.get(
        `/api/tickets?search=${encodeURIComponent(laptopTitle)}&safetyHazardOnly=true`,
        { headers: adminAuth.headers }
      );
      expect(searchRes.status()).toBe(200);
      const searchBody = await searchRes.json();
      expect(searchBody.items.some((t: { id: number }) => t.id === laptopTicket.id)).toBe(true);

      // Bulk priority update
      const bulkRes = await request.post('/api/tickets/bulk-priority', {
        headers: adminAuth.headers,
        data: { ticketIds: [laptopTicket.id], priority: 'Critical', reason: 'Playwright bulk test' },
      });
      expect(bulkRes.status()).toBe(200);
      expect((await bulkRes.json()).succeededCount).toBe(1);

      // CSV Export
      const csvRes = await request.get('/api/tickets/export', { headers: adminAuth.headers });
      expect(csvRes.status()).toBe(200);
      const csvText = await csvRes.text();
      expect(csvText).toContain('ReferenceCode,Title,Status,Priority');
      expect(csvText).toContain(laptopTitle);

      // Analytics (Admin 200, Requester 403)
      const analyticsAdmin = await request.get('/api/tickets/analytics?days=30', {
        headers: adminAuth.headers,
      });
      expect(analyticsAdmin.status()).toBe(200);
      const analyticsBody = await analyticsAdmin.json();
      expect(analyticsBody.days).toBe(30);
      expect(Array.isArray(analyticsBody.byAssignee)).toBe(true);
      expect(Array.isArray(analyticsBody.bySubcategory)).toBe(true);

      const analyticsRequester = await request.get('/api/tickets/analytics?days=30', {
        headers: userAuth.headers,
      });
      expect(analyticsRequester.status()).toBe(403);
    } finally {
      await request.patch(`/api/users/${specUser.id}/active`, {
        headers: adminAuth.headers,
        data: { isActive: false },
      });
    }
  });
});
