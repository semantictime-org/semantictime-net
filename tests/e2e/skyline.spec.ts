import { expect, test } from '@playwright/test';

test('一覧の冒頭の街並み：1 棟が記事 1 本で、読むと灯りがともる', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/level/beginner/');
  const towers = page.locator('[data-skyline] .tower');
  await expect(towers).toHaveCount(await page.locator('[data-level-list] > li').count());
  await expect(page.locator('[data-skyline] .tower.visited')).toHaveCount(0);

  const href = (await towers.first().getAttribute('data-stop-href')) ?? '/';
  await page.goto(href);
  await page.goto('/level/beginner/');
  await expect(page.locator('[data-skyline] .tower.visited')).toHaveCount(1);
});

test('街並みは題と重ならず、狭い画面では出さない', async ({ page }) => {
  for (const path of ['/products/', '/news/', '/level/beginner/']) {
    await page.setViewportSize({ width: 880, height: 800 });
    await page.goto(path);
    const text = await page.locator('.hero .main').boundingBox();
    const tower = await page.locator('[data-skyline] .tower').first().boundingBox();
    expect((text?.x ?? 0) + (text?.width ?? 0)).toBeLessThanOrEqual(tower?.x ?? 0);
    await page.setViewportSize({ width: 390, height: 800 });
    await expect(page.locator('[data-skyline]')).toBeHidden();
  }
});
