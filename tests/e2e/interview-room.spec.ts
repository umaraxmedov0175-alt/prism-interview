import { test, expect, type Page } from '@playwright/test';

declare global {
  interface Window {
    mic?: { onresult: ((e: unknown) => void) | null };
  }
}

async function openRoom(page: Page, options: { track?: string; format?: string } = {}) {
  await page.goto('/app/practice/new');
  if (options.track) await page.getByLabel('Track').selectOption(options.track);
  if (options.format) await page.getByLabel('Format').selectOption(options.format);
  await page.getByRole('button', { name: /start interview room/i }).click();
  await page.getByRole('button', { name: /enter interview room/i }).click();
  await expect(page.getByLabel('Your interview answer')).toBeVisible();
}

async function fakeMicrophone(page: Page) {
  await page.addInitScript(() => {
    class FakeRecognition {
      onresult = null;
      start() {
        window.mic = this;
      }
      stop() {}
    }
    Object.assign(window, { SpeechRecognition: FakeRecognition });
  });
}

const say = (page: Page, text: string) =>
  page.evaluate((t) => window.mic?.onresult?.({ results: [{ 0: { transcript: t } }] }), text);

test.describe('Interview room', () => {
  test('speaking keeps the captured code, and late results do not come back', async ({ page }) => {
    await fakeMicrophone(page);
    await openRoom(page, { track: 'software-engineering' });
    const answer = page.getByLabel('Your interview answer');
    await expect(answer).toBeEnabled();

    await page.getByRole('button', { name: 'Run tests' }).click();
    await expect(answer).toHaveValue(/\[Code Snapshot/);
    await page.getByRole('button', { name: /capture snapshot|synced/i }).click();
    expect((await answer.inputValue()).match(/\[Code Snapshot/g)).toHaveLength(1);

    await page.getByRole('button', { name: /start microphone/i }).click();
    await say(page, 'I would use a map');
    await expect(answer).toHaveValue(/\[Code Snapshot[\s\S]*I would use a map/);
    await expect(page.getByText('Mic on')).toBeVisible();

    await page.getByRole('button', { name: /send answer/i }).click();
    await expect(page.getByText('Mic on')).toBeHidden();
    await say(page, 'late words');
    await expect(answer).toHaveValue('');
  });

  test('the conversation stays scrolled to the newest message', async ({ page }) => {
    await openRoom(page);
    const answer = page.getByLabel('Your interview answer');
    await expect(answer).toBeEnabled();
    await answer.fill('One line of my answer.\n'.repeat(30));
    await page.getByRole('button', { name: /send answer/i }).click();
    await expect(answer).toBeEnabled();

    const box = page.getByRole('region', { name: 'Conversation' });
    const size = await box.evaluate((el) => [el.scrollHeight, el.clientHeight]);
    expect(size[0]).toBeGreaterThan(size[1]);
    await expect
      .poll(() => box.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop))
      .toBeLessThan(2);
  });

  test('the interview closes after the last question and typed answers get no pace', async ({
    page,
  }) => {
    await openRoom(page);
    const answer = page.getByLabel('Your interview answer');
    for (let i = 0; i < 12 && !(await page.getByText('The interview is over').isVisible()); i++) {
      await expect(
        answer.and(page.locator(':enabled')).or(page.getByText('The interview is over'))
      ).toBeVisible();
      if (await page.getByText('The interview is over').isVisible()) break;
      await answer.fill('A short answer.');
      await page.getByRole('button', { name: /send answer/i }).click();
      await expect(answer)
        .not.toHaveValue('A short answer.')
        .catch(() => {});
    }
    await expect(page.getByText('The interview is over')).toBeVisible();
    await page.getByRole('button', { name: 'Get my report' }).click();
    await expect(page.getByText('Demo estimate.')).toBeVisible();
    await expect(page.getByText('Measured when you speak').first()).toBeVisible();
  });

  test('a failed reply can be retried without losing the answer', async ({ page }) => {
    await openRoom(page);
    const answer = page.getByLabel('Your interview answer');
    await expect(answer).toBeEnabled();
    await page.route('**/chat', (route) =>
      route.fulfill({ status: 502, json: { error: 'The AI service is unavailable right now.' } })
    );
    await answer.fill('I led the migration.');
    await page.getByRole('button', { name: /send answer/i }).click();
    await expect(page.getByText('The AI service is unavailable right now.')).toBeVisible();
    await expect(page.getByText('I led the migration.').first()).toBeVisible();

    await page.unroute('**/chat');
    await page.reload();
    await page.getByRole('button', { name: /get the interviewer/i }).click();
    await expect(answer).toBeEnabled();
    await expect(page.getByText('I led the migration.').first()).toBeVisible();
    await expect(page.getByText(/^Thanks\. /).first()).toBeVisible();
  });

  test('time runs out: the interviewer closes', async ({ page }) => {
    await page.clock.install();
    await openRoom(page);
    const answer = page.getByLabel('Your interview answer');
    await expect(answer).toBeEnabled();
    await page.clock.runFor(10 * 60 * 1000);
    await expect(page.getByText('Time is up.')).toBeVisible();
    await answer.fill('My last answer.');
    await page.getByRole('button', { name: /send answer/i }).click();
    await expect(page.getByText('The interview is over')).toBeVisible();
  });

  test('one-way format runs its timers and submits by itself', async ({ page }) => {
    await page.clock.install();
    await openRoom(page, { format: 'one-way-recorded' });
    const answer = page.getByLabel('Your interview answer');
    await expect(page.getByText(/Question 1 of 3/).first()).toBeVisible();
    await expect(answer).toBeDisabled();
    await page.clock.runFor(31_000);
    await expect(answer).toBeEnabled();
    await answer.fill('Half an answer');
    await page.clock.runFor(121_000);
    await expect(page.getByText(/Question 2 of 3/).first()).toBeVisible();
    await expect(page.getByText('Half an answer')).toBeVisible();
    await page.getByRole('button', { name: 'Start answering' }).click();
    await page.clock.runFor(121_000);
    await expect(page.getByText('No answer given')).toBeVisible();
  });

  test('panel format shows who is speaking', async ({ page }) => {
    await openRoom(page, { format: 'panel' });
    await expect(page.getByText('Interviewer · Alex')).toBeVisible();
  });

  test('deleting data can be cancelled', async ({ page }) => {
    await openRoom(page);
    await expect(page.getByLabel('Your interview answer')).toBeEnabled();
    await page.goto('/app/settings');
    await page.getByRole('button', { name: /delete all sessions/i }).click();
    await page.getByRole('button', { name: 'Cancel' }).click();
    expect(await page.evaluate(() => Object.keys(localStorage).length)).toBeGreaterThan(0);
  });
});
