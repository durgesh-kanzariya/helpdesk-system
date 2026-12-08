import { test, expect } from '../../fixtures/test-fixtures';
import AxeBuilder from '@axe-core/playwright';

const UI_URL = 'http://localhost:5173';

test.describe('HelpDesk UI Smoke & Accessibility @smoke', () => {
  test('Requester registers/logs in, creates a ticket with attachment, and logs out @smoke', async ({
    page,
    userAuth,
  }) => {
    await page.goto(`${UI_URL}/login`);
    await page.getByTestId('login-email').fill(userAuth.email);
    await page.getByTestId('login-password').fill(userAuth.password);
    await page.getByTestId('login-submit').click();

    await expect(page).toHaveURL(/\/requester/);

    // Navigate to New Ticket
    await page.goto(`${UI_URL}/requests/new`);
    await page.getByTestId('create-ticket-title').fill('UI Smoke Test Ticket');
    await page
      .getByTestId('create-ticket-description')
      .fill('Created from Playwright UI smoke test with attachment.');

    // Attach a sample text file
    await page.locator('input[type="file"]').setInputFiles({
      name: 'evidence.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Playwright UI attachment proof'),
    });
    await expect(page.getByText(/evidence\.txt/)).toBeVisible();

    const uploadResponses: Array<{ url: string; status: number }> = [];
    page.on('response', (res) => {
      if (res.url().includes('/attachments')) {
        uploadResponses.push({ url: res.url(), status: res.status() });
      }
    });

    await page.getByTestId('create-ticket-submit').click();

    await expect(page).toHaveURL(/\/requests\/\d+/);
    await expect(page.getByRole('heading', { name: 'UI Smoke Test Ticket' })).toBeVisible();
    await expect(page.getByText(/HD-\d{4}-\d{4,}/).first()).toBeVisible();
    expect(uploadResponses, `Attachment responses: ${JSON.stringify(uploadResponses)}`).toEqual(
      expect.arrayContaining([expect.objectContaining({ status: 201 })])
    );
    await expect(page.getByText('evidence.txt')).toBeVisible();

    // Logout
    await page.getByTestId('logout-button').click();
    await expect(page).toHaveURL(/\/login/);
  });

  test('Admin and Assignee login redirects to their dedicated portals @smoke', async ({
    page,
    request,
    adminAuth,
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

    // Assignee login -> /assignee
    await page.goto(`${UI_URL}/login`);
    await page.getByTestId('login-email').fill(secondUserAuth.email);
    await page.getByTestId('login-password').fill(secondUserAuth.password);
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/assignee/);
    await page.getByTestId('logout-button').click();
    await expect(page).toHaveURL(/\/login/);

    // Admin login -> /admin
    await page.getByTestId('login-email').fill(adminAuth.email);
    await page.getByTestId('login-password').fill(adminAuth.password);
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByText('Category Volume & SLA Report')).toBeVisible();
  });

  test('Login and Requester pages have zero critical WCAG 2.2 accessibility violations @a11y', async ({
    page,
    userAuth,
  }) => {
    await page.goto(`${UI_URL}/login`);
    const loginScan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    const loginCritical = loginScan.violations.filter((v) => v.impact === 'critical');
    expect(loginCritical).toEqual([]);

    await page.getByTestId('login-email').fill(userAuth.email);
    await page.getByTestId('login-password').fill(userAuth.password);
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/requester/);

    const dashScan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    const dashCritical = dashScan.violations.filter((v) => v.impact === 'critical');
    expect(dashCritical).toEqual([]);
  });
});
