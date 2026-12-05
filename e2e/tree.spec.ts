import { expect, test, type App } from './fixtures.ts';
import type { Page } from '@playwright/test';

/** Selects the text of the first link in a card's answer and clicks the "ask about this" bubble. */
async function branchFromSelection(app: App, page: Page, question: string, followUp: string) {
  await app.card(question).locator('.a li').first().selectText();
  await page.keyboard.press('Shift');
  await page.getByRole('button', { name: 'Ask about the selected passage' }).click();
  await expect(page.locator('.composer .quote-line')).toContainText('Quoting:');
  await app.ask(followUp);
}

test('branches from a selected passage', async ({ app, page }) => {
  await app.open();
  await app.createCanvas('Branching');
  await app.ask('Explain trees');
  await app.waitDone('Explain trees');
  await branchFromSelection(app, page, 'Explain trees', 'Why this one?');
  await app.waitDone('Why this one?');
  await expect(app.cards()).toHaveCount(2);
  await expect(app.card('Why this one?').locator('.col-label')).toContainText('Branch 1');
  await expect(app.card('Why this one?').locator('.quoted')).toContainText('one');
  // The branch hangs to the right of the card it came from.
  const a = await app.box(app.card(/^Explain trees$/));
  const b = await app.box(app.card('Why this one?'));
  expect(b.x).toBeGreaterThan(a.x + a.width - 1);
});

test('editing a question as a branch keeps the original', async ({ app, page }) => {
  await app.open();
  await app.createCanvas('Edit');
  await app.ask('Root question');
  await app.waitDone('Root question');
  await app.ask('Original wording');
  await app.waitDone('Original wording');

  // The first question has children, so it cannot be edited.
  await app.card('Root question').getByRole('button', { name: 'More card actions' }).click();
  await expect(page.getByRole('menu')).toBeVisible();
  await expect(page.getByRole('menu').getByRole('menuitem', { name: 'Edit question…' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);

  // A leaf offers both options.
  await app.menu('Original wording', 'Edit question…');
  const dialog = page.getByRole('dialog', { name: 'Edit question' });
  await expect(dialog.getByRole('button', { name: 'Replace and answer again' })).toBeDisabled();
  await dialog.getByRole('textbox', { name: 'Edit question' }).fill('Better wording');
  await dialog.getByRole('button', { name: 'Save as new branch' }).click();
  await expect(dialog).toBeHidden();
  await app.waitDone('Better wording');
  await expect(app.cards()).toHaveCount(3);
  await expect(app.card('Original wording')).toBeVisible();
  await expect(app.card('Better wording').locator('.col-label')).toContainText('Branch 1');

  // Replacing a leaf rewrites it in place.
  await app.menu('Better wording', 'Edit question…');
  await dialog.getByRole('textbox', { name: 'Edit question' }).fill('Final wording');
  await dialog.getByRole('button', { name: 'Replace and answer again' }).click();
  await expect(dialog).toBeHidden();
  await expect(app.card('Final wording')).toBeVisible();
  await expect(app.card('Better wording')).toHaveCount(0);
  await app.waitDone('Final wording');
  await expect(app.cards()).toHaveCount(3);
});

test('moves a card under another one', async ({ app, page }) => {
  await app.open();
  const { project } = await app.createCanvas('Move');
  await app.ask('Q one');
  await app.waitDone('Q one');
  await app.ask('Q two');
  await app.waitDone('Q two');
  await branchFromSelection(app, page, 'Q one', 'Q side');
  await app.waitDone('Q side');

  await app.menu('Q side', 'Move to…');
  const dialog = page.getByRole('dialog', { name: 'Move card to…' });
  await expect(dialog).toContainText('Future questions use the new path as context; answers already given stay as they are.');
  // Itself and its current parent are not offered.
  await expect(dialog.getByRole('radio', { name: /Q side/ })).toHaveCount(0);
  await expect(dialog.getByRole('radio', { name: /Q one/ })).toHaveCount(0);
  await dialog.getByRole('radio', { name: /Q two/ }).check();
  await dialog.getByRole('button', { name: 'Move', exact: true }).click();
  await expect(dialog).toBeHidden();

  // Q side now follows Q two: asking about its context lists Q two.
  await app.menu('Q side', 'Details');
  const details = page.getByRole('dialog', { name: 'Card details' });
  await expect(details).toBeVisible();
  await details.getByRole('button', { name: 'Close' }).click();
  await expect(app.cards()).toHaveCount(3);

  const graph = await page.evaluate(async (project) => {
    const projects = (await (await fetch('/api/projects')).json()) as { id: string; name: string }[];
    const p = projects.find((x) => x.name === project)!;
    const canvases = (await (await fetch(`/api/projects/${p.id}/canvases`)).json()) as { id: string }[];
    return (await (await fetch(`/api/canvases/${canvases[0]!.id}/graph`)).json()) as { cards: { question: string; id: string; parentId: string | null }[] };
  }, project);
  const byQ = (q: string) => graph.cards.find((c) => c.question === q)!;
  expect(byQ('Q side').parentId).toBe(byQ('Q two').id);
});

test('deleting a card removes everything that follows from it', async ({ app, page }) => {
  await app.open();
  await app.createCanvas('Delete');
  await app.ask('Parent');
  await app.waitDone('Parent');
  await app.ask('Child');
  await app.waitDone('Child');
  await app.ask('Grandchild');
  await app.waitDone('Grandchild');
  await expect(app.cards()).toHaveCount(3);

  await app.menu(/^Child$/, 'Delete…');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Delete this card and the one that follows from it?');
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(app.cards()).toHaveCount(1);
  await expect(app.card('Parent')).toBeVisible();
});
