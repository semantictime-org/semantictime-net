import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// 記事・現行仕様・比較のテンプレート（テスト用の記事 tests/fixtures/articles でビルドしたもの）
const TEMPLATES = [
  '/claude-code/hooks-format/',
  '/claude-code/settings-reference/',
  '/claude-app/plans-compare/',
  '/codex/setup/',
  '/news/week-46/',
  '/news/',
  '/claude-code/',
  '/level/beginner/',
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

test('検証票に AI の使用を出し、方針へつなぐ。使っていない記事には出さない', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/claude-code/hooks-format/');
  const ai = page
    .getByLabel('この記事の検証記録')
    .getByRole('link', { name: '執筆と検証に AI を使用' });
  await expect(ai).toBeVisible();
  await expect(ai).toHaveAttribute('href', '/about/method/');
  await page.goto('/claude-code/settings-reference/');
  await expect(page.getByLabel('この記事の検証記録')).toBeVisible();
  await expect(ai).toHaveCount(0);
});

test('T077: beta の機能を扱う記事に状態のバナーが出る', async ({ page }) => {
  await page.goto('/claude-code/settings-reference/');
  await expect(page.getByLabel('機能の状態')).toContainText('ベータ版の機能：Code Mode');
});

test('T079: 記事の末尾に執筆支援・検証者の欄を出さない（検証票の 1 行と「検証と編集の方針」のページに書く）', async ({
  page,
}) => {
  await page.goto('/claude-code/hooks-format/');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.getByLabel('執筆と検証')).toHaveCount(0);
  await expect(page.getByText('執筆支援：AI')).toHaveCount(0);
});

test('T051: test 環境のビルドに下書きのページはない', async ({ page }) => {
  const response = await page.goto('/claude-code/draft-sample/');
  expect(response?.status()).toBe(404);
});

test('現行仕様が 1 本だけの製品では、自分へのリンクだけの一覧を出さない', async ({ page }) => {
  await page.goto('/claude-code/settings-reference/');
  await expect(page.getByRole('navigation', { name: 'Claude Code の現行仕様' })).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'このページの項目' })).toBeVisible();
});

for (const path of ['/claude-code/settings-reference/', '/news/week-46/'] as const) {
  test(`${path} の表は、幅 320px で横にスクロールせずに読める`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto(path);
    // ニュースの変更表は「表で見る」にたたんであるので、開いてから測る
    await page
      .locator('[data-change-details]')
      .evaluateAll((ds) => ds.forEach((d) => d.setAttribute('open', '')));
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
  test(`幅 ${width}px では、本文を ${size}px・1行46字以内・段落の間を行間より広く組む`, async ({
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
    expect(p.leading).toBeLessThanOrEqual(1.8);
    expect(p.width / p.size).toBeLessThanOrEqual(46);
    expect(p.gap).toBeGreaterThan(p.size * (p.leading - 1));
    expect(p.autospace).toBe('normal');
  });
}

test('本文の h2 は左の線と下の細い罫で区切り、面は塗らない。罫は欄の幅いっぱい（節の切れ目を見せつつ重くしない）', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/claude-code/hooks-format/');
  const h2 = await page.evaluate(() => {
    const el = document.querySelector('.prose h2');
    if (!el) throw new Error('h2 がない');
    const cs = getComputedStyle(el);
    return {
      bg: cs.backgroundColor,
      line: cs.borderInlineStartWidth,
      rule: cs.borderBlockEndWidth,
      width: el.getBoundingClientRect().width,
      prose: document.querySelector('.prose')?.getBoundingClientRect().width ?? 0,
    };
  });
  expect(h2.bg).toBe('rgba(0, 0, 0, 0)');
  expect(h2.line).toBe('4px');
  expect(h2.rule).toBe('1px');
  expect(h2.width).toBeGreaterThan(h2.prose - 2);
});

test('広い画面では、図・コードとプロンプト・注意の枠を文の1行より広く、欄の幅いっぱいに使う', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/claude-code/hooks-format/');
  const w = await page.evaluate(() => {
    const width = (sel: string) => document.querySelector(sel)?.getBoundingClientRect().width ?? 0;
    return {
      prose: width('.prose'),
      p: width('.prose > p'),
      figure: width('.prose > .points'),
      code: width('.prose pre'),
      callout: width('.prose > .callout'),
    };
  });
  expect(w.figure).toBeGreaterThan(w.p + 100);
  expect(w.figure).toBeCloseTo(w.prose, 0);
  expect(w.code).toBeGreaterThan(w.prose - 2);
  expect(w.callout).toBeCloseTo(w.prose, 0);
});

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

