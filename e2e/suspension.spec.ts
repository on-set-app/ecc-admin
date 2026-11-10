import { expect, test, type Page } from '@playwright/test';

const ADMIN_EMAIL = process.env.ADMIN_E2E_EMAIL ?? 'admin@onset.dev';
const ADMIN_PASSWORD = process.env.ADMIN_E2E_PASSWORD ?? 'onset-admin-dev-2026';
// Seeded secondary talent (ecc-backend E2E_ACCOUNTS.TALENT_SECONDARY). The
// test leaves the account exactly as it found it (unsuspended).
const TARGET_PHONE = '01000000011';

async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(ADMIN_EMAIL);
  await page.getByLabel('Password').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  // Sign-in lands on the Command Center.
  await expect(page).toHaveURL(/\/$/);
}

test('admin suspends a talent with a reason and lifts it again', async ({ page }) => {
  await signIn(page);
  await page.goto('/users?q=' + TARGET_PHONE);
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByRole('table').locator('tbody tr.ant-table-row').first().click();
  await expect(page).toHaveURL(/\/users\/[\w-]+$/, { timeout: 30_000 });

  const controls = page.getByTestId('suspension-controls');
  // Recover if a previous run died mid-way.
  if (await controls.getByRole('button', { name: 'Unsuspend' }).isVisible()) {
    await controls.getByRole('button', { name: 'Unsuspend' }).click();
    await page.getByRole('button', { name: 'Unsuspend', exact: true }).last().click();
    await expect(controls.getByRole('button', { name: 'Suspend account' })).toBeVisible();
  }

  await controls.getByRole('button', { name: 'Suspend account' }).click();
  const modal = page.getByRole('dialog');
  await modal.getByRole('button', { name: 'Suspend' }).click();
  await expect(page.getByText('A reason is required')).toBeVisible();
  await modal.getByLabel('Reason (shown to the user)').fill('E2E: off-platform payment requests');
  await modal.getByRole('button', { name: 'Suspend' }).click();

  await expect(controls.getByText(/Suspended since/)).toBeVisible();
  await expect(controls.getByText('E2E: off-platform payment requests')).toBeVisible();
  await expect(page.getByText('suspended', { exact: true })).toBeVisible();

  await controls.getByRole('button', { name: 'Unsuspend' }).click();
  await page.getByRole('button', { name: 'Unsuspend', exact: true }).last().click();
  await expect(controls.getByRole('button', { name: 'Suspend account' })).toBeVisible();
  await expect(controls.getByText(/Suspended since/)).not.toBeVisible();
});
