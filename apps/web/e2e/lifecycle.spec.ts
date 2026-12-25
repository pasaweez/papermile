// The hard parts of the border between React and the film.
import { expect, test, type Page } from '@playwright/test';
import { fitFile } from '../src/engine/testing/fit-file.ts';
import { button, choose, keep } from './helpers.ts';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

const first = fitFile({ seconds: 600 });
const second = fitFile({ seconds: 900, power: false });
const finished = (page: Page) =>
  expect(button(page, 'keep it')).toBeEnabled({ timeout: 90_000 });
const workers = (page: Page, name: string) =>
  page.workers().filter((worker) => worker.url().includes(name)).length;

/** What this file gives when nothing else happened on the page. */
async function alone(page: Page, bytes: Uint8Array) {
  await page.goto('/');
  await choose(page, bytes);
  await finished(page);
  return keep(page);
}

test('a second file in the middle of a run replaces the first', async ({
  page,
}) => {
  const expected = await alone(page, second);
  await page.goto('/');
  await choose(page, first);
  await expect(page.getByRole('status')).toContainText(/: [1-9]\d* of 24/);
  await choose(page, second);
  await finished(page);
  expect(await keep(page)).toBe(expected);
});

test('a wrong file in the middle of a run leaves the run alone', async ({
  page,
}) => {
  const expected = await alone(page, first);
  await page.goto('/');
  await choose(page, first);
  await expect(page.getByRole('status')).toContainText(/: [1-9]\d* of 24/);
  await choose(page, 'hello, this is not a run');
  await finished(page);
  await expect(page.getByRole('status')).toContainText('not a FIT file');
  expect(await keep(page)).toBe(expected);
});

test('a lost WebGL context comes back with the same picture', async ({
  page,
}) => {
  const expected = await alone(page, first);
  const context = await page.evaluateHandle(() => {
    const canvas = document.querySelectorAll('canvas')[1];
    return canvas.getContext('webgl')!.getExtension('WEBGL_lose_context')!;
  });
  await context.evaluate((c) => c.loseContext());
  await expect(button(page, 'keep it')).toBeDisabled();
  await button(page, 'sunset').click();
  await button(page, 'sea').click();
  await context.evaluate((c) => c.restoreContext());
  await finished(page);
  expect(await keep(page)).toBe(expected);
});

test('a look that changes while the picture is made is in the picture', async ({
  page,
}) => {
  await alone(page, first);
  await button(page, 'sunset').click();
  await page.waitForTimeout(1000);
  const sunset = await keep(page);
  await button(page, 'sea').click();
  await page.waitForTimeout(210); // the picture in sea is on its way
  await button(page, 'sunset').click();
  await page.waitForTimeout(1000);
  expect(await keep(page)).toBe(sunset);
});

test('workers do not pile up', async ({ page }) => {
  await page.goto('/');
  await expect(button(page, 'play again')).toBeVisible();
  for (let i = 0; i < 3; i++) {
    await choose(page, fitFile({ seconds: 120 + i }));
    await expect(button(page, 'another run')).toBeVisible();
    await finished(page);
  }
  await expect.poll(() => workers(page, 'shake')).toBe(0);
  expect(workers(page, 'paint')).toBe(1);
});

test('the engine that starts with the file dialog is the one that runs', async ({
  page,
}) => {
  let started = 0;
  page.on('worker', (worker) => {
    if (worker.url().includes('shake')) started++;
  });
  await page.goto('/');
  await expect(button(page, 'play again')).toBeVisible();
  await Promise.all([
    page.waitForEvent('filechooser'),
    button(page, 'choose a run file').click(),
  ]);
  await expect.poll(() => started).toBeGreaterThan(0);
  const warm = started;
  await choose(page, first);
  await finished(page);
  expect(started).toBe(warm);
});

test('when the paint worker does not load, the page says so and stops', async ({
  page,
}) => {
  await page.route(/paint\.worker/, (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('could not be painted');
  await expect(button(page, 'choose a run file')).toBeDisabled();
  await choose(page, first);
  await expect(page.getByRole('status')).toContainText('could not be painted');
});

test('the keyboard focus stays after skip and play again', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  // press() does not wait, and the button is off until the sample is there.
  await expect(button(page, 'skip')).toBeEnabled();
  await button(page, 'skip').press('Enter');
  await expect(button(page, 'play again')).toBeFocused();
  await button(page, 'play again').press('Enter');
  await expect(button(page, 'skip')).toBeFocused();
});

test('without WebGL the page says so and still shows the sheet', async ({
  page,
}) => {
  await page.addInitScript(() => {
    // oxlint-disable-next-line typescript/unbound-method -- it is called with the canvas below
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: Parameters<typeof getContext>
    ) {
      return args[0] === 'webgl' ? null : getContext.apply(this, args);
    } as typeof getContext;
  });
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('WebGL is off');
  await expect(button(page, 'choose a run file')).toBeDisabled();
  await expect(page.getByRole('img')).toBeVisible();
});
