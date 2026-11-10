import { expect, test, type Page } from '@playwright/test';

const ADMIN_EMAIL = process.env.ADMIN_E2E_EMAIL ?? 'admin@onset.dev';
const ADMIN_PASSWORD = process.env.ADMIN_E2E_PASSWORD ?? 'onset-admin-dev-2026';

async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(ADMIN_EMAIL);
  await page.getByLabel('Password').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  // Sign-in lands on the Command Center.
  await expect(page).toHaveURL(/\/$/);
}

test('verification queue lists applicants and opens a review drawer', async ({ page }) => {
  await signIn(page);
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Verifications' })
    .click();
  await expect(page).toHaveURL(/\/verifications$/);
  await expect(page.getByRole('heading', { name: 'Verifications' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Applicant' })).toBeVisible();

  // Read-only: the dev DB must hold at least one pending verification (seed +
  // app uploads do). Asserting presence keeps this from passing vacuously when
  // the query silently breaks. Deciding would mutate dev data.
  const rows = page.getByRole('table').locator('tbody tr.ant-table-row');
  await expect(rows.first()).toBeVisible();
  await rows.first().click();
  const drawer = page.getByRole('dialog');
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText('Applicant')).toBeVisible();
  await expect(drawer.getByRole('button', { name: 'Approve' })).toBeVisible();
  await expect(drawer.getByRole('button', { name: 'Reject' })).toBeVisible();
});
