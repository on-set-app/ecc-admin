import { expect, test } from '@playwright/test';

// Dev credentials come from ecc-backend `pnpm db:seed` + SEED_ADMIN_PASSWORD.
const ADMIN_EMAIL = process.env.ADMIN_E2E_EMAIL ?? 'admin@onset.dev';
const ADMIN_PASSWORD = process.env.ADMIN_E2E_PASSWORD ?? 'onset-admin-dev-2026';

test('signed-out visit to a queue bounces to login and remembers the target', async ({ page }) => {
  await page.goto('/projects');
  await expect(page).toHaveURL(/\/login\?next=%2Fprojects/);
  await expect(page.getByText('Sign in with your admin email and password.')).toBeVisible();
});

test('wrong password shows the generic error and stays on login', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(ADMIN_EMAIL);
  await page.getByLabel('Password').fill('definitely-not-it-123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Invalid email or password.')).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test('admin signs in, lands on the project review queue, and can sign out', async ({ page }) => {
  await page.goto('/login?next=%2Fprojects');
  await page.getByLabel('Email').fill(ADMIN_EMAIL);
  await page.getByLabel('Password').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.getByRole('heading', { name: 'Project review' })).toBeVisible();
  await expect(page.getByText(ADMIN_EMAIL)).toBeVisible();
  // The table rendered against the real API (header row is enough — the
  // review queue may legitimately be empty).
  await expect(page.getByRole('columnheader', { name: 'Title' })).toBeVisible();

  // Sign out lives in the account menu (header, top right).
  await page.getByRole('button', { name: /Account menu/ }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login/);

  // The session is really gone: a direct visit bounces again.
  await page.goto('/projects');
  await expect(page).toHaveURL(/\/login/);
});
