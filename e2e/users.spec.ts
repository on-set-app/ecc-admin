import { expect, test, type Page } from '@playwright/test';

const ADMIN_EMAIL = process.env.ADMIN_E2E_EMAIL ?? 'admin@onset.dev';
const ADMIN_PASSWORD = process.env.ADMIN_E2E_PASSWORD ?? 'onset-admin-dev-2026';
// Seeded verified producer (ecc-backend E2E_ACCOUNTS.PRODUCER_VERIFIED).
const SEEDED_PRODUCER_PHONE = '01000000001';
// First talent of the rich cohort (prisma/seed/rich): producers take indexes
// 0–9, talents start at 10, so richDevPhone(10) is this one. Every rich talent
// is seeded with at least two photos.
const SEEDED_TALENT_PHONE = '01010000010';

async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(ADMIN_EMAIL);
  await page.getByLabel('Password').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/projects$/);
}

test('admin finds a user by phone and opens the person page', async ({ page }) => {
  await signIn(page);
  await page.getByRole('link', { name: 'Users' }).click();
  // First visit compiles the route on a cold dev server — allow for it.
  await expect(page).toHaveURL(/\/users$/, { timeout: 30_000 });

  // Everyone is listed before any search; the seed has many more than one.
  const rows = page.getByRole('table').locator('tbody tr.ant-table-row');
  await expect(rows.first()).toBeVisible();
  expect(await rows.count()).toBeGreaterThan(1);
  await expect(page.getByText(/\d+ users/)).toBeVisible();

  await page.getByPlaceholder(/Phone/).fill(SEEDED_PRODUCER_PHONE);
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page).toHaveURL(/\/users\?q=01000000001$/);

  const firstRow = rows.first();
  await expect(firstRow).toContainText('+201000000001');
  await expect(page.getByText('1 user', { exact: true })).toBeVisible();
  await firstRow.click();

  await expect(page).toHaveURL(/\/users\/[\w-]+$/);
  await expect(page.getByTestId('user-name')).toBeVisible();
  await expect(page.getByTestId('identity-card')).toContainText('+201000000001');
  await expect(page.getByText('Reports received', { exact: false }).first()).toBeVisible();
});

test("a talent's person page shows the published gallery", async ({ page }) => {
  await signIn(page);
  await page.goto(`/users?q=${SEEDED_TALENT_PHONE}`);

  const firstRow = page.getByRole('table').locator('tbody tr.ant-table-row').first();
  await expect(firstRow).toBeVisible({ timeout: 30_000 });
  await firstRow.click();
  await expect(page).toHaveURL(/\/users\/[\w-]+$/);

  const gallery = page.getByTestId('media-gallery');
  await expect(gallery).toBeVisible();
  await expect(gallery.getByText(/Photos \(\d+\)/)).toBeVisible();
  await expect(gallery.getByText('primary')).toBeVisible();

  // The dev stub must actually serve the bytes — a row whose file is missing
  // renders the "image not available" placeholder instead of the photo.
  const firstPhoto = gallery.locator('img').first();
  await expect(firstPhoto).toBeVisible();
  expect(await firstPhoto.getAttribute('src')).toContain('/v1/media/dev/');
  const loaded = await firstPhoto.evaluate((img: HTMLImageElement) => img.naturalWidth > 0);
  expect(loaded).toBe(true);
});
