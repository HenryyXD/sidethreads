import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { openSite, scrollThrough, watch, type Lang, type Theme } from './helpers.ts';

for (const theme of ['dark', 'light'] as Theme[]) {
  for (const lang of ['en', 'pt'] as Lang[]) {
    test(`axe: no critical or serious violations (${theme}, ${lang})`, async ({ page }) => {
      await openSite(page, { theme, lang });
      await scrollThrough(page);
      await page.locator('#faq details').first().locator('summary').click();
      const { violations } = await new AxeBuilder({ page }).analyze();
      const bad = violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
      expect(bad.map((v) => `${v.id}: ${v.help} -> ${v.nodes.slice(0, 4).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
    });
  }
}

test('axe with the demo taken over and a menu open on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSite(page);
  await page.locator('[data-st-play] .st-anchor').first().click();
  await page.locator('.nav__toggle').click();
  await page.waitForTimeout(800); // let the menu and popover finish their fade
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => v.id)).toEqual([]);
});

const widths = [1440, 1024, 768, 390];
for (const width of widths) {
  test(`layout at ${width}px: no horizontal overflow, nothing key overlaps`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 800 ? 844 : 900 });
    await openSite(page);
    await scrollThrough(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'horizontal overflow').toBeLessThanOrEqual(0);

    // headings, buttons and tabs inside the viewport width, none cut off
    const out = await page.evaluate(() => {
      const bad: string[] = [];
      document.querySelectorAll('h1,h2,h3,.btn,.tab,.chip,.nav a').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width || getComputedStyle(el).visibility === 'hidden') return;
        if (r.left < -1 || r.right > innerWidth + 1) bad.push(`${el.tagName}.${el.className} ${Math.round(r.left)}..${Math.round(r.right)}`);
      });
      return bad;
    });
    expect(out, 'elements outside the viewport').toEqual([]);

    // key blocks within each row must not intersect
    const overlaps = await page.evaluate(() => {
      const sets = ['.hero .btn-row .btn', '.tabs .tab', '.bento > .tile', '.facts > *', '.footer a', '.hero__chips > *'];
      const bad: string[] = [];
      for (const s of sets) {
        const rs = [...document.querySelectorAll(s)].map((e) => ({ s, t: (e.textContent || '').trim().slice(0, 20), r: e.getBoundingClientRect() })).filter((x) => x.r.width);
        for (let i = 0; i < rs.length; i++)
          for (let j = i + 1; j < rs.length; j++) {
            const a = rs[i].r, b = rs[j].r;
            const ix = Math.min(a.right, b.right) - Math.max(a.left, b.left), iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (ix > 2 && iy > 2) bad.push(`${s}: "${rs[i].t}" x "${rs[j].t}"`);
          }
      }
      return bad;
    });
    expect(overlaps).toEqual([]);

    // the nodes of the context tree and the privacy diagram do not sit on each other
    const nodes = await page.evaluate(() => {
      const bad: string[] = [];
      for (const s of ['.st-node', '.flow__node']) {
        const rs = [...document.querySelectorAll(s)].map((e) => ({ t: (e.textContent || '').trim().slice(0, 18), r: e.getBoundingClientRect() }));
        for (let i = 0; i < rs.length; i++)
          for (let j = i + 1; j < rs.length; j++) {
            const a = rs[i].r, b = rs[j].r;
            if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) bad.push(`${s}: ${rs[i].t} x ${rs[j].t}`);
          }
      }
      return bad;
    });
    expect(nodes).toEqual([]);
  });
}

test('screenshots at every width, both themes (site/shots, gitignored)', async ({ browser }) => {
  test.setTimeout(180_000);
  mkdirSync('site/shots', { recursive: true });
  for (const theme of ['dark', 'light'] as Theme[]) {
    for (const width of widths) {
      const ctx = await browser.newContext({ viewport: { width, height: width < 800 ? 844 : 900 }, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      await openSite(page, { theme });
      await scrollThrough(page);
      await page.waitForTimeout(600);
      await page.screenshot({ path: `site/shots/${width}-${theme}.png`, fullPage: true });
      await ctx.close();
    }
  }
});

test('page weight stays small and loads little script', async ({ page }) => {
  const w = watch(page);
  await openSite(page);
  await page.waitForLoadState('networkidle');
  await scrollThrough(page);
  const kb = w.bytes() / 1024;
  expect(kb, `${Math.round(kb)} KB transferred`).toBeLessThan(900);
  const js = await page.evaluate(() => performance.getEntriesByType('resource').filter((r: any) => r.initiatorType === 'script' || /\.js(\?|$)/.test(r.name)).reduce((a, r: any) => a + (r.decodedBodySize || 0), 0));
  expect(js / 1024, 'script KB').toBeLessThan(120);
  expect(w.requests.filter((u) => /\.(woff2)$/.test(u)).length).toBeLessThanOrEqual(3);
});

test.describe('the shader background', () => {
  test('draws while its section is visible and stops when hidden', async ({ page }) => {
    await openSite(page);
    const frames = () => page.evaluate(() => (window as any).__stBg.frames as number);
    await expect.poll(frames, { timeout: 8000 }).toBeGreaterThan(5);
    await expect(page.locator('[data-aurora="hero"] canvas.aurora')).toHaveClass(/is-on/);
    // the hero is on screen: one context draws, the others do not
    expect(await page.evaluate(() => (window as any).__stBg.active)).toBe(1);
    // scroll to the install section, where no aurora is in view
    await page.evaluate(() => window.scrollTo(0, document.getElementById('install')!.offsetTop + 150));
    await expect.poll(() => page.evaluate(() => (window as any).__stBg.active), { timeout: 5000 }).toBe(0);
    const a = await frames();
    await page.waitForTimeout(1200);
    expect(await frames()).toBe(a);
  });

  test('keeps the CSS gradient fallback behind it', async ({ page }) => {
    await openSite(page);
    const bg = await page.evaluate(() => getComputedStyle(document.querySelector('[data-aurora="hero"]')!, '::before').backgroundImage);
    expect(bg).toContain('radial-gradient');
  });

  test('stays a cheap frame rate', async ({ page }) => {
    await openSite(page);
    const f0 = await page.evaluate(() => (window as any).__stBg.frames as number);
    await page.waitForTimeout(2000);
    const f1 = await page.evaluate(() => (window as any).__stBg.frames as number);
    expect((f1 - f0) / 2, 'frames per second').toBeLessThanOrEqual(32);
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('draws one still frame and then nothing', async ({ page }) => {
      await openSite(page);
      await expect(page.locator('[data-aurora="hero"] canvas.aurora')).toHaveClass(/is-on/, { timeout: 8000 });
      const a = await page.evaluate(() => (window as any).__stBg.frames as number);
      await page.waitForTimeout(1500);
      expect(await page.evaluate(() => (window as any).__stBg.frames as number)).toBe(a);
      expect(await page.evaluate(() => (window as any).__stBg.active)).toBe(0);
    });
  });
});
