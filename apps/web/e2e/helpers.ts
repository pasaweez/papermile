import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

export const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

export const choose = (page: Page, bytes: Uint8Array | string) =>
  page.locator('input[type=file]').setInputFiles({
    name: 'run.fit',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(bytes),
  });

/** Presses "keep it" and returns the hash of the saved picture. */
export async function keep(page: Page) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'keep it').click(),
  ]);
  expect(download.suggestedFilename()).toBe('papermile.png');
  const bytes = await readFile(await download.path());
  // Width and height in the PNG header.
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([
    1560, 1820,
  ]);
  return createHash('sha256').update(bytes).digest('hex');
}

export async function noSeriousAxeIssue(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) })),
  ).toEqual([]);
}
