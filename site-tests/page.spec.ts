import { expect, test } from '@playwright/test';
import { openSite, scrollThrough, watch } from './helpers.ts';

const REPO = 'https://github.com/HenryyXD/sidethreads';

test('loads clean: no console errors, no failed requests, nothing third-party', async ({ page }) => {
  const w = watch(page);
  await openSite(page);
  await scrollThrough(page);
  await page.waitForTimeout(500);
  expect(w.problems).toEqual([]);
  const foreign = w.requests.filter((u) => !u.startsWith('http://127.0.0.1'));
  expect(foreign, 'the page asks nobody else for anything').toEqual([]);
});

test('internal anchors resolve to an element', async ({ page }) => {
  await openSite(page);
  const hrefs = await page.$$eval('a[href^="#"]', (as) => as.map((a) => a.getAttribute('href')!).filter((h) => h.length > 1));
  expect(hrefs.length).toBeGreaterThan(8);
  for (const h of new Set(hrefs)) {
    expect(await page.locator(h).count(), `target of ${h}`).toBe(1);
  }
  // aria-controls and aria-labelledby point at real ids
  const broken = await page.evaluate(() => {
    const bad: string[] = [];
    for (const attr of ['aria-controls', 'aria-labelledby']) {
      document.querySelectorAll(`[${attr}]`).forEach((el) => {
        for (const id of el.getAttribute(attr)!.split(/\s+/)) if (!document.getElementById(id)) bad.push(`${attr}=${id}`);
      });
    }
    return bad;
  });
  expect(broken).toEqual([]);
});

test('a nav link scrolls to its section', async ({ page }) => {
  await openSite(page);
  await page.locator('.nav a[href="#faq"]').click();
  await expect.poll(() => page.evaluate(() => Math.round(document.getElementById('faq')!.getBoundingClientRect().top)), { timeout: 5000 }).toBeLessThan(200);
});

test('external links point at the right place and open safely', async ({ page }) => {
  await openSite(page);
  const links = await page.$$eval('a[href^="http"]', (as) => as.map((a) => ({ href: (a as HTMLAnchorElement).href, rel: a.getAttribute('rel') || '', target: a.getAttribute('target') || '' })));
  expect(links.length).toBeGreaterThan(6);
  for (const l of links) {
    expect(l.href.startsWith(REPO), l.href).toBe(true);
    if (l.target === '_blank') expect(l.rel, l.href).toMatch(/noopener/);
  }
  const hrefs = links.map((l) => l.href);
  for (const need of [REPO, `${REPO}#quick-start`, `${REPO}#safety-rules`, `${REPO}#what-a-question-sends`, `${REPO}/issues`, `${REPO}/blob/main/LICENSE`]) {
    expect(hrefs, need).toContain(need);
  }
});

test('the footer disclaims any link to Anthropic and shows no personal name', async ({ page }) => {
  await openSite(page);
  const text = await page.locator('footer').innerText();
  expect(text).toMatch(/Not affiliated with Anthropic or any AI provider/);
  expect(text).not.toMatch(/Rick|Loubaque|Henry/i);
  expect(await page.locator('body').innerText()).not.toMatch(/Loubaque/);
});

test('copy buttons copy the install commands and say so', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openSite(page);
  const buttons = page.locator('[data-st-copy]');
  expect(await buttons.count()).toBeGreaterThan(0);
  const first = buttons.first();
  await first.scrollIntoViewIfNeeded();
  await first.click();
  await expect(first).toContainText('Copied');
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toContain('git clone https://github.com/HenryyXD/sidethreads');
  expect(clip).toContain('npm install');
  expect(clip).toContain('npm start');
  await expect(first).not.toContainText('Copied', { timeout: 4000 });
});

test('the mobile menu opens, closes with Escape and keeps focus sensible', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSite(page);
  const toggle = page.locator('.nav__toggle');
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#nav-links a[href="#faq"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await page.locator('#nav-links a[href="#install"]').click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('every FAQ item opens', async ({ page }) => {
  await openSite(page);
  const items = page.locator('#faq details');
  const n = await items.count();
  expect(n).toBe(7);
  for (let i = 0; i < n; i++) {
    await items.nth(i).locator('summary').click();
    await expect(items.nth(i)).toHaveAttribute('open', '');
    await expect(items.nth(i).locator('p')).toBeVisible();
  }
});

test('the situations tabs switch with the keyboard', async ({ page }) => {
  await openSite(page);
  const tabs = page.getByRole('tab');
  await expect(tabs).toHaveCount(4);
  await tabs.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#p-trip')).toBeVisible();
  await expect(page.locator('#p-study')).toBeHidden();
  await page.keyboard.press('End');
  await expect(tabs.nth(3)).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#p-work')).toBeVisible();
  // the line to the branch card is drawn on every panel that is shown
  const d = await page.locator('#p-work .st-wire path').getAttribute('d');
  expect(d).toMatch(/^M\d/);
});

test('the how-it-works tree can be paused', async ({ page }) => {
  await openSite(page);
  const box = page.locator('.panel--tree');
  await box.scrollIntoViewIfNeeded();
  const lit = () => page.locator('.panel--tree .is-on').count();
  await expect.poll(lit, { timeout: 8000 }).toBeGreaterThan(0);
  await page.locator('[data-tree-pause]').click();
  await expect(page.locator('[data-tree-pause]')).toHaveAttribute('aria-pressed', 'true');
  const frozen = await lit();
  await page.waitForTimeout(2500);
  expect(await lit()).toBe(frozen);
});
