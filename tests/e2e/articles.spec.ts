import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// 記事・現行仕様・比較のテンプレート（テスト用の記事 tests/fixtures/articles でビルドしたもの）
const TEMPLATES = [
  '/claude-code/hooks-format/',
  '/claude-code/settings-reference/',
  '/claude-app/plans-compare/',
  '/news/week-46/',
  '/news/',
  '/claude-code/',
  '/',
] as const;
const WIDTHS = [320, 768, 1024, 1440] as const;

for (const path of TEMPLATES) {
  for (const width of WIDTHS) {
    test(`${path} は幅 ${width}px で横にはみ出さず、axe の違反がない`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await expect(page.locator('h1')).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    });
  }
}

test('T072: 375px で、検証票の日付がスクロールしなくても見える', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/claude-code/hooks-format/');
  await expect(page.getByLabel('この記事の検証記録').getByText('2026.11.01')).toBeInViewport();
});

test('T077: beta の機能を扱う記事に状態のバナーが出る', async ({ page }) => {
  await page.goto('/claude-code/settings-reference/');
  await expect(page.getByLabel('機能の状態')).toContainText('ベータ版の機能：Code Mode');
});

test('T079: 開示欄に執筆支援と検証・編集者が出る', async ({ page }) => {
  await page.goto('/claude-code/hooks-format/');
  const box = page.getByLabel('執筆と検証');
  await expect(box).toContainText('執筆支援：AI');
  await expect(box).toContainText('検証・編集：shizukukai／検証日 2026-11-01');
});

test('T051: test 環境のビルドに下書きのページはない', async ({ page }) => {
  const response = await page.goto('/claude-code/draft-sample/');
  expect(response?.status()).toBe(404);
});

test('現行仕様の一覧で、いまのページに印が付く', async ({ page }) => {
  await page.goto('/claude-code/settings-reference/');
  await expect(page.locator('a[aria-current="page"]', { hasText: 'settings.json' })).toBeVisible();
});

for (const path of ['/claude-code/settings-reference/', '/news/week-46/'] as const) {
  test(`${path} の表は、幅 320px で横にスクロールせずに読める`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto(path);
    const scrolls = await page.evaluate(() =>
      [...document.querySelectorAll('.table-scroll')].map((e) => e.scrollWidth - e.clientWidth),
    );
    expect(scrolls.length).toBeGreaterThan(0);
    expect(scrolls.every((s) => s <= 0)).toBe(true);
  });
}

test('狭い画面の表：2列なら列の見出しをくり返さず、3列なら2つの値を左右に並べる', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/claude-code/hooks-format/');
  const tables = page.locator('.prose table');
  const twoCol = tables.filter({ hasText: '期待する結果' }).locator('tbody td + td').first();
  await expect(twoCol).toBeVisible();
  expect(await twoCol.evaluate((td) => getComputedStyle(td, '::before').content)).toBe('none');

  const row = tables.filter({ hasText: 'Hooks があるとき' }).locator('tbody tr').first();
  const [a, b] = await row
    .locator('td + td')
    .evaluateAll((tds) => tds.map((td) => td.getBoundingClientRect()));
  expect(a && b && Math.round(a.top)).toBe(b && Math.round(b.top));
  expect(a && b && b.left > a.right).toBe(true);
});

test('本文の表のセルに、列の見出しが付く', async ({ page }) => {
  await page.goto('/claude-code/settings-reference/');
  const labels = await page.locator('.prose td[data-label]').count();
  expect(labels).toBeGreaterThan(0);
});

