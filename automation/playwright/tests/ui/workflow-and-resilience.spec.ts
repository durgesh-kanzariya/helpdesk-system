import { test, expect } from '../../fixtures/test-fixtures';

const UI_URL = 'http://localhost:5173';

test.describe('HelpDesk UI Workflow & Resilience', () => {
  test('Safety hazard rule escalates priority, supports comments, internal notes, and resolution workflow', async ({
    page,
    userAuth,
    adminAuth,
  }) => {
    // 1. Requester logs in and creates a safety-hazard ticket
    await page.goto(`${UI_URL}/login`);
    await page.getByTestId('login-email').fill(userAuth.email);
    await page.getByTestId('login-password').fill(userAuth.password);
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/requester/);

    await page.goto(`${UI_URL}/requests/new`);
    await page.getByTestId('create-ticket-title').fill('Loose cabinet hinge');
    await page
      .getByTestId('create-ticket-description')
      .fill('Cabinet door hinge needs tightening.');
    await page.getByTestId('create-ticket-safety-hazard').check();
    await page.getByTestId('create-ticket-submit').click();

    await expect(page).toHaveURL(/\/requests\/\d+/);
    const ticketUrl = page.url();
    const ticketIdMatch = ticketUrl.match(/\/requests\/(\d+)/);
    expect(ticketIdMatch).not.toBeNull();
    const ticketId = ticketIdMatch![1];

    // Safety hazard badge and escalated High priority are visible
    await expect(page.getByTestId('ticket-safety-hazard-badge')).toBeVisible();
    await expect(page.getByText('High').first()).toBeVisible();

    // Requester posts a public comment
    await page.getByTestId('comment-input').fill('Please check this today.');
    await page.getByTestId('post-comment-btn').click();
    await expect(page.getByText('Please check this today.')).toBeVisible();

    // Logout requester
    await page.getByTestId('logout-button').click();
    await expect(page).toHaveURL(/\/login/);

    // 2. Admin logs in, posts an internal note, starts work, and resolves the ticket
    await page.getByTestId('login-email').fill(adminAuth.email);
    await page.getByTestId('login-password').fill(adminAuth.password);
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/admin/);

    await page.goto(`${UI_URL}/admin/tickets/${ticketId}`);
    await expect(page.getByTestId('ticket-safety-hazard-badge')).toBeVisible();

    await page.getByTestId('comment-internal-checkbox').check();
    await page.getByTestId('comment-input').fill('Internal: dispatched safety inspector.');
    await page.getByTestId('post-comment-btn').click();
    await expect(page.getByText('Internal: dispatched safety inspector.')).toBeVisible();

    await page.getByTestId('start-work-btn').click();
    await expect(page.getByTestId('resolve-ticket-btn')).toBeVisible();

    await page.getByTestId('resolve-ticket-btn').click();
    await expect(page.getByText('Resolved').first()).toBeVisible();
  });

  test('Overdue SLA badge renders when ticket dueAtUtc is in the past under mocked clock', async ({
    page,
    userAuth,
  }) => {
    await page.clock.install();
    await page.clock.setFixedTime(new Date('2030-01-02T12:00:00Z'));

    await page.goto(`${UI_URL}/login`);
    await page.getByTestId('login-email').fill(userAuth.email);
    await page.getByTestId('login-password').fill(userAuth.password);
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/requester/);

    await page.route('**/api/tickets/99999*', async (route) => {
      if (route.request().method() !== 'GET') return route.continue();
      const url = route.request().url();
      if (url.endsWith('/comments') || url.endsWith('/attachments') || url.endsWith('/history')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: '[]',
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 99999,
          referenceCode: 'HD-2030-99999',
          title: 'Mocked Overdue SLA Ticket',
          description: 'Verifies overdue badge rendering with Playwright clock.',
          createdByUserId: 1,
          createdByName: 'Requester',
          assignedUserId: null,
          assignedUserName: null,
          categoryId: 1,
          categoryName: 'Facility & Maintenance',
          subCategoryId: 1,
          subCategoryName: 'Electrical',
          status: 'InProgress',
          priority: 'High',
          blockingReason: null,
          blockingNote: null,
          isSafetyHazard: true,
          supportsScheduledVisit: false,
          customFields: null,
          scheduledVisitDateUtc: null,
          dueAtUtc: '2030-01-01T12:00:00Z',
          isOverdue: true,
          createdAtUtc: '2029-12-31T12:00:00Z',
          updatedAtUtc: '2029-12-31T12:00:00Z',
          archivedAtUtc: null,
        }),
      });
    });

    await page.goto(`${UI_URL}/requests/99999`);
    await expect(page.getByTestId('ticket-overdue-badge')).toBeVisible();
    await expect(page.getByTestId('ticket-safety-hazard-badge')).toBeVisible();
  });

  test('Handles 500 API error gracefully and redirects to /login?expired=true on 401', async ({
    page,
    userAuth,
  }) => {
    await page.goto(`${UI_URL}/login`);
    await page.getByTestId('login-email').fill(userAuth.email);
    await page.getByTestId('login-password').fill(userAuth.password);
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/requester/);

    // Simulate 500 error on my-requests endpoint
    await page.route('**/api/tickets/my-requests*', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Simulated internal server error' }),
      });
    });

    await page.goto(`${UI_URL}/requests`);
    await expect(page.getByText(/Simulated internal server error/i)).toBeVisible({
      timeout: 15000,
    });

    // Now simulate 401 Unauthorized on my-requests -> should clear session & redirect
    await page.unroute('**/api/tickets/my-requests*');
    await page.route('**/api/tickets/my-requests*', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Unauthorized' }),
      });
    });

    await page.reload();
    await expect(page).toHaveURL(/\/login\?expired=true/);
  });
});
