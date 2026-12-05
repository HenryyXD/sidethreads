import { expect, test } from './fixtures.ts';

test('organize leaves no card overlapping another', async ({ app, page }) => {
  await app.open();
  await app.createCanvas('Layout');
  await app.ask('[long] one');
  await app.waitDone('[long] one');
  await app.ask('[long] two');
  await app.waitDone('[long] two');
  await app.card('[long] one').locator('.a li').first().selectText();
  await page.keyboard.press('Shift');
  await page.getByRole('button', { name: 'Ask about the selected passage' }).click();
  await app.ask('[long] side');
  await app.waitDone('[long] side');
  await app.ask('[long] side two');
  await app.waitDone('[long] side two');
  await expect(app.cards()).toHaveCount(4);

  await page.getByTestId('organize').click();
  await page.waitForTimeout(600); // the camera animation and the debounced save

  const boxes = [];
  for (const card of await app.cards().all()) boxes.push(await app.box(card));
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!;
      const b = boxes[j]!;
      const overlap = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
      expect(overlap, `cards ${i} and ${j} overlap`).toBe(false);
    }
  }
});

test('a growing answer pushes the cards below it instead of covering them', async ({ app }) => {
  await app.open();
  await app.createCanvas('Growth');
  await app.ask('Short one');
  await app.waitDone('Short one');
  await app.ask('[long] growing');
  await app.waitDone('[long] growing');
  await app.ask('After it');
  await app.waitDone('After it');
  const upper = await app.box(app.card('[long] growing'));
  const lower = await app.box(app.card('After it'));
  expect(lower.y).toBeGreaterThanOrEqual(upper.y + upper.height - 1);
});