// 日本語の本文の組み方（DESIGN.md「Typography」）。デジタル庁のデザインシステムなどに合わせた値
for (const [width, size] of [
  [390, 16],
  [1280, 17],
] as const) {
  test(`幅 ${width}px では、本文を ${size}px・1行40字以内・段落の間を行間より広く組む`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/claude-code/hooks-format/');
    await expect(page.locator('.prose > * + p').first()).toBeVisible();
    const p = await page.evaluate(() => {
      const el = document.querySelector('.prose > * + p') ?? document.body;
      const cs = getComputedStyle(el);
      return {
        size: parseFloat(cs.fontSize),
        leading: parseFloat(cs.lineHeight) / parseFloat(cs.fontSize),
        gap: parseFloat(cs.marginBlockStart),
        width: el.getBoundingClientRect().width,
        autospace: cs.getPropertyValue('text-autospace'),
      };
    });
    expect(p.size).toBe(size);
    expect(p.leading).toBeGreaterThanOrEqual(1.7);
    expect(p.width / p.size).toBeLessThanOrEqual(40);
    expect(p.gap).toBeGreaterThan(p.size * (p.leading - 1));
    expect(p.autospace).toBe('normal');
  });
}

test('小さな文字も 13px を下回らない', async ({ page }) => {
  await page.goto('/claude-code/settings-reference/');
  const smallest = await page.evaluate(() =>
    Math.min(
      ...[...document.querySelectorAll('main *, header *')]
        .filter(
          (e) =>
            e.checkVisibility() &&
            [...e.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim()),
        )
        .filter((e) => !e.closest('[aria-hidden="true"]'))
        .map((e) => parseFloat(getComputedStyle(e).fontSize)),
    ),
  );
  expect(smallest).toBeGreaterThanOrEqual(13);
});

test('狭い画面では目次をたたみ、押すと開く。本文が1画面半より上から始まる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/claude-code/hooks-format/');
  const toc = page.getByRole('navigation', { name: 'このページでやること' });
  const first = toc.getByRole('link').first();
  await expect(first).toBeHidden();
  await page.locator('.toc summary').click();
  await expect(first).toBeVisible();
  await page.locator('.toc summary').click();
  const proseTop = await page.evaluate(
    () => document.querySelector('.prose')?.getBoundingClientRect().top ?? Infinity,
  );
  expect(proseTop).toBeLessThan(844 * 1.5);
});

test('広い画面では目次を開いたまま横に置き、たたむボタンを出さない', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/claude-code/hooks-format/');
  const toc = page.getByRole('navigation', { name: 'このページでやること' });
  await expect(toc.getByRole('link').first()).toBeVisible();
  await expect(page.locator('.toc summary')).toBeHidden();
});

test('等幅の欄の日本語は、日本語の書体で表示する（MS ゴシックに落とさない）', async ({ page }) => {
  await page.goto('/claude-code/hooks-format/');
  const family = await page.evaluate(
    () => getComputedStyle(document.querySelector('code') ?? document.body).fontFamily,
  );
  expect(family).toMatch(/Plex Mono.*Noto Sans JP.*monospace/);
});

test('狭い画面の検証票は、日付を大きいまま、次回の見直しと履歴のリンクを1行にまとめる', async ({
  page,
}) => {
  const read = async (width: number) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/claude-code/hooks-format/');
    return page.evaluate(() => {
      const [next, link] = [...(document.querySelector('.ticket .details')?.children ?? [])];
      const date = document.querySelector('.ticket .date');
      return {
        sameLine:
          next !== undefined &&
          link !== undefined &&
          next.getBoundingClientRect().top === link.getBoundingClientRect().top,
        dateSize: date ? parseFloat(getComputedStyle(date).fontSize) : 0,
      };
    });
  };
  const narrow = await read(390);
  const wide = await read(1280);
  expect(narrow.sameLine).toBe(true);
  expect(wide.sameLine).toBe(false);
  expect(narrow.dateSize).toBeGreaterThanOrEqual(40);
});

