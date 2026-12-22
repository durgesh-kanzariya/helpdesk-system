import { test, expect } from '../../fixtures/test-fixtures';

const UI_URL = 'http://localhost:5173';

test.describe('HelpDesk New Features UI (Auth, Analytics, Search, Audit Log)', () => {
  test('Requester can access Forgot Password page and change password on /profile', async ({
    page,
    userAuth,
  }) => {
    await page.goto(`${UI_URL}/login`);
    await page.getByRole('link', { name: /Forgot password\?/i }).click();
    await expect(page).toHaveURL(/\/forgot-password/);

    await page.getByTestId('forgot-password-email').fill(userAuth.email);
    await page.getByTestId('forgot-password-submit').click();
    await expect(page.getByText(/password reset link has been sent/i)).toBeVisible();

    await page.goto(`${UI_URL}/login`);
    await page.getByTestId('login-email').fill(userAuth.email);
    await page.getByTestId('login-password').fill(userAuth.password);
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/requester/);

    await page.getByRole('link', { name: /My Profile/i }).click();
    await expect(page).toHaveURL(/\/profile/);

    const nextPassword = `${userAuth.password}New1!`;
    await page.getByTestId('profile-current-password').fill(userAuth.password);
    await page.getByTestId('profile-new-password').fill(nextPassword);
    await page.getByTestId('profile-confirm-password').fill(nextPassword);
    await page.getByTestId('profile-change-password-btn').click();

    await expect(page.getByText(/Your password has been updated/i)).toBeVisible();
  });

  test('Admin can view Analytics, All Tickets search/filters, Security Audit Log, and Notification Bell', async ({
    page,
    adminAuth,
  }) => {
    await page.goto(`${UI_URL}/login`);
    await page.getByTestId('login-email').fill(adminAuth.email);
    await page.getByTestId('login-password').fill(adminAuth.password);
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/admin/);

    // Notification Bell opens
    await page.getByTestId('notification-bell-button').click();
    await expect(page.getByTestId('notification-dropdown')).toBeVisible();
    await page.getByTestId('notification-bell-button').click();

    // Analytics page
    await page.getByRole('link', { name: 'Analytics' }).click();
    await expect(page).toHaveURL(/\/admin\/analytics/);
    await expect(page.getByRole('heading', { name: 'Performance Analytics' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Assignee Performance' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Subcategory Breakdown' })).toBeVisible();

    // All Tickets search, quick filters & Export CSV
    await page.getByRole('link', { name: 'All Tickets' }).click();
    await expect(page).toHaveURL(/\/admin\/tickets/);
    await expect(page.getByTestId('admin-ticket-search')).toBeVisible();
    await expect(page.getByLabel('Filter by subcategory')).toBeVisible();
    await expect(page.getByLabel('Filter by assignee')).toBeVisible();
    await expect(page.getByTestId('filter-from-date')).toBeVisible();
    await expect(page.getByTestId('filter-to-date')).toBeVisible();
    await expect(page.getByTestId('quick-filter-overdue')).toBeVisible();
    await expect(page.getByTestId('export-csv-btn')).toBeVisible();

    // User Management -> Security Audit Log tab
    await page.getByRole('link', { name: 'User Management' }).click();
    await expect(page).toHaveURL(/\/admin\/users/);
    await page.getByTestId('admin-audit-tab').click();
    await expect(page.getByText('Previous → Current')).toBeVisible();

    // My Profile link in sticky sidebar
    await page.getByRole('link', { name: /My Profile/i }).click();
    await expect(page).toHaveURL(/\/profile/);
  });
});
