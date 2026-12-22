import { test, expect } from '@playwright/test';

test.describe('Security', () => {
  test('pages send protective headers and work with them', async ({ page }) => {
    const blocked: string[] = [];
    page.on('console', (m) => {
      if (/content security policy/i.test(m.text())) blocked.push(m.text());
    });
    const response = await page.goto('/');
    const headers = response!.headers();
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(headers['content-security-policy']).not.toContain('unsafe-eval');
    expect(headers['x-content-type-options']).toBe('nosniff');
    for (const path of [
      '/questions',
      '/app',
      '/app/practice/new',
      '/app/settings',
      '/auth/login',
    ]) {
      await page.goto(path);
      await page.waitForLoadState('load');
    }
    expect(blocked).toEqual([]);
  });

  test('the admin page is closed to visitors', async ({ page }) => {
    const response = await page.goto('/admin');
    expect(response!.status()).toBe(404);
  });

  test('candidate code runs, and errors and endless loops are reported', async ({ page }) => {
    await page.goto('/app/practice/new');
    await page.getByLabel('Track').selectOption('software-engineering');
    await page.getByRole('button', { name: /start interview room/i }).click();
    await page.getByRole('button', { name: /enter interview room/i }).click();
    const answer = page.getByLabel('Your interview answer');
    await expect(answer).toBeEnabled();
    await page.getByRole('tab', { name: /valid parentheses/i }).click();
    const editor = page.locator('textarea').last();
    const run = page.getByRole('button', { name: 'Run tests' });

    await editor.fill(
      'function isValid(s) { const m = { ")": "(", "]": "[", "}": "{" }; const st = []; for (const c of s) { if (m[c]) { if (st.pop() !== m[c]) return false; } else st.push(c); } return st.length === 0; }'
    );
    await run.click();
    await expect(answer).toHaveValue(/4\/4 tests passed/);

    await editor.fill('function isValid(s) { throw new Error("my mistake"); }');
    await run.click();
    await expect(page.getByText(/my mistake/).last()).toBeVisible();

    await editor.fill('function isValid(s) { while (true) {} }');
    await run.click();
    await expect(page.getByText(/timed out/).first()).toBeVisible({ timeout: 10_000 });
  });
});