test('仕組みの図は、広い画面で箱を横に並べ、狭い画面で縦に積む。どちらもアイコンを出す', async ({
  page,
}) => {
  const tops = async (): Promise<readonly number[]> =>
    page
      .locator('.flow li')
      .evaluateAll((items) => items.map((li) => Math.round(li.getBoundingClientRect().top)));

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/claude-code/hooks-format/');
  await expect(page.locator('.flow li')).toHaveCount(3);
  await expect(page.locator('.flow .item-icon svg').first()).toBeVisible();
  expect(new Set(await tops()).size).toBe(1);

  await page.setViewportSize({ width: 390, height: 844 });
  const narrow = await tops();
  expect(narrow[1]).toBeGreaterThan(narrow[0] ?? 0);
  expect(narrow[2]).toBeGreaterThan(narrow[1] ?? 0);
  await expect(page.locator('.flow figcaption')).toBeVisible();
});

test('要点・前提・比較の部品は、項目ごとにアイコンを出す', async ({ page }) => {
  await page.goto('/claude-code/hooks-format/');
  for (const selector of ['.points li', '.facts li', '.side li']) {
    const items = page.locator(selector);
    await expect(items.first()).toBeVisible();
    const withIcon = await items.evaluateAll(
      (lis) => lis.filter((li) => li.querySelector('.item-icon svg')).length,
    );
    expect(withIcon).toBe(await items.count());
  }
});

test('前提の欄は、文の中のコードで文が割れない（狭い画面で各欄が2行に収まる）', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/claude-code/hooks-format/');
  const heights = await page
    .locator('div.facts li')
    .evaluateAll((lis) => lis.map((li) => li.getBoundingClientRect().height));
  expect(heights).toHaveLength(2);
  for (const h of heights) expect(h).toBeLessThan(90);
});

test('仕組みの図の各手順に、1 から順に番号が付く', async ({ page }) => {
  await page.goto('/claude-code/hooks-format/');
  const numbers = await page
    .locator('.flow li strong')
    .evaluateAll((items) => items.map((s) => getComputedStyle(s, '::before').content));
  expect(numbers).toEqual(['counter(step)', 'counter(step)', 'counter(step)']);
  const counters = await page
    .locator('.flow li')
    .evaluateAll((items) => items.map((li) => getComputedStyle(li).counterIncrement));
  expect(counters).toEqual(['step 1', 'step 1', 'step 1']);
});

test('広い画面の表は、本文の幅いっぱいに組む', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/claude-code/hooks-format/');
  const [table, prose] = await Promise.all([
    page.locator('.prose table').first().boundingBox(),
    page.locator('.prose').boundingBox(),
  ]);
  expect(Math.round(table?.width ?? 0)).toBe(Math.round(prose?.width ?? -1));
});

test('表の中のコマンドは、狭い画面でも語の途中（「-o」の「-」の後ろ）で折らない', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/claude-code/settings-reference/');
  const words = page.locator('.prose td .code-word');
  await expect(words.filter({ hasText: /^-o$/ })).toHaveCount(1);
  const lines = await words.evaluateAll((spans) =>
    spans.map((s) => [s.textContent, s.getClientRects().length] as const),
  );
  for (const [, count] of lines) expect(count).toBe(1);
});

test('狭い画面の記事は、帯の説明文を出さず、1画面目に要点の見出しと1つ目の項目の頭を入れる', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/claude-code/hooks-format/');
  await expect(page.locator('.hero .lead')).toBeHidden();
  const heading = await page.locator('.prose h2').first().boundingBox();
  const first = await page.locator('.prose li').first().boundingBox();
  expect((heading?.y ?? 9999) + (heading?.height ?? 0)).toBeLessThanOrEqual(844);
  expect(first?.y ?? 9999).toBeLessThan(844);

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.locator('.hero .lead')).toBeVisible();
});

