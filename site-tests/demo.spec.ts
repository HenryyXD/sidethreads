import { expect, test } from '@playwright/test';
import { openSite, watch } from './helpers.ts';

const demo = '[data-st-play]';

test('the demo plays on its own: a branch grows, a second follows, the path lights', async ({ page }) => {
  const w = watch(page);
  await openSite(page);
  await expect(page.locator(demo)).toHaveAttribute('data-demo', 'playing');
  await expect(page.locator(`${demo} .st-card--branch`)).toHaveCount(1, { timeout: 15000 });
  await expect(page.locator(`${demo} .st-card--branch`)).toHaveCount(2, { timeout: 30000 });
  await expect(page.locator(`${demo} .st-card--branch.is-path`)).toHaveCount(1, { timeout: 30000 });
  await expect(page.locator(`${demo} .st-card--main.is-path`)).toHaveCount(1);
  expect(w.problems).toEqual([]);
});

test('it loops', async ({ page }) => {
  await openSite(page);
  await expect(page.locator(`${demo} .st-card--branch`)).toHaveCount(2, { timeout: 30000 });
  await expect(page.locator(`${demo} .st-card--branch`)).toHaveCount(0, { timeout: 30000 });
  await expect(page.locator(`${demo} .st-card--branch`)).toHaveCount(1, { timeout: 30000 });
});

test('the pause button stops it and a second press resumes it', async ({ page }) => {
  await openSite(page);
  await expect(page.locator(`${demo} .st-card--branch`)).toHaveCount(1, { timeout: 15000 });
  const btn = page.locator('[data-demo-pause]');
  await expect(btn).toBeVisible();
  await btn.click();
  await expect(page.locator(demo)).toHaveAttribute('data-demo', 'paused');
  await expect(btn).toHaveAttribute('aria-pressed', 'true');
  const snap = () => page.locator(`${demo} .st-world`).innerText();
  const a = await snap();
  await page.waitForTimeout(3000);
  expect(await snap()).toBe(a);
  await btn.click();
  await expect(page.locator(demo)).toHaveAttribute('data-demo', 'playing');
  await expect.poll(snap, { timeout: 10000 }).not.toBe(a);
});

test('it rests when it is off screen and goes on when it is back', async ({ page }) => {
  await openSite(page);
  await expect(page.locator(demo)).toHaveAttribute('data-demo', 'playing');
  await page.evaluate(() => window.scrollTo(0, document.getElementById('faq')!.offsetTop));
  await expect(page.locator(demo)).toHaveAttribute('data-demo', 'offscreen');
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator(demo)).toHaveAttribute('data-demo', 'playing');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('shows the finished frame, and nothing moves', async ({ page }) => {
    await openSite(page);
    await expect(page.locator(demo)).toHaveAttribute('data-demo', 'static');
    await expect(page.locator(`${demo} .st-card--branch`)).toHaveCount(2);
    await expect(page.locator(`${demo} .st-card--branch.is-path`)).toHaveCount(1);
    await expect(page.locator('[data-demo-pause]')).toBeHidden();
    const a = await page.locator(`${demo} .st-world`).innerHTML();
    await page.waitForTimeout(2500);
    expect(await page.locator(`${demo} .st-world`).innerHTML()).toBe(a);
  });
});

test('clicking a passage hands the canvas over: pick, ask, an answer streams in', async ({ page }) => {
  await openSite(page);
  await page.locator(`${demo} .st-anchor[data-key="suica"]`).click();
  await expect(page.locator(demo)).toHaveAttribute('data-demo', 'manual');
  await expect(page.locator(`${demo} .st-pop.is-open`)).toBeVisible();
  await page.locator(`${demo} .st-pop button`).click();
  const card = page.locator(`${demo} .st-card--branch`);
  await expect(card).toHaveCount(1);
  await expect(card.locator('.st-quote')).toHaveText('Suica');
  const ta = page.locator('#st-q');
  await expect(ta).toHaveValue('Do I need one in Kyoto?', { timeout: 8000 });
  await page.keyboard.press('Enter');
  await expect(card.locator('.st-card__title')).toHaveText('Do I need one in Kyoto?');
  await expect(card.locator('.st-card__foot')).toBeVisible({ timeout: 20000 });
  await expect(card.locator('.st-out')).toContainText('IC cards');
  // the main card did not move
  await expect(page.locator(`${demo} .st-card--main`)).toBeVisible();
  // and a second passage can still be asked
  await page.locator(`${demo} .st-anchor[data-key="jr"]`).click();
  await page.locator(`${demo} .st-pop button`).click();
  await expect(page.locator(`${demo} .st-card--branch`)).toHaveCount(2);
});

test('an unscripted question gets the honest placeholder answer', async ({ page }) => {
  await openSite(page);
  await page.locator('#st-q').click();
  await expect(page.locator(demo)).toHaveAttribute('data-demo', 'manual');
  await page.locator('#st-q').fill('Something nobody wrote an answer for');
  await page.locator('.st-send').click();
  await expect(page.locator(`${demo} .st-out`).last()).toContainText('no AI behind it', { timeout: 20000 });
});

test('start over resets the canvas', async ({ page }) => {
  await openSite(page);
  await page.locator(`${demo} .st-anchor[data-key="jr"]`).click();
  await page.locator(`${demo} .st-pop button`).click();
  await expect(page.locator(`${demo} .st-card--branch`)).toHaveCount(1);
  await page.locator('#st-q').fill('Is it worth it for this route?');
  await page.keyboard.press('Enter');
  await expect(page.locator('.st-reset')).toBeVisible({ timeout: 20000 });
  await page.locator('.st-reset').click();
  await expect(page.locator(`${demo} .st-card--branch`)).toHaveCount(0);
});

test('on a phone the demo fits and still plays', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSite(page);
  await page.locator(demo).scrollIntoViewIfNeeded();
  await expect(page.locator(demo)).toHaveAttribute('data-demo', 'playing');
  await expect(page.locator(`${demo} .st-card--branch`)).toHaveCount(1, { timeout: 25000 });
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(over).toBe(0);
});
