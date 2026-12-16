import { expect, test, type Page } from '@playwright/test';

// Needs the backend /v1/admin/referrals/** endpoints (docs/referral/CONTRACT.md §7).
const ADMIN_EMAIL = process.env.ADMIN_E2E_EMAIL ?? 'admin@onset.dev';
const ADMIN_PASSWORD = process.env.ADMIN_E2E_PASSWORD ?? 'onset-admin-dev-2026';

async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(ADMIN_EMAIL);
  await page.getByLabel('Password').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);
}

test('the sidebar opens Referrals on the codes table', async ({ page }) => {
  await signIn(page);
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Referrals' })
    .click();
  await expect(page).toHaveURL(/\/referrals$/);
  await expect(page.getByRole('heading', { name: 'Referrals', level: 3 })).toBeVisible();
  await expect(page.getByRole('table')).toBeVisible();
});

// The gate stays off until the owner turns it on: this only opens and cancels
// the confirmation, so nothing is written.
test('turning the gate on asks for confirmation first', async ({ page }) => {
  await signIn(page);
  await page.goto('/referrals/settings');
  const gate = page.getByRole('switch', { name: /need a referral code/i });
  await expect(gate).toBeVisible();
  test.skip(await gate.isChecked(), 'The gate is already on in this environment.');

  await gate.click();
  await page.getByRole('button', { name: 'Save' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/cannot create talent accounts/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Discard changes' }).click();
  await expect(gate).not.toBeChecked();
});

test('admin creates a campaign code, pauses, resumes and revokes it', async ({ page }) => {
  const code = `E2E-${Date.now().toString(36).toUpperCase()}`;
  await signIn(page);
  await page.goto('/referrals');

  await page.getByRole('button', { name: 'New campaign code' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Code (optional)').fill(code);
  await form.getByLabel('Label').fill('E2E campaign');
  await form.getByLabel('Seats').fill('3');
  await form.getByRole('button', { name: 'Create code' }).click();

  await expect(page).toHaveURL(/\/referrals\/codes\/[^/?]+\?code=/, { timeout: 30_000 });
  const stored = code.replace(/-/g, '');
  await expect(page.getByTestId('code-title')).toContainText(stored);
  await expect(page.getByText('No one has joined with this code yet.')).toBeVisible();

  await page.getByRole('button', { name: /Pause/ }).click();
  await page.getByRole('button', { name: 'Pause', exact: true }).last().click();
  await expect(page.getByText('Paused', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Resume/ }).click();
  await page.getByRole('button', { name: 'Resume', exact: true }).last().click();
  await expect(page.getByText('Active', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: /Revoke/ }).click();
  const revoke = page.getByRole('dialog');
  await revoke.getByLabel(/Reason/).fill('E2E: cleanup');
  await revoke.getByLabel(/to confirm/).fill(stored);
  await revoke.getByRole('button', { name: 'Revoke code' }).click();
  await expect(page.getByText('Revoked', { exact: true })).toBeVisible();
});