test('検証票は、広い画面で次回の見直しと履歴のリンクを見せ、狭い画面では隠して日付を大きいまま見せる', async ({
  page,
}) => {
  const details = page.locator('.ticket .details');

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/claude-code/hooks-format/');
  await expect(details).toBeVisible();
  await expect(details.locator('> *')).toHaveCount(2);

  await page.setViewportSize({ width: 390, height: 900 });
  await expect(details).toBeHidden();
  const dateSize = await page
    .locator('.ticket .date')
    .evaluate((date) => parseFloat(getComputedStyle(date).fontSize));
  expect(dateSize).toBeGreaterThanOrEqual(40);
});

test('検証票：黒い帯の上の1行の形（slim）でも、公式の変更の文字が読める', async ({ page }) => {
  await page.goto('/claude-code/hooks-format/');
  await expect(page.locator('.ticket .upstream')).toBeVisible();
  await page.locator('.ticket').evaluate((ticket) => {
    ticket.classList.remove('wide');
    ticket.classList.add('slim');
  });
  const { violations } = await new AxeBuilder({ page }).include('.ticket').analyze();
  expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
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

test('本文のコードのブロックに、中身をそのまま写すコピーのボタンがある', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/claude-code/hooks-format/');
  const block = page.locator('.prose .code-block').first();
  const button = block.getByRole('button', { name: 'コピー' });
  await expect(button).toBeVisible();
  await button.click();
  await expect(block.getByRole('button', { name: 'コピーしました' })).toBeVisible();
  // Windows のクリップボードは改行を CRLF にして返すので、LF にそろえて比べる
  const copied = (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
    '\r\n',
    '\n',
  );
  expect(copied).toBe(await block.locator('pre').textContent());
});

test('コピーのボタンは、狭い画面でもコードの1行目に重ならない', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/claude-code/hooks-format/');
  const gap = await page
    .locator('.prose .code-block')
    .first()
    .evaluate((block) => {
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

test('プロンプトの枠（text）は淡い地に本文の書体で組み、コードの枠は黒い地のまま', async ({
  page,
}) => {
  await page.goto('/claude-code/hooks-format/');
  const style = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((el) => {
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

test('プロンプトは左上に「プロンプト」の札、暗い地に明るい文字で、コピーのボタンは右上に置く', async ({
  page,
}) => {
  await page.goto('/claude-code/hooks-format/');
  const block = page.locator('.prose .code-block.prompt').first();
  await expect(block.locator('.label')).toHaveText('プロンプト');
  const bg = (sel: string) =>
    page
      .locator(sel)
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor);
  const [prompt, points, callout, code] = await Promise.all([
    bg('.prose .code-block.prompt'),
    bg('.prose .points'),
    bg('.prose .callout'),
    bg('.prose pre.language-json'),
  ]);
  expect(new Set([prompt, points, callout, code]).size).toBe(4);
  const [blockBox, labelBox, buttonBox] = await Promise.all([
    block.boundingBox(),
    block.locator('.label').boundingBox(),
    block.getByRole('button', { name: 'コピー' }).boundingBox(),
  ]);
  expect(blockBox && labelBox && buttonBox).toBeTruthy();
  if (!blockBox || !labelBox || !buttonBox) return;
  expect(labelBox.x - blockBox.x).toBeLessThan(2);
  expect(blockBox.x + blockBox.width - (buttonBox.x + buttonBox.width)).toBeLessThan(24);
});

test('広い画面のプロンプトでも、コピーのボタンと札を文と重ねない', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/claude-code/hooks-format/');
  const block = page.locator('.prose .code-block.prompt').first();
  const overlap = await block.evaluate((el) => {
    const pre = el.querySelector('pre');
    const marks = [el.querySelector('button'), el.querySelector('.label')].filter(
      (m): m is Element => m !== null,
    );
    if (!pre || marks.length < 2) return 1;
    const range = document.createRange();
    range.selectNodeContents(pre);
    const lines = [...range.getClientRects()];
    return marks
      .map((m) => m.getBoundingClientRect())
      .flatMap((b) =>
        lines.filter(
          (r) => r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom,
        ),
      ).length;
  });
  expect(overlap).toBe(0);
});

test('次の駅のカードは、長いカタカナの題でも幅 320px からはみ出さない', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/claude-code/settings-reference/');
  await page
    .locator('[data-next-stop] .title')
    .evaluate(
      (el) => (el.textContent = 'コンテキストウィンドウとは：コンテキストウィンドウの広さ'),
    );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('要点の絵（Keys）：広い画面では横に3つ、狭い画面では絵の横に文を置く', async ({ page }) => {
  const items = page.locator('.keys li');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/claude-app/plans-compare/');
  await expect(items).toHaveCount(3);
  await expect(items.locator('.picture[aria-hidden="true"]')).toHaveCount(3);
  // 別々に測ると、読み込みで画面がずれたときに食い違うので、同時に測る
  const [a, , c] = await items.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().y));
  expect(a).toBe(c);

  await page.setViewportSize({ width: 390, height: 800 });
  const picture = await items.first().locator('.picture').boundingBox();
  const title = await items.first().locator('strong').boundingBox();
  expect(title?.x ?? 0).toBeGreaterThan((picture?.x ?? 0) + (picture?.width ?? 0));
});

test('割合の図（Share）：合計を足して出し、項目の数は言葉でも読める', async ({ page }) => {
  await page.goto('/claude-app/plans-compare/');
  const share = page.locator('.share');
  await expect(share.locator('.sum')).toHaveText(/合計\s*10,000\s*トークン/);
  await expect(share.locator('svg')).toContainText('90%');
  await expect(share.getByRole('listitem').last()).toContainText('1,000');
});

test('理解の確かめ（Quiz）：押すと理由が開き、全部答えると正解の数を出す', async ({ page }) => {
  await page.goto('/claude-app/plans-compare/');
  const quiz = page.locator('[data-quiz]');
  const [first, second] = [quiz.getByRole('listitem').first(), quiz.getByRole('listitem').last()];
  const reason = first.getByText('数え方が違います');
  await expect(reason).toBeHidden();
  await first.getByRole('button', { name: 'いいえ' }).click();
  await expect(first).toContainText('正解');
  await expect(reason).toBeVisible();
  await expect(quiz.getByRole('status')).toBeHidden();
  await second.getByRole('button', { name: 'いいえ' }).click();
  await expect(second).toContainText('ちがいます');
  await expect(quiz.getByRole('status')).toContainText('2問中 1問');
});

test('読み進める記事（Story）：1列に並べ、本文の場面は勝手に動き、ボタンで止まる', async ({
  page,
}) => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/codex/setup/');
    for (const text of ['手元に入れる。', 'を1枚だけ渡す。', '自分の仕事で頼む。']) {
      await expect(page.locator('.story').getByText(text)).toBeVisible();
    }
    const scene = page.locator('.story [data-scenes]');
    const [text, figure] = [
      await page.locator('.story > p').first().boundingBox(),
      await scene.boundingBox(),
    ];
    expect(figure?.x).toBe(text?.x);
    await scene.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const shape = () => scene.locator('[data-errand]').first().getAttribute('transform');
    const before = await shape();
    await expect.poll(shape).not.toBe(before);
    await scene.getByRole('button', { name: '動きを止める' }).click();
    await page.waitForTimeout(100);
    const stopped = await shape();
    await page.waitForTimeout(400);
    expect(await shape()).toBe(stopped);
  }
});

test('読み進める記事（Story）：行・段落・見出しの間を空けすぎない（送る量を減らす）', async ({
  page,
}) => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/codex/setup/');
    const [leading, below, above] = await page.locator('.story').evaluate((story) => {
      const css = (selector: string) => getComputedStyle(story.querySelector(selector) ?? story);
      const p = css(':scope > p');
      return [
        parseFloat(p.lineHeight) / parseFloat(p.fontSize),
        parseFloat(p.marginBlockEnd),
        parseFloat(css(':scope > * + h2').marginBlockStart),
      ];
    });
    expect(leading).toBeGreaterThanOrEqual(1.6);
    expect(leading).toBeLessThanOrEqual(1.75);
    expect(below).toBe(0);
    expect(above).toBeGreaterThan(0);
    expect(above).toBeLessThanOrEqual(44);
  }
});

test('気になったときに開く（Trouble）：押すと答えが開く', async ({ page }) => {
  await page.goto('/codex/setup/');
  const answer = page.getByText('使えます。', { exact: true });
  await expect(answer).toBeHidden();
  await page.getByText('無料で使えますか').click();
  await expect(answer).toBeVisible();
  // 2つ目の段落が、1つ目にくっつかない
  const next = page.getByText('使える量には、上限があります。');
  const gap = await next.evaluate((p) => parseFloat(getComputedStyle(p).marginBlockStart));
  expect(gap).toBeGreaterThan(0);
});
