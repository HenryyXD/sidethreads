import type { Page } from '@playwright/test';

export type Theme = 'dark' | 'light';
export type Lang = 'en' | 'pt';

/** Headless Chromium prints GPU driver notes for WebGL on the CPU. They are not page errors. */
const NOISE = [/GL Driver Message/i, /GPU stall/i, /Automatic fallback to software WebGL/i, /GroupMarkerNotSet/i];

export interface Watch {
  problems: string[];
  requests: string[];
  bytes: () => number;
}

/** Collects console errors and warnings, page errors, failed or non-2xx requests, and transferred bytes. */
export function watch(page: Page): Watch {
  const problems: string[] = [];
  const requests: string[] = [];
  let bytes = 0;
  page.on('console', (m) => {
    if (m.type() !== 'error' && m.type() !== 'warning') return;
    if (NOISE.some((r) => r.test(m.text()))) return;
    problems.push(`console.${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()} (${r.failure()?.errorText})`));
  page.on('response', async (r) => {
    requests.push(r.url());
    if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`);
    try {
      bytes += (await r.body()).length;
    } catch {
      /* redirects and aborted bodies have none */
    }
  });
  return { problems, requests, bytes: () => bytes };
}

export interface OpenOptions {
  theme?: Theme;
  lang?: Lang;
  /** 'off' sets the page's own motion switch. */
  motion?: 'on' | 'off';
}

/** Opens the page with a saved theme, language and motion preference (or none, to test the defaults). */
export async function openSite(page: Page, o: OpenOptions = {}, path = '/index.html') {
  await page.addInitScript((opt) => {
    try {
      if (opt.theme) localStorage.setItem('st-theme', opt.theme);
      if (opt.lang) localStorage.setItem('st-lang', opt.lang);
      if (opt.motion) localStorage.setItem('st-motion', opt.motion);
    } catch {
      /* ignore */
    }
  }, o);
  await page.goto(path);
  await page.waitForFunction(() => !!(window as any).ST_I18N && document.fonts.status === 'loaded');
}

/** Scrolls through the whole page so every lazily started thing has run once. */
export async function scrollThrough(page: Page) {
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  const vh = page.viewportSize()?.height ?? 900;
  for (let y = 0; y < h; y += vh * 0.8) {
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await page.waitForTimeout(120);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
}
