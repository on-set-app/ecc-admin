import { expect, test, type Page } from '@playwright/test';

const ADMIN_EMAIL = process.env.ADMIN_E2E_EMAIL ?? 'admin@onset.dev';
const ADMIN_PASSWORD = process.env.ADMIN_E2E_PASSWORD ?? 'onset-admin-dev-2026';
// Seeded verified producer (ecc-backend E2E_ACCOUNTS.PRODUCER_VERIFIED).
const SEEDED_PRODUCER_PHONE = '01000000001';
// First talent of the rich cohort (prisma/seed/rich): producers take indexes
// 0–9, talents start at 10, so richDevPhone(10) is this one. Every rich talent
// is seeded with at least two photos.
const SEEDED_TALENT_PHONE = '01010000010';
// The backend this admin build talks to (dev stack, seeded DB). Distinct
// from ADMIN_BASE_URL (playwright.config.ts), which is this app's own :3001.
const BACKEND_URL = process.env.ONSET_BACKEND_URL ?? 'http://127.0.0.1:3000/v1';
// Dev OTP bypass — see ecc-backend src/modules/auth/otp/otp.service.ts.
const DEV_OTP_CODE = '000000';

async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(ADMIN_EMAIL);
  await page.getByLabel('Password').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  // Sign-in lands on the Command Center.
  await expect(page).toHaveURL(/\/$/);
}

/**
 * Signs up a fresh talent on a throwaway +2010999… number (outside the
 * seed's 010000xxxxx / 010100xxxxx ranges) and immediately self-deletes it,
 * so the admin restore flow has a real Deleted account to work with without
 * touching seeded fixtures.
 */
async function createAndDeleteThrowawayTalent(): Promise<{
  phoneLocal: string;
  phoneE164: string;
}> {
  const unique = Date.now().toString().slice(-5).padStart(5, '0');
  const phoneE164 = `+2010999${unique}`;
  const phoneLocal = `010999${unique}`;

  const requestRes = await fetch(`${BACKEND_URL}/auth/otp/request`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ phone: phoneE164 }),
  });
  if (!requestRes.ok) {
    throw new Error(`otp/request failed: ${requestRes.status} ${await requestRes.text()}`);
  }

  const verifyRes = await fetch(`${BACKEND_URL}/auth/otp/verify`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ phone: phoneE164, code: DEV_OTP_CODE }),
  });
  if (!verifyRes.ok) {
    throw new Error(`otp/verify failed: ${verifyRes.status} ${await verifyRes.text()}`);
  }
  const { accessToken } = (await verifyRes.json()) as { accessToken: string };

  const deleteRes = await fetch(`${BACKEND_URL}/me`, {
    method: 'DELETE',
    headers: { authorization: `Bearer ${accessToken}` },
  });
  if (!deleteRes.ok && deleteRes.status !== 204) {
    throw new Error(`DELETE /me failed: ${deleteRes.status} ${await deleteRes.text()}`);
  }

  return { phoneLocal, phoneE164 };
}

test('admin finds a user by phone and opens the person page', async ({ page }) => {
  await signIn(page);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Users' }).click();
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

test('admin restores a self-deleted account and sees it active again', async ({ page }) => {
  const { phoneLocal, phoneE164 } = await createAndDeleteThrowawayTalent();

  await signIn(page);
  await page.goto(`/users?q=${phoneLocal}`);

  const firstRow = page.getByRole('table').locator('tbody tr.ant-table-row').first();
  await expect(firstRow).toBeVisible({ timeout: 30_000 });
  await firstRow.click();
  await expect(page).toHaveURL(/\/users\/[\w-]+$/);
  await expect(page.getByTestId('identity-card')).toContainText(phoneE164);

  // Deleted state: the restore panel replaces the suspension controls and
  // names when the account was locked.
  const restoreControls = page.getByTestId('restore-controls');
  await expect(restoreControls).toBeVisible();
  await expect(restoreControls.getByText(/Deleted on/)).toBeVisible();
  await expect(page.getByTestId('suspension-controls')).not.toBeVisible();

  await restoreControls.getByRole('button', { name: 'Restore account' }).click();
  await page.getByRole('button', { name: 'Restore', exact: true }).click();

  // Active again: restore panel gone, suspension controls back, and a
  // second restore attempt is no longer possible (409 — nothing to undo).
  await expect(page.getByTestId('restore-controls')).not.toBeVisible();
  await expect(page.getByTestId('suspension-controls')).toBeVisible();
});
