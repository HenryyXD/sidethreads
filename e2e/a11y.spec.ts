import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';

async function seriousViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(' | ')})`);
}

for (const theme of ['dark', 'light'] as const) {
  test(`no critical or serious accessibility violations (${theme})`, async ({ app, page }) => {
    await page.addInitScript((t) => localStorage.setItem('sidethreads.theme', t), theme);
    await app.open();
    expect(await seriousViolations(page), 'empty app').toEqual([]);

    await app.createCanvas(`A11y ${theme}`);
    await app.ask('Accessible question');
    await app.waitDone('Accessible question');
    await app.ask('A follow-up');
    await app.waitDone('A follow-up');
    expect(await seriousViolations(page), 'canvas with cards').toEqual([]);

    await app.menu('A follow-up', 'Details');
    await expect(page.getByRole('dialog', { name: 'Card details' })).toBeVisible();
    expect(await seriousViolations(page), 'details dialog').toEqual([]);
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
    expect(await seriousViolations(page), 'settings dialog').toEqual([]);
  });
}
