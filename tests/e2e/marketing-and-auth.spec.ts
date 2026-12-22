import { test, expect } from '@playwright/test';

test.describe('Phase 0 — Marketing & Dashboard', () => {
  test('landing page renders in light and dark mode with an answer that drives the rays', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Practice before the interview'
    );

    // Switch track, then edit the answer: the counts next to the rays must follow
    await page.getByRole('tab', { name: 'System Design' }).click();
    await expect(page.getByText('Detected')).toBeVisible();
    await page.getByLabel(/edit this answer/i).fill('I would use Redis caching.');
    await expect(page.getByText('Missing', { exact: true })).toBeVisible();

    const toggle = page.getByRole('button', { name: /switch to dark mode|toggle theme/i });
    await toggle.click();
    await expect(page.locator('html')).toHaveClass(/dark/);

    expect(errors).toEqual([]);
  });

  test('/app dashboard and /auth/login render cleanly', async ({ page }) => {
    await page.goto('/app');
    await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible();

    await page.goto('/auth/login');
    await expect(page.getByRole('heading', { name: /sign in to prism: interview/i })).toBeVisible();

    await page.goto('/auth/login?error=otp_expired');
    await expect(page.getByText(/this sign-in attempt has expired/i)).toBeVisible();
    await page.goto('/auth/login?error=Call+this+number');
    await expect(page.getByText(/could not sign you in/i)).toBeVisible();
    await expect(page.getByText('Call this number')).toHaveCount(0);
  });
});
