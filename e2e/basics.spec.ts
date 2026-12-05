import { expect, test } from './fixtures.ts';

test('creates a project and a canvas, asks, and streams an answer', async ({ app, page }) => {
  await app.open();
  await app.createCanvas('Basics');
  await app.ask('What is a tree?');
  const card = app.card('What is a tree?');
  await expect(card).toBeVisible();
  // While it streams the card shows the live state, then it settles with a token estimate.
  await expect(card).toContainText('Fake answer to:');
  await app.waitDone('What is a tree?');
  await expect(card.locator('.a a')).toHaveCount(1);
  await expect(page.getByRole('complementary', { name: 'Projects' })).toContainText('Claude Code');
});

test('stop ends a streaming answer and keeps the partial text', async ({ app }) => {
  await app.open();
  await app.createCanvas('Stop');
  await app.ask('[slow] keep going');
  const card = app.card('[slow] keep going');
  await expect(card.locator('.live')).toBeVisible();
  await expect(app.stop).toBeVisible();
  await app.stop.click();
  await expect(card.getByText('Stopped', { exact: true })).toBeVisible();
  await expect(card.locator('.a')).not.toBeEmpty();
  await expect(app.send).toBeVisible();
});

test('Enter sends and Shift+Enter adds a new line', async ({ app, page }) => {
  await app.open();
  await app.createCanvas('Keys');
  await expect(page.locator('.composer .hint')).toHaveText('Enter sends · Shift+Enter adds a line');

  await app.composer.fill('first line');
  await app.composer.press('Shift+Enter');
  await app.composer.pressSequentially('second line');
  await expect(app.composer).toHaveValue('first line\nsecond line');
  await expect(app.cards()).toHaveCount(0);

  await app.composer.press('Enter');
  await expect(app.cards()).toHaveCount(1);
  await expect(app.cards().first().locator('.qt')).toContainText('first line');
  await expect(app.cards().first().locator('.qt')).toContainText('second line');
  await expect(app.composer).toHaveValue('');
  await app.waitDone('first line');
});

test('copy gives feedback and puts the answer on the clipboard', async ({ app, context, page }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await app.open();
  await app.createCanvas('Copy');
  await app.ask('Copy me');
  await app.waitDone('Copy me');
  const button = app.card('Copy me').getByRole('button', { name: 'Copy answer' });
  await button.click();
  await expect(app.card('Copy me').getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Fake answer to: **Copy me**');
  // The label goes back after a moment.
  await expect(app.card('Copy me').getByRole('button', { name: 'Copy answer' })).toBeVisible();
});

test('details panel shows model, tokens, cost and context', async ({ app, page }) => {
  await app.open();
  await app.createCanvas('Details');
  await app.ask('First question');
  await app.waitDone('First question');
  await app.ask('Second question');
  await app.waitDone('Second question');
  await app.menu('Second question', 'Details');
  const dialog = page.getByRole('dialog', { name: 'Card details' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('fake-');
  await expect(dialog).toContainText('120');
  await expect(dialog).toContainText('Equivalent API cost');
  await expect(dialog).toContainText('Context sent (1 card)');
  await expect(dialog.getByRole('button', { name: 'First question' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();
});
