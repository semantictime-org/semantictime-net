import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// 記事の「触れる模型」。テスト用の記事（hooks-format）の終わりに置いてある。
const PATH = '/claude-code/hooks-format/';
// テストの環境には GPU の助けがないので、街のテスト（town.spec）と同じく「遅い環境では描かない」の指定を外す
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

test('模型は勝手に次の場面へ進み、札を選ぶとその場面に留まる', async ({ page }) => {
  await allowSlowGpu(page);
  await page.goto(PATH);
  const model = page.locator('[data-mcp-model]');
  await model.scrollIntoViewIfNeeded();
  await expect(model).toHaveAttribute('data-step', '0', { timeout: 15_000 });
  await model.locator('canvas').scrollIntoViewIfNeeded();
  await expect(model.locator('[data-total]')).toHaveText('9');
  await expect(model).toHaveAttribute('data-step', '1', { timeout: 20_000 });
  await expect(model.locator('[data-total]')).toHaveText('6');

  await model.getByRole('button', { name: '中を見る' }).click();
  await expect(model.getByRole('button', { name: '中を見る' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(model.locator('[data-say]')).toContainText('クライアントが1つずつ');
  await model.getByRole('button', { name: '止める' }).click();
  await expect(model.getByRole('button', { name: '動かす' })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include('[data-mcp-model]').analyze();
  expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test('立体を描けない環境では、模型の代わりに同じ内容の一覧を見せる', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto(PATH);
  const model = page.locator('[data-mcp-model]');
  await model.scrollIntoViewIfNeeded();
  await expect(model.locator('ol > li')).toHaveCount(3);
  await expect(model.locator('ol')).toBeVisible();
  await expect(model.locator('canvas')).toBeHidden();
});