test('本文のコードのブロックに、中身をそのまま写すコピーのボタンがある', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/claude-code/hooks-format/');
  const block = page.locator('.prose .code-block').first();
  const button = block.getByRole('button', { name: 'コピー' });
  await expect(button).toBeVisible();
  await button.click();
  await expect(block.getByRole('button', { name: 'コピーしました' })).toBeVisible();
  // Windows のクリップボードは改行を CRLF にして返すので、LF にそろえて比べる
  const copied = (await page.evaluate(() => navigator.clipboard.readText())).replaceAll('\r\n', '\n');
  expect(copied).toBe(await block.locator('pre').textContent());
});

test('コピーのボタンは、狭い画面でもコードの1行目に重ならない', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/claude-code/hooks-format/');
  const gap = await page.locator('.prose .code-block').first().evaluate((block) => {
    const button = block.querySelector('button');
    const pre = block.querySelector('pre');
    if (!button || !pre) return -1;
    const range = document.createRange();
    range.selectNodeContents(pre);
    const firstLine = range.getClientRects()[0];
    return firstLine ? firstLine.top - button.getBoundingClientRect().bottom : -1;
  });
  expect(gap).toBeGreaterThanOrEqual(0);
});

test('プロンプトの枠（text）は淡い地に本文の書体で組み、コードの枠は黒い地のまま', async ({ page }) => {
  await page.goto('/claude-code/hooks-format/');
  const style = (selector: string) =>
    page.locator(selector).first().evaluate((el) => {
      const cs = getComputedStyle(el);
      return { bg: cs.backgroundColor, font: cs.fontFamily, size: parseFloat(cs.fontSize) };
    });
  const body = await style('.prose > p');
  const prompt = await style('.prose pre.language-text');
  const code = await style('.prose pre.language-json');
  expect(prompt.font).toBe(body.font);
  expect(prompt.size).toBeGreaterThanOrEqual(15);
  expect(prompt.bg).not.toBe(code.bg);
  expect(code.font).not.toBe(body.font);
});

test('プロンプトは見出しの文字なしで、図や注記と違う地の色にし、コピーのボタンは右上に置く', async ({ page }) => {
  await page.goto('/claude-code/hooks-format/');
  const block = page.locator('.prose .code-block.prompt').first();
  await expect(block.locator('.label')).toHaveCount(0);
  const bg = (sel: string) =>
    page.locator(sel).first().evaluate((el) => getComputedStyle(el).backgroundColor);
  const [prompt, points, callout] = await Promise.all([
    bg('.prose .code-block.prompt'),
    bg('.prose .points'),
    bg('.prose .callout'),
  ]);
  expect(prompt).not.toBe(points);
  expect(prompt).not.toBe(callout);
  const [blockBox, buttonBox] = await Promise.all([
    block.boundingBox(),
    block.getByRole('button', { name: 'コピー' }).boundingBox(),
  ]);
  expect(blockBox && buttonBox).toBeTruthy();
  if (!blockBox || !buttonBox) return;
  expect(blockBox.x + blockBox.width - (buttonBox.x + buttonBox.width)).toBeLessThan(24);
  expect(buttonBox.y - blockBox.y).toBeLessThan(24);
});

test('広い画面のプロンプトは、コピーのボタンを右の余白に置き、文と重ねない', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/claude-code/hooks-format/');
  const block = page.locator('.prose .code-block.prompt').first();
  const overlap = await block.evaluate((el) => {
    const pre = el.querySelector('pre');
    const button = el.querySelector('button');
    if (!pre || !button) return 1;
    const range = document.createRange();
    range.selectNodeContents(pre);
    const b = button.getBoundingClientRect();
    return [...range.getClientRects()].filter(
      (r) => r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom,
    ).length;
  });
  expect(overlap).toBe(0);
  // 1行目の文字が枠の上から近い（ボタンの高さぶん空けていたころは約 75px）
  const gap = await block.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el.querySelector('pre') ?? el);
    return (range.getClientRects()[0]?.top ?? 999) - el.getBoundingClientRect().top;
  });
  expect(gap).toBeLessThan(50);
});
