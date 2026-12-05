import { expect, test as base, type Locator, type Page } from '@playwright/test';

/** Page helpers for the SideThreads UI (English locale). */
export class App {
  constructor(readonly page: Page) {}

  get composer() {
    return this.page.getByRole('textbox', { name: 'Ask something…' });
  }
  get send() {
    return this.page.getByRole('button', { name: 'Send', exact: true });
  }
  get stop() {
    return this.page.getByRole('button', { name: 'Stop', exact: true });
  }
  cards(): Locator {
    return this.page.locator('.react-flow__node-card');
  }
  card(question: string | RegExp): Locator {
    return this.cards().filter({ has: this.page.locator('.qt', { hasText: question }) });
  }

  async open() {
    await this.page.goto('/');
    await expect(this.page.getByRole('complementary', { name: 'Projects' })).toBeVisible();
  }

  /** Creates a project and a canvas inside it; ends with the canvas open. */
  async createCanvas(label: string) {
    // A random suffix keeps names unique when Playwright retries a test against the same database.
    const tag = Math.random().toString(36).slice(2, 7);
    const project = `${label} project ${tag}`;
    const name = `${label} canvas ${tag}`;
    const side = this.page.getByRole('complementary', { name: 'Projects' });
    await side.getByRole('button', { name: 'New project', exact: true }).click();
    await this.page.getByRole('textbox', { name: 'New name' }).fill(project);
    await this.page.keyboard.press('Enter');
    const row = side.locator('li.proj', { hasText: project });
    await row.locator('.row').first().hover();
    await row.getByRole('button', { name: 'New canvas' }).click();
    await this.page.getByRole('textbox', { name: 'New name' }).fill(name);
    await this.page.keyboard.press('Enter');
    await expect(side.getByRole('button', { name, exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(this.composer).toBeVisible();
    return { project, canvas: name };
  }

  /** Types a question in the composer and sends it with Enter. */
  async ask(question: string) {
    await this.composer.fill(question);
    await this.composer.press('Enter');
  }

  async waitDone(question: string | RegExp) {
    // Streaming time depends on the machine; a loaded laptop or CI runner needs more than the default.
    await expect(this.card(question).locator('.a .caret')).toHaveCount(0, { timeout: 20_000 });
    await expect(this.card(question).locator('.meta .tok')).toBeVisible({ timeout: 20_000 });
  }

  async select(question: string | RegExp) {
    await this.card(question).locator('.q').click();
  }

  async menu(question: string | RegExp, item: string | RegExp) {
    const c = this.card(question);
    await c.getByRole('button', { name: 'More card actions' }).click();
    const entry = this.page.getByRole('menu').getByRole('menuitem', { name: item });
    await expect(entry).toBeVisible();
    // Nothing (minimap, zoom controls, composer) may sit on top of the menu.
    const onTop = await entry.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!hit && el.contains(hit);
    });
    expect(onTop, 'menu item is covered by another element').toBe(true);
    await entry.click();
  }

  async box(l: Locator) {
    const b = await l.boundingBox();
    if (!b) throw new Error('element has no bounding box');
    return b;
  }
}

export const test = base.extend<{ app: App }>({
  app: async ({ page }, use) => {
    const problems: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') problems.push(`console: ${m.text()} ${m.location().url}`);
    });
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
    const app = new App(page);
    await use(app);
    expect(problems, 'browser console errors').toEqual([]);
  },
});

export { expect };
