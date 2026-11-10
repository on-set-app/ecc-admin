import { expect, test, type Page } from '@playwright/test';

import { mockMetrics } from './fixtures/metrics';

// Metrics come from contract-shaped fixtures (route interception) so these
// UI checks run against any backend; sign-in uses the real dev API.
const ADMIN_EMAIL = process.env.ADMIN_E2E_EMAIL ?? 'admin@onset.dev';
const ADMIN_PASSWORD = process.env.ADMIN_E2E_PASSWORD ?? 'onset-admin-dev-2026';

async function signIn(page: Page) {
  await mockMetrics(page);
  await page.goto('/login');
  await page.getByLabel('Email').fill(ADMIN_EMAIL);
  await page.getByLabel('Password').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);
}

test('Insights: range switch updates the URL; map, chart and funnel render', async ({ page }) => {
  await signIn(page);
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Insights' })
    .click();
  await expect(page.getByRole('heading', { name: 'Insights', level: 1 })).toBeVisible();

  const range = page.getByRole('radiogroup', { name: 'Date range' });
  await range.getByText('90D').click();
  await expect(page).toHaveURL(/\/insights\?range=90d$/);
  await expect(page.getByText(/Last 90 days vs the 90 days before/i)).toBeVisible();

  await expect(page.locator('[data-governorate]')).toHaveCount(27);
  await expect(
    page.getByRole('group', { name: /Applications vs bookings accepted chart/ }),
  ).toBeVisible();
  await expect(page.getByText('Offers accepted', { exact: true })).toBeVisible();

  // Keyboard focus on a hex shows its tooltip.
  await page.locator('[data-governorate="Cairo"]').focus();
  await expect(page.getByText('Share')).toBeVisible();

  // The map metric is URL state too, alongside the range.
  await page.getByRole('radiogroup', { name: 'Map metric' }).getByText('Live projects').click();
  await expect(page).toHaveURL(/range=90d/);
  await expect(page).toHaveURL(/map=projects/);
  await expect(page.locator('[data-governorate="Cairo"]')).toHaveAttribute(
    'aria-label',
    /live projects?$/,
  );

  // A shared link keeps its range.
  await page.goto('/insights?range=12m');
  await expect(page.getByText(/Last 12 months vs/i)).toBeVisible();
});

test('Team: heatmap has 168 cells and the range lives in the URL', async ({ page }) => {
  await signIn(page);
  await page.goto('/team?range=7d');
  await expect(page.getByRole('heading', { name: 'Team', level: 1 })).toBeVisible();
  await expect(page.getByRole('grid', { name: /decisions by weekday and hour/i })).toBeVisible();
  await expect(page.locator('[role="gridcell"]')).toHaveCount(168);
  await expect(page.getByRole('cell', { name: '40' })).toBeVisible();

  await page.getByRole('radiogroup', { name: 'Date range' }).getByText('30D').click();
  await expect(page).toHaveURL(/\/team\?range=30d$/);

  // Arrow keys move through the grid and the tooltip follows.
  await page.locator('[data-cell="0-9"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-cell="0-10"]')).toBeFocused();
});
