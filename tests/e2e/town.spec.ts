import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// ホームの冒頭の「夜の街」。テストの環境には GPU の助けがなく、ふだんは路線図に戻るので、
// 街を確かめるときだけ「遅い環境では描かない」の指定を外す。
const allowSlowGpu = (page: Page) =>
  page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      options?: object,
    ) {
      return Reflect.apply(original, this, [
        type,
        { ...options, ...(type.startsWith('webgl') && { failIfMajorPerformanceCaveat: false }) },
      ]) as RenderingContext | null;
    } as typeof original;
  });
const noGpu = (page: Page) =>
  page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });

test.describe('立体の街', () => {
  test.beforeEach(async ({ page }) => {
    await allowSlowGpu(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-town', 'on', { timeout: 20_000 });
  });

  test('駅は記事へのリンクで、路線図と同じ記事が同じ順に並ぶ。路線図はしまう', async ({ page }) => {
    const hrefs = (selector: string) =>
      page.locator(selector).evaluateAll((links) => links.map((a) => a.getAttribute('href')));
    expect(await hrefs('.town a.stop')).toEqual(await hrefs('[data-route-map] .wide a.station'));
    await expect(page.locator('[data-route-map]')).toBeHidden();
  });

  test('駅を押すと記事が開き、読んだ駅に灯りがともる', async ({ page }) => {
    const count = page.locator('[data-town-count]');
    await expect(count).toHaveText(/^0 \//);
    const stop = page.locator('.hero .town a.stop').last();
    const href = (await stop.getAttribute('href')) ?? '';
    await stop.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await page.waitForLoadState(); // 読んだ記録は記事の読み込みの後に付く
    await page.goto('/');
    await expect(count).toHaveText(/^1 \//, { timeout: 20_000 });
    await expect(page.locator('.hero .town a.stop.read')).toHaveCount(1);
  });

  test('キーボードで駅に移ると、記事の題が見える', async ({ page }) => {
    const stop = page.locator('.hero .town a.stop').first();
    await stop.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(stop).toBeFocused();
    await expect(stop.locator('.tip')).toHaveCSS('opacity', '1');
  });

  test('アクセシビリティの違反がない', async ({ page }) => {
    const { violations } = await new AxeBuilder({ page }).include('.hero').analyze();
    expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});

test('動きを止めるボタンで、電車が止まる', async ({ page }) => {
  await allowSlowGpu(page);
  await page.goto('/');
  const button = page.locator('.hero').getByRole('button', { name: '動きを止める' });
  await expect(button).toBeVisible({ timeout: 20_000 });
  await button.click();
  await expect(page.locator('.hero').getByRole('button', { name: '動かす' })).toBeVisible();
});

test('街を描けない環境では、冒頭を低く戻して路線図を見せる', async ({ page }) => {
  await noGpu(page);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-town', 'off');
  await expect(page.locator('.hero .town')).toHaveCount(0);
  await expect(page.locator('[data-route-map] .wide')).toBeVisible();
  expect((await page.locator('main .body').first().boundingBox())?.y).toBeLessThan(440);
});

test.describe('狭い画面の街', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`電車を待たずに、ボタンと指で先の駅まで動かせる（動き：${reducedMotion}）`, async ({
      page,
    }) => {
      await allowSlowGpu(page);
      await page.emulateMedia({ reducedMotion });
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('data-town', 'on', { timeout: 20_000 });
      const first = page.locator('.hero .town .stop').first();
      const last = page.locator('.hero .town .stop').last();
      await expect(first).toBeVisible();
      await expect(last).toBeHidden();

      const next = page.getByRole('button', { name: '先の駅を見る' });
      while (await next.isEnabled()) await next.click();
      await expect(last).toBeVisible();
      await expect(first).toBeHidden();

      // 駅の上から動かし始めても、記事は開かない
      const town = await page.locator('.hero .town').boundingBox();
      const y = (town?.y ?? 0) + 200;
      for (let i = 0; i < 6 && (await first.isHidden()); i++) {
        await page.mouse.move(60, y);
        await page.mouse.down();
        await page.mouse.move(340, y, { steps: 8 });
        await page.mouse.up();
        await page.waitForTimeout(300);
      }
      await expect(first).toBeVisible();
      await expect(page).toHaveURL('/');
      await expect(page.locator('.hero .town')).toHaveCSS('touch-action', 'pan-y');
    });
  }
});
