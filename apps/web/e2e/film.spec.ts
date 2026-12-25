import { expect, test } from '@playwright/test';
import { fitFile } from '../src/engine/testing/fit-file.ts';
import { button, choose, keep, noSeriousAxeIssue } from './helpers.ts';

test('the sample plays, and the visitor can hold, skip and play it again', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Papermile' })).toBeVisible();
  await noSeriousAxeIssue(page);
  await button(page, 'hold').click();
  await button(page, 'go on').click();
  await button(page, 'skip').click();
  await expect(button(page, 'play again')).toBeVisible();
  await expect(button(page, 'skip')).toBeHidden();
  // The sample is not a run of the visitor, so there is nothing to keep.
  await expect(button(page, 'keep it')).toBeHidden();
  await button(page, 'play again').click();
  await expect(button(page, 'hold')).toBeVisible();
});

test.describe('without the film', () => {
  // The finished card shows as soon as the physics is done.
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('a run file becomes a picture, and the look changes it', async ({
    page,
  }) => {
    await page.goto('/');
    await choose(page, fitFile({ seconds: 600 }));
    await expect(button(page, 'keep it')).toBeVisible({ timeout: 90_000 });
    await expect(button(page, 'another run')).toBeVisible();
    await noSeriousAxeIssue(page);
    const sea = await keep(page);
    await button(page, 'sunset').click();
    await button(page, 'black paper').click();
    await expect(button(page, 'sunset')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await noSeriousAxeIssue(page);
    const sunset = await keep(page);
    expect(sunset).not.toBe(sea);
    await button(page, 'map').click();
    const noMap = await keep(page);
    expect(noMap).not.toBe(sunset);
    await button(page, 'map').click();
    await button(page, 'white paper').click();
    await button(page, 'sea').click();
    expect(await keep(page)).toBe(sea);
  });

  test('a run with no GPS has no map button', async ({ page }) => {
    await page.goto('/');
    await choose(page, fitFile({ seconds: 300, gps: false }));
    await expect(button(page, 'map')).toBeHidden();
  });
});

test('a file that is not a run says so', async ({ page }) => {
  await page.goto('/');
  await choose(page, '<?xml version="1.0"?><gpx version="1.1"></gpx>');
  await expect(page.getByRole('status')).toContainText('GPX');
  await choose(page, 'hello, this is not a run');
  await expect(page.getByRole('status')).toContainText('not a FIT file');
});
