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

// Read-only: opens the first pending project and checks the review surface.
// Approve/reject are covered by backend tests — exercising them here would
// mutate the seeded queue every run.
test('a pending project opens into the review screen with producer context and signals', async ({
  page,
}) => {
  await signIn(page);
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Project review' })
    .click();
  await expect(page).toHaveURL(/\/projects$/);

  const firstTitle = page.getByRole('table').getByRole('link').first();
  await expect(firstTitle).toBeVisible();
  await firstTitle.click();

  await expect(page).toHaveURL(/\/projects\/[\w-]+$/);
  await expect(page.getByText('Back to queue')).toBeVisible();
  await expect(page.getByTestId('signals-card')).toBeVisible();
  await expect(page.getByTestId('producer-card')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reject' })).toBeVisible();

  // Reject opens the reason dialog and refuses an empty reason.
  await page.getByRole('button', { name: 'Reject' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Reject' }).click();
  await expect(page.getByText('A reason is required')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
});
