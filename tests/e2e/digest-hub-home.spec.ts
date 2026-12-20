import { expect, test } from '@playwright/test';

test.describe('T078: 変更表の絞り込み', () => {
  test('製品と破壊的な変更で絞り込める', async ({ page }) => {
    await page.goto('/news/week-46/');
    const rows = page.locator('[data-change-table] tbody tr:visible');
    await expect(rows).toHaveCount(3);
    await page.getByLabel('Codex').check();
    await expect(rows).toHaveCount(1);
    await page.getByLabel('Codex').uncheck();
    await page.getByLabel('破壊的な変更だけ').check();
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('旧セッション API が削除された');
    await expect(page.locator('[data-change-count]')).toHaveText('3 件中 1 件を表示');
  });
});

test('「対応が必要な人」は行ごとに確認の印を付けられ、件数と印が再読み込み後も残る', async ({
  page,
}) => {
  await page.goto('/news/week-46/');
  const progress = page.locator('.read-progress');
  await expect(progress).toHaveText('2 件中 0 件を確認済み');
  await page.getByLabel('確認した：ステータス行を自分で設定している').check();
  await expect(progress).toHaveText('2 件中 1 件を確認済み');
  await page.reload();
  await expect(page.getByLabel('確認した：ステータス行を自分で設定している')).toBeChecked();
  await expect(page.locator('tr[data-read]')).toHaveCount(1);
  await page.getByLabel('確認した：旧セッション API を呼び出している').check();
  await expect(progress).toHaveText('2 件すべて確認済み');
});

test('ニュースの冒頭に全体像の図：件数と、製品ごとの横棒（破壊的な変更を分けて）を出す', async ({
  page,
}) => {
  await page.goto('/news/week-46/');
  const overview = page.locator('[data-change-overview]');
  await expect(overview.locator('.stats dd')).toHaveText(['3 件', '1 件', '3']);
  await expect(overview.locator('.bars li')).toHaveCount(3);
  await expect(overview.locator('.bars li').first()).toContainText('1 件（破壊的 1）');
  const bar = await overview.locator('.bars rect.breaking').first().boundingBox();
  expect(bar?.width ?? 0).toBeGreaterThan(10);
  await expect(overview.locator('figcaption')).toHaveText('種類別：新機能 1・変更 1・削除 1');
});

test.describe('JS が無効のとき', () => {
  test.use({ javaScriptEnabled: false });

  test('「対応が必要な人」は、印と件数のない、ふつうの表のまま', async ({ page }) => {
    await page.goto('/news/week-46/');
    await expect(page.locator('#対応が必要な人 ~ .table-scroll tbody tr')).toHaveCount(2);
    await expect(page.locator('.read-mark, .read-progress')).toHaveCount(0);
  });

  test('T078: 絞り込みの欄は出さず、全件が見える', async ({ page }) => {
    await page.goto('/news/week-46/');
    await expect(page.locator('[data-change-table] tbody tr:visible')).toHaveCount(3);
    await expect(page.locator('[data-change-filter]')).toBeHidden();
  });
});

test('ホームは新しい順：トップに 3 本、残りは公開日ごとに並ぶ', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-top] .title')).toHaveText([
    '第46週の公式の変更',
    'Claude のプランの選び方',
    'Codex CLI を入れて最初の作業を頼む',
  ]);
  await expect(page.locator('[data-river] h3')).toHaveText(['10月2日(金)', '9月1日(火)']);
  await expect(page.locator('[data-river] li').first()).toContainText('CC07');
  await expect(page.locator('[data-river] li').first()).toContainText(
    'Hooks で保存のたびに整形する',
  );
});

test('T317: 記事のある会社は order の順に並び、製品はハブへリンクする', async ({ page }) => {
  await page.goto('/');
  // 記事のある会社だけを order の順に。記事のない製品は「準備中」に 1 行でたたむ
  await expect(page.locator('#vendors h3')).toHaveText(['Anthropic', 'OpenAI']);
  await expect(page.locator('#vendors .pending')).toContainText('製品は準備中');
  const vendors = page.locator('#vendors');
  await expect(vendors.getByRole('link', { name: /Claude Code/ })).toHaveAttribute(
    'href',
    '/claude-code/',
  );
  await expect(vendors.getByRole('link', { name: /Gemini/ })).toHaveCount(0);
});

test('連載の欄から連載のページへ行ける', async ({ page }) => {
  await page.goto('/');
  await expect(
    page.locator('#series').getByRole('link', { name: /はじめての Claude Code/ }),
  ).toHaveAttribute('href', '/series/claude-code-first-steps/');
});

test('製品のハブは記事を並べ、記事番号でリンクする', async ({ page }) => {
  await page.goto('/claude-code/');
  await expect(page.locator('h1')).toHaveText('Claude Code の使い方');
  await expect(page.getByRole('link', { name: /CC07/ })).toHaveAttribute(
    'href',
    '/claude-code/hooks-format/',
  );
});

