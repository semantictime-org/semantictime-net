import { expect, test } from '@playwright/test';

const ITEMS = ['学ぶ順', '製品', '用語', 'ニュース', '検索'];

test('ヘッダーのナビは、学ぶ順・製品・用語・ニュース・検索', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'メイン' });
  for (const label of ITEMS) {
    await expect(nav.getByRole('link', { name: label })).toBeVisible();
  }
  await expect(nav.getByRole('link', { name: '学ぶ順' })).toHaveAttribute('href', '/level/');
  await expect(nav.getByRole('link', { name: '用語' })).toHaveAttribute(
    'href',
    '/series/ai-glossary/',
  );
});

test('連載とバックナンバーへは、フッターから行ける', async ({ page }) => {
  await page.goto('/');
  const find = page.getByRole('navigation', { name: '探す' });
  await expect(find.getByRole('link', { name: '連載' })).toHaveAttribute('href', '/series/');
  await expect(find.getByRole('link', { name: 'バックナンバー' })).toHaveAttribute(
    'href',
    '/archive/',
  );
});

test('学ぶ順のページは、初級から上級までを並べ、これから書く記事をリンクにしない', async ({
  page,
}) => {
  await page.goto('/level/');
  await expect(page.locator('h1')).toHaveText('学ぶ順');
  const sections = page.locator('[data-level-section]');
  await expect(sections.locator('h2')).toHaveText([/初級/, /中級/, /上級/]);
  await expect(sections.nth(0).getByRole('link').first()).toBeVisible();
  await expect(sections.nth(2).getByText('予定').first()).toBeVisible();
  await expect(sections.nth(2).locator('.planned a')).toHaveCount(0);
});

test('スマホ幅でもナビの項目を隠さない', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'メイン' });
  for (const label of ITEMS) {
    await expect(nav.getByRole('link', { name: label })).toBeVisible();
  }
  // ページ全体は横にはみ出さない（ナビの帯の中だけで横に送る）
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
