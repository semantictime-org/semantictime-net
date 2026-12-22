import { expect, test } from '@playwright/test';

test('ナビの「製品」は専用の一覧ページへ移る', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'メイン' });
  await expect(nav.getByRole('link', { name: '製品' })).toHaveAttribute('href', '/products/');
});

test('製品の一覧は、記事のある製品を街区に、ほかの製品を会社ごとにまとめる', async ({ page }) => {
  await page.goto('/products/');
  await expect(page.locator('h1')).toHaveText('製品から探す');
  const cc = page.locator('.district[data-product="claude-code"]');
  await expect(cc.getByRole('heading').getByRole('link')).toHaveAttribute('href', '/claude-code/');
  // 奥の建物は 1 棟が記事 1 本で、下の駅と同じ数
  await expect(cc.locator('.tower')).toHaveCount(await cc.locator('.stops > li').count());
  const google = page.locator('[data-vendor="google"]');
  await expect(google).toContainText('Gemini アプリ');
  await expect(google).toContainText('第46週の変更なし');
  // 記事のない製品は、最新のニュースにある変更から読みに行ける
  await expect(
    page.locator('[data-vendor="anthropic"]').getByRole('link', { name: '第46週の変更 1 件' }),
  ).toHaveAttribute('href', '/news/week-46/');
});

test('製品の街区は勝手に動き、「動きを止める」で止まる。動きを減らす設定では動かない', async ({
  page,
}) => {
  const paper = page.locator('[data-diorama="claude-app"] [data-paper]');
  const pause = page.getByRole('button', { name: '動きを止める' });
  const frame = () => paper.getAttribute('opacity');
  await page.goto('/products/');
  await expect.poll(frame).toBe('0.000');
  await pause.click();
  const stopped = await page.locator('[data-ask]').getAttribute('opacity');
  await page.waitForTimeout(400);
  expect(await page.locator('[data-ask]').getAttribute('opacity')).toBe(stopped);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect(pause).toBeHidden();
  expect(await frame()).toBeNull();
});

test('連載は、バックナンバーの上に説明と回数を出す（公開済みの回がある連載だけ）', async ({
  page,
}) => {
  await page.goto('/archive/');
  const first = page.locator('[data-series="claude-code-first-steps"]');
  await expect(first.getByRole('link')).toHaveAttribute('href', '/series/claude-code-first-steps/');
  await expect(first).toContainText('2 回');
  await expect(page.locator('[data-series="ai-glossary"]')).toHaveCount(0);
});