test('ニュースの一覧は新しい順で、破壊的な変更を示す', async ({ page }) => {
  await page.goto('/news/');
  await expect(page.getByRole('link', { name: /第46週の公式の変更/ })).toContainText(
    '破壊的な変更を含む',
  );
});

test('製品のハブの英字見出しは製品 ID から作る（日本語を英字の書体で出さない）', async ({
  page,
}) => {
  await page.goto('/claude-app/');
  await expect(page.locator('p.en').first()).toHaveText('CLAUDE APP');
});

test('ホームは検証日と状態を見せる（公開日ではなく）', async ({ page }) => {
  await page.goto('/');
  const first = page.locator('[data-top] li').first();
  await expect(first).toContainText('出典確認 2026-11-14');
  await expect(page.locator('[data-top] li').nth(1)).toContainText('検証');
  await expect(page.locator('[data-top] li').nth(1).locator('.pill')).toBeVisible();
  await expect(page.getByRole('list', { name: '検証の状況' })).toContainText('見直しが必要');
});

test('ホームの冒頭は、各社の使い方と変化をまとめるサイトだと伝える', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('AI の使い方と変化を、ひとつの場所で。');
  await expect(page).toHaveTitle('AI の使い方と変化を、ひとつの場所で | semantictime.net');
});

test('製品のハブは読者向けの言葉で書き、作る側の決まりを出さない', async ({ page }) => {
  await page.goto('/claude-code/');
  await expect(page.locator('main')).not.toContainText('記事番号は固定');
  await expect(page.getByRole('heading', { name: '読む順に並べた記事' })).toBeVisible();
});

test('ニュースは本文（要点）を先に、変更の一覧を後に置く', async ({ page }) => {
  await page.goto('/news/week-46/');
  const summaryY = (await page.getByRole('heading', { name: '要するに' }).boundingBox())?.y ?? 0;
  const tableY = (await page.locator('[data-change-table]').boundingBox())?.y ?? 0;
  expect(summaryY).toBeLessThan(tableY);
});

test('ホームの帯に扱う製品、下に公式の変更の帯を出す（帯を低くするため、検証票は帯に重ねない）', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.hero-ticket')).toHaveCount(0);
  await expect(page.getByRole('list', { name: '扱う製品' })).toContainText('Claude Code');

  const band = page.getByRole('region', { name: '変わった、そのあと。' });
  await expect(band).toContainText('直近 7 日に');
  await expect(band.getByRole('row').nth(1)).toContainText('Anthropic');
});

test('狭い画面の新着：状態の札は題の下（2列目）に置き、日付を途中で折り返さない', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const item = page.locator('[data-river] li a').first();
  const [text, pill] = await Promise.all([
    item.locator('.text').boundingBox(),
    item.locator('.pill').boundingBox(),
  ]);
  expect(Math.round(pill?.x ?? 0)).toBe(Math.round(text?.x ?? -1));
  const heights = await page
    .locator('[data-river] .meta .nb')
    .evaluateAll((spans) => spans.map((s) => s.getClientRects().length));
  for (const lines of heights) expect(lines).toBe(1);
});

test('ホームの「目的から探す」：アイコンのカードが行き先と本数を示し、狭い画面では 2 列', async ({
  page,
}) => {
  await page.goto('/');
  const cards = page.locator('[data-goals] a');
  expect(await cards.count()).toBeGreaterThan(0);
  for (const card of await cards.all()) {
    await expect(card.locator('svg')).toBeVisible();
    await expect(card).toContainText(/記事 [1-9]\d* 本/);
    const href = await card.getAttribute('href');
    expect((await page.request.get(href ?? '')).status()).toBe(200);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  const columns = await page
    .locator('[data-goals]')
    .evaluate((ul) => getComputedStyle(ul).gridTemplateColumns.split(' ').length);
  expect(columns).toBe(2);
  await expect(page.locator('[data-goals] .goal-desc').first()).toBeHidden();
});

test('ニュースの一覧はカード：変わった製品を札で並べ、狭い画面では 1 列', async ({ page }) => {
  await page.goto('/news/');
  const card = page.getByRole('link', { name: /第46週の公式の変更/ });
  await expect(card.locator('.chip').first()).toBeVisible();
  const names = await card.locator('.chip').allTextContents();
  expect(new Set(names).size).toBe(names.length);
  // 札は products.yaml の順（Anthropic が OpenAI より先）
  expect(names.indexOf('Claude Code')).toBeLessThan(names.indexOf('Codex'));

  await page.setViewportSize({ width: 390, height: 844 });
  const columns = await page
    .locator('.list')
    .evaluate((ol) => getComputedStyle(ol).gridTemplateColumns.split(' ').length);
  expect(columns).toBe(1);
});
