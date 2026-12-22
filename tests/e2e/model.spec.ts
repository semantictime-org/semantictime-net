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
  const model = page.locator('[data-model="mcp"]');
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
  const { violations } = await new AxeBuilder({ page }).include('[data-model="mcp"]').analyze();
  expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test('立体を描けない環境では、模型の代わりに同じ内容の一覧を見せる', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto(PATH);
  const model = page.locator('[data-model="mcp"]');
  await model.scrollIntoViewIfNeeded();
  await expect(model.locator('ol > li')).toHaveCount(3);
  await expect(model.locator('ol')).toBeVisible();
  await expect(model.locator('canvas')).toBeHidden();
});

// 動きを減らす設定では、札を選ぶとその場面の終わりの形になる
const ENDS = [
  { name: 'agent', path: '/claude-code/settings-reference/', totals: ['1', '2', '3'] },
  { name: 'token', path: '/claude-code/settings-reference/', totals: ['9', '6', '7'] },
  { name: 'context', path: '/claude-app/plans-compare/', totals: ['4', '10', '9'] },
  { name: 'hooks', path: '/claude-app/plans-compare/', totals: ['2', '4', '3'] },
];
for (const { name, path, totals } of ENDS) {
  test(`${name} の模型は、どの順に札を選んでも、その場面の終わりの数になる`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await allowSlowGpu(page);
    await page.goto(path);
    const model = page.locator(`[data-model="${name}"]`);
    await model.scrollIntoViewIfNeeded();
    await expect(model).toHaveAttribute('data-step', '0', { timeout: 15_000 });
    await expect(model.getByRole('button', { name: '止める' })).toBeHidden();
    for (const i of [0, 2, 1, 2, 0]) {
      await model.locator('[data-steps] button').nth(i).click();
      await expect(model.locator('[data-total]')).toHaveText(totals[i] ?? '');
    }
  });
}
