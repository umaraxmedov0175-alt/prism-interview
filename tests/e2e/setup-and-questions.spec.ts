import { test, expect } from '@playwright/test';

test.describe('Setup and questions', () => {
  test('practice target fills in new interviews and the plan', async ({ page }) => {
    await page.goto('/onboarding');
    await page.getByLabel('Target role').fill('Data Analyst');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Senior' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByLabel(/target companies/i).fill('Acme, Other');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByLabel(/next interview date/i).fill('2030-05-01');
    await page.getByRole('button', { name: 'Finish setup' }).click();
    await expect(page).toHaveURL(/\/app$/);

    await page.goto('/app/practice/new');
    await expect(page.getByLabel('Target Role')).toHaveValue('Data Analyst');
    await expect(page.getByLabel('Seniority Level')).toHaveValue('senior');
    await expect(page.getByLabel(/target company/i)).toHaveValue('Acme');
    await page.goto('/app/plan');
    await expect(page.getByLabel('Interview Date')).toHaveValue('2030-05-01');
  });

  test('length and format choices follow the track', async ({ page }) => {
    await page.goto('/app/practice/new');
    await expect(page.getByLabel('Length')).toContainText('10 min (3 questions)');
    await page.getByLabel('Format').selectOption('one-way-recorded');
    await page.getByLabel('Track').selectOption('system-design');
    await expect(page.getByLabel('Length')).toContainText('10 min (1 question)');
    await expect(page.getByLabel('Format')).toHaveValue('one-on-one-video');
  });

  test('the case on screen is the case that is asked', async ({ page }) => {
    await page.goto('/app/practice/new');
    await page.getByLabel('Track').selectOption('consulting');
    await page.getByRole('button', { name: /start interview room/i }).click();
    await page.getByRole('button', { name: /enter interview room/i }).click();
    await expect(page.getByLabel('Your interview answer')).toBeEnabled();
    const asked = await page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => k.startsWith('prism_sessions'))!;
      return JSON.parse(localStorage.getItem(key)!)[0].questionPlan[0].text as string;
    });
    await expect(
      page.getByLabel('Case Interview Workspace').getByText(asked, { exact: true })
    ).toBeVisible();
    await expect(page.getByRole('tab')).toHaveCount(1);
  });

  test('question bank filters every track', async ({ page }) => {
    await page.goto('/app/questions');
    await page.getByLabel('Filter by track').selectOption('system-design');
    await expect(page.getByRole('link', { name: 'Drill', exact: true })).toHaveCount(9);
    await page.getByLabel('Search questions').fill('zzzz');
    await expect(page.getByText('No questions match your search.')).toBeVisible();
  });
});
