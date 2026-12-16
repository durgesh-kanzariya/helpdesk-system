import { test, expect } from '../../fixtures/test-fixtures';
import { createFakeUser } from '../../utils/test-data';

const UI_URL = 'http://localhost:5173';

test.describe('Profile & AI Assistant UI', () => {
  test('Requester updates display name on /profile and change persists on reload', async ({
    page,
    userAuth,
  }) => {
    const updatedName = createFakeUser().name;

    await page.goto(`${UI_URL}/login`);
    await page.getByTestId('login-email').fill(userAuth.email);
    await page.getByTestId('login-password').fill(userAuth.password);
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/requester/);

    await page.goto(`${UI_URL}/profile`);
    await expect(page.getByTestId('profile-name-input')).toBeVisible();

    await page.getByTestId('profile-name-input').fill(updatedName);
    await page.getByTestId('profile-save-btn').click();

    await expect(page.getByText('Your profile name has been updated.')).toBeVisible();

    await page.reload();
    await expect(page.getByTestId('profile-name-input')).toHaveValue(updatedName);
  });

  test('AI Assistant displays troubleshooting steps and prefills /requests/new with location fields', async ({
    page,
    request,
    secondUserAuth,
  }) => {
    // Query real categories so the mocked draft IDs match the seeded test database
    const catRes = await request.get('/api/categories', { headers: secondUserAuth.headers });
    expect(catRes.status()).toBe(200);
    const categories = (await catRes.json()) as Array<{
      id: number;
      name: string;
      subCategories: Array<{ id: number; name: string }>;
    }>;
    const hkCategory =
      categories.find((c) => c.name.toLowerCase().includes('housekeeping')) ?? categories[0];
    const subCategory = hkCategory?.subCategories?.[0];

    await page.route('**/api/ai/assist', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          reply: 'Try checking the thermostat setpoint and circuit breaker before submitting a ticket.',
          suggestedSteps: [
            'Confirm thermostat mode is set to Cool.',
            'Check whether adjacent rooms are also warm.',
          ],
          usedFallback: false,
          ticketDraft: {
            title: 'AC Not Cooling in Room 403',
            description: 'Air conditioning unit in Building A, Floor 4, Room 403 is blowing warm air.',
            categoryId: hkCategory.id,
            categoryName: hkCategory.name,
            subCategoryId: subCategory?.id ?? null,
            subCategoryName: subCategory?.name ?? null,
            priority: 'Medium',
            isSafetyHazard: false,
            customFields: {
              building: 'A',
              floor: '4',
              room: '403',
            },
          },
        }),
      });
    });

    await page.goto(`${UI_URL}/login`);
    await page.getByTestId('login-email').fill(secondUserAuth.email);
    await page.getByTestId('login-password').fill(secondUserAuth.password);
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/requester/);

    await page.goto(`${UI_URL}/assistant`);
    await page
      .getByTestId('ai-chat-input')
      .fill('AC in Room 403, Floor 4, Building A is not cooling');
    await page.getByTestId('ai-chat-send').click();

    await expect(
      page.getByText('Try checking the thermostat setpoint and circuit breaker before submitting a ticket.')
    ).toBeVisible();
    await expect(page.getByText('Confirm thermostat mode is set to Cool.')).toBeVisible();

    await page.getByTestId('ai-create-ticket-btn').click();

    await expect(page).toHaveURL(/\/requests\/new/);
    await expect(page.getByTestId('create-ticket-title')).toHaveValue('AC Not Cooling in Room 403');
    await expect(page.getByTestId('create-ticket-description')).toHaveValue(
      'Air conditioning unit in Building A, Floor 4, Room 403 is blowing warm air.'
    );
    await expect(page.getByLabel(/Building/i)).toHaveValue('A');
    await expect(page.getByLabel(/Floor/i)).toHaveValue('4');
    await expect(page.getByLabel(/Room/i)).toHaveValue('403');
  });

  test('Assignee sees AI Summarize and Similar Assigned buttons while Requester does not', async ({
    page,
    request,
    adminAuth,
    userAuth,
    secondUserAuth,
  }) => {
    const cat = await (
      await request.post('/api/categories', {
        headers: adminAuth.headers,
        data: { name: `UI AI Cat ${Date.now()}`, description: 'Isolated UI AI test category' },
      })
    ).json();
    const sub = await (
      await request.post(`/api/categories/${cat.id}/subcategories`, {
        headers: adminAuth.headers,
        data: { name: `UI AI Sub ${Date.now()}`, defaultPriority: 'Medium' },
      })
    ).json();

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

    const t1 = await (
      await request.post('/api/tickets', {
        headers: userAuth.headers,
        data: {
          title: 'Printer paper jam on Floor 2',
          description: 'Shared printer on Floor 2 keeps jamming.',
          categoryId: cat.id,
          subCategoryId: sub.id,
        },
      })
    ).json();

    const t2 = await (
      await request.post('/api/tickets', {
        headers: userAuth.headers,
        data: {
          title: 'Printer offline on Floor 2',
          description: 'Shared printer on Floor 2 is not printing after paper jam.',
          categoryId: cat.id,
          subCategoryId: sub.id,
        },
      })
    ).json();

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

    // 1. Requester should NOT see AI Summarize or Similar buttons
    await page.goto(`${UI_URL}/login`);
    await page.getByTestId('login-email').fill(userAuth.email);
    await page.getByTestId('login-password').fill(userAuth.password);
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/requester/);

    await page.goto(`${UI_URL}/requests/${t2.id}`);
    await expect(page.getByRole('heading', { name: 'Printer offline on Floor 2' })).toBeVisible();
    await expect(page.getByTestId('ai-summarize-btn')).toHaveCount(0);
    await expect(page.getByTestId('ai-similar-btn')).toHaveCount(0);

    await page.getByTestId('logout-button').click();
    await expect(page).toHaveURL(/\/login/);

    // 2. Assignee sees both buttons and gets summary + similar match
    await page.getByTestId('login-email').fill(secondUserAuth.email);
    await page.getByTestId('login-password').fill(secondUserAuth.password);
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/assignee/);

    await page.goto(`${UI_URL}/requests/${t2.id}`);
    await expect(page.getByTestId('ai-summarize-btn')).toBeVisible();
    await expect(page.getByTestId('ai-similar-btn')).toBeVisible();

    await page.getByTestId('ai-summarize-btn').click();
    await expect(page.getByTestId('ai-summary-card')).toBeVisible();

    await page.getByTestId('ai-similar-btn').click();
    await expect(page.getByTestId('ai-similar-card')).toBeVisible();
    await expect(page.getByText(/Printer paper jam on Floor 2/)).toBeVisible();
  });
});
