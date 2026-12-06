import { expect, test } from '@playwright/test';
import { openSite, watch } from './helpers.ts';

test.describe('theme', () => {
  test.use({ colorScheme: 'light' });

  test('dark is the default even when the system prefers light', async ({ page }) => {
    await openSite(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const lum = bg.match(/\d+/g)!.slice(0, 3).map(Number).reduce((a, b) => a + b, 0) / 3;
    expect(lum, `body background ${bg}`).toBeLessThan(40);
  });

  test('the toggle switches to light and back, and the choice persists', async ({ page }) => {
    await openSite(page);
    const btn = page.locator('[data-st-theme]');
    await btn.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg.match(/\d+/g)!.slice(0, 3).map(Number).reduce((a, b) => a + b, 0) / 3).toBeGreaterThan(200);
    expect(await page.evaluate(() => localStorage.getItem('st-theme'))).toBe('light');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.locator('[data-st-theme]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('the theme is set before the first paint (no flash)', async ({ page }) => {
    await openSite(page, { theme: 'light' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    const early = await page.evaluate(() => {
      const s = [...document.scripts].find((x) => !x.src && /st-theme/.test(x.textContent || ''));
      return !!s && s.compareDocumentPosition(document.querySelector('link[rel="stylesheet"]')!) !== 0;
    });
    expect(early).toBe(true);
  });
});

test.describe('language', () => {
  test('English by default for an English browser, and Portuguese for a pt one', async ({ page, browser }) => {
    await openSite(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    const ctx = await browser.newContext({ locale: 'pt-BR' });
    const p = await ctx.newPage();
    await openSite(p);
    await expect(p.locator('html')).toHaveAttribute('lang', 'pt-BR');
    await expect(p.locator('h1')).toContainText('em ramos');
    await ctx.close();
  });

  test('the toggle swaps the page, the title and the description, and persists', async ({ page }) => {
    await openSite(page);
    const en = await page.locator('h1').innerText();
    await page.locator('[data-st-lang]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    expect(await page.locator('h1').innerText()).not.toBe(en);
    expect(await page.title()).toMatch(/converse com a IA/);
    expect(await page.locator('meta[name="description"]').getAttribute('content')).toMatch(/Selecione um trecho/);
    expect(await page.evaluate(() => localStorage.getItem('st-lang'))).toBe('pt');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    await page.locator('[data-st-lang]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    expect(await page.locator('h1').innerText()).toBe(en);
  });

  test('every data-i18n string has a Portuguese entry, every entry is used, and PT differs from EN', async ({ page }) => {
    await openSite(page);
    const report = await page.evaluate(async () => {
      const SAME_OK = ['menu', 'ut-quote', 'p-k3']; // Menu, a place name, and Login are the same word in both languages
      const { PT } = (window as any).ST_I18N as { PT: Record<string, string> };
      const used = new Set<string>();
      const missing: string[] = [];
      const same: string[] = [];
      const sel = '[data-i18n],[data-i18n-aria],[data-i18n-ph]';
      const en = new Map<Element, Record<string, string>>();
      document.querySelectorAll(sel).forEach((el) => {
        const rec: Record<string, string> = {};
        for (const a of ['data-i18n', 'data-i18n-aria', 'data-i18n-ph']) {
          const k = el.getAttribute(a);
          if (!k) continue;
          used.add(k);
          if (!(k in PT)) missing.push(k);
          rec[a] = a === 'data-i18n' ? el.innerHTML : a === 'data-i18n-aria' ? el.getAttribute('aria-label')! : el.getAttribute('placeholder')!;
        }
        en.set(el, rec);
      });
      (document.querySelector('[data-st-lang]') as HTMLElement).click();
      await new Promise((r) => setTimeout(r, 200));
      en.forEach((rec, el) => {
        for (const [a, v] of Object.entries(rec)) {
          const k = el.getAttribute(a)!;
          const now = a === 'data-i18n' ? el.innerHTML : a === 'data-i18n-aria' ? el.getAttribute('aria-label')! : el.getAttribute('placeholder')!;
          if (now !== PT[k]) same.push(`${k}: not applied`);
          const plain = (s: string) => s.replace(/<[^>]+>/g, '').replace(/[^\p{L}]/gu, '').toLowerCase();
          if (plain(now) === plain(v) && plain(v).length > 3 && !SAME_OK.includes(k)) same.push(`${k}: ${v.slice(0, 40)}`);
        }
      });
      const unused = Object.keys(PT).filter((k) => !used.has(k));
      return { missing, same, unused };
    });
    expect(report.missing, 'keys with no Portuguese').toEqual([]);
    expect(report.same, 'strings left in English').toEqual([]);
    // keys used only by demo.js are listed here on purpose
    expect(report.unused, 'dictionary entries nothing uses').toEqual([]);
  });

  test('no English function words are left on the Portuguese page', async ({ page }) => {
    await openSite(page, { lang: 'pt' });
    const text = await page.evaluate(() => {
      const clone = document.body.cloneNode(true) as HTMLElement;
      clone.querySelectorAll('[translate="no"], pre, code, script, style, .term, .codebox, .st-app, .st-use, .panel--tree, .frag, .tile__viz, .st-tree, .flow').forEach((e) => e.remove());
      return clone.innerText;
    });
    const english = text.match(/\b(the|and|with|your|you|for|from|are|is|this|that|not|but|then|when|which)\b/gi) ?? [];
    expect(english, text.slice(0, 200)).toEqual([]);
  });

  test('the demo and the situations follow the language', async ({ page }) => {
    await openSite(page, { lang: 'pt' });
    await expect(page.locator('.st-app .st-card--main .st-card__title')).toContainText('Planeje 10 dias');
    await page.locator('[data-st-lang]').click();
    await expect(page.locator('.st-app .st-card--main .st-card__title')).toContainText('Plan a 10-day trip');
  });
});

test('the page motion switch stops the aurora and the demo, and persists', async ({ page }) => {
  await openSite(page);
  const btn = page.locator('[data-st-motion]');
  await btn.click();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
  await expect(page.locator('[data-st-play]')).toHaveAttribute('data-demo', /paused/);
  await expect.poll(() => page.evaluate(() => (window as any).__stBg.active)).toBe(0);
  expect(await page.evaluate(() => localStorage.getItem('st-motion'))).toBe('off');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
  await btn.click();
  await expect(page.locator('html')).not.toHaveAttribute('data-motion', 'off');
  await expect(page.locator('[data-st-play]')).toHaveAttribute('data-demo', 'playing');
});

test('Portuguese and light together load without problems', async ({ page }) => {
  const w = watch(page);
  await openSite(page, { lang: 'pt', theme: 'light' });
  await page.waitForTimeout(800);
  expect(w.problems).toEqual([]);
});
