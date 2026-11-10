import { expect, test, type Page } from '@playwright/test';

// Needs the backend /v1/admin/metrics/** endpoints (Control Room phase B).
const ADMIN_EMAIL = process.env.ADMIN_E2E_EMAIL ?? 'admin@onset.dev';
const ADMIN_PASSWORD = process.env.ADMIN_E2E_PASSWORD ?? 'onset-admin-dev-2026';

async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(ADMIN_EMAIL);
  await page.getByLabel('Password').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);
}

test('sign-in lands on the Command Center with all four queues', async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Command Center', level: 1 })).toBeVisible();

  const queues = page.getByRole('region', { name: 'Queues' });
  for (const name of ['Projects', 'Verifications', 'Reports', 'Bookings']) {
    await expect(queues.getByRole('article', { name: new RegExp(name, 'i') })).toBeVisible({
      timeout: 15_000,
    });
  }
  await expect(queues.getByRole('link', { name: /Review the .* queue/ })).toHaveCount(4);

  // The KPI strip and live feed render (data or a friendly empty state).
  await expect(page.getByRole('heading', { name: 'Last 7 days' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Live activity' })).toBeVisible();
  // Header live pill reports a successful poll.
  await expect(page.getByRole('status', { name: /Live, updated/ })).toBeVisible();
});

test('the bell opens the notification drawer with its tabs', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: /^Notifications/ }).click();

  const drawer = page.getByRole('dialog');
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole('heading', { name: 'Notifications' })).toBeVisible();
  for (const tab of ['All', 'Projects', 'Reports', 'Verifications']) {
    await expect(drawer.getByRole('button', { name: new RegExp(`^${tab}`) })).toBeVisible();
  }
  await expect(drawer.getByRole('button', { name: 'Mark all as read' })).toBeVisible();

  await drawer.getByRole('button', { name: 'Close' }).click();
  await expect(drawer).toBeHidden();
});

test('the queue review link opens the queue', async ({ page }) => {
  await signIn(page);
  await page.getByRole('link', { name: 'Review the reports queue' }).click();
  await expect(page).toHaveURL(/\/reports$/);
});
