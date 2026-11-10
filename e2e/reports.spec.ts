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

test('reports queue renders with filters and opens a report drawer', async ({ page }) => {
  await signIn(page);
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Reports' })
    .click();
  await expect(page).toHaveURL(/\/reports$/);
  await expect(page.getByRole('heading', { name: 'Reports' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Priority' })).toBeVisible();

  // Read-only: the dev DB holds at least one OPEN report (filed via the talent
  // API). Asserting presence keeps this from passing vacuously when the query
  // silently breaks. Resolving would mutate dev data.
  const rows = page.getByRole('table').locator('tbody tr.ant-table-row');
  await expect(rows.first()).toBeVisible();
  await rows.first().click();
  const drawer = page.getByRole('dialog');
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText('Reporter notes')).toBeVisible();
  await expect(drawer.getByRole('button', { name: 'Resolve' })).toBeVisible();
  await drawer.getByRole('button', { name: 'Resolve' }).click();
  await page
    .getByRole('dialog')
    .filter({ hasText: 'Resolve report' })
    .getByRole('button', { name: 'Resolve' })
    .click();
  await expect(page.getByText('Pick an action')).toBeVisible();
});
