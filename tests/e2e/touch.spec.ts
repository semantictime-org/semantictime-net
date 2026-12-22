import { expect, test } from '@playwright/test';

// 狭い画面で、小さく見える部品も指で押せること（見た目の外側まで反応するかを、実際の点で確かめる）
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

const hits = (el: Element, at: readonly [number, number]) => {
  const box = el.getBoundingClientRect();
  const x = box.x + box.width / 2 + at[0];
  const y = box.y + box.height / 2 + at[1];
  return el.contains(document.elementFromPoint(x, y));
};

test('記事の冒頭の路線の丸は、中心から 15px 離れても押せる', async ({ page }) => {
  await page.goto('/claude-code/hooks-format/');
  const stop = page.locator('[data-route-strip] a.stop').first();
  await stop.scrollIntoViewIfNeeded();
  for (const at of [
    [0, 15],
    [0, -15],
    [15, 0],
    [-15, 0],
  ] as const)
    expect(await stop.evaluate(hits, at), String(at)).toBe(true);
});

test('パンくずは、文字の上下 8px まで押せる', async ({ page }) => {
  await page.goto('/claude-code/hooks-format/');
  const link = page.locator('main header nav a').first();
  for (const at of [
    [0, 16],
    [0, -16],
  ] as const)
    expect(await link.evaluate(hits, at), String(at)).toBe(true);
});
