import { expect, test } from '@playwright/test';

test.describe('T078: 変更表の絞り込み', () => {
  test('表は「表で見る」にたたみ、開くと製品と破壊的な変更で絞り込める', async ({ page }) => {
    await page.goto('/news/week-46/');
    const rows = page.locator('[data-change-table] tbody tr:visible');
    await expect(rows).toHaveCount(0);
    await page.getByText('表で見る（3 件）').click();
    await expect(rows).toHaveCount(3);
    const filter = page.locator('[data-change-filter]');
    await filter.getByLabel('Codex').check();
    await expect(rows).toHaveCount(1);
    await filter.getByLabel('Codex').uncheck();
    await filter.getByLabel('破壊的な変更だけ').check();
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('旧セッション API が削除された');
    await expect(page.locator('[data-change-count]')).toHaveText('3 件中 1 件を表示');
  });
});

test('ニュースの冒頭「今週はこの3つ」：pick の変更を 3 枚までのカードにし、こうするを添える', async ({
  page,
}) => {
  await page.goto('/news/week-46/');
  const cards = page.locator('[data-change-top] li');
  expect(await cards.count()).toBeLessThanOrEqual(3);
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('終わった');
  await expect(cards.first().locator('.action')).toContainText('新しいセッション API に移します');
  await expect(cards.first().locator('svg')).toBeVisible();
  await expect(cards.nth(1)).toContainText('新しく');
  await expect(cards.nth(1).locator('.action')).toContainText('対応は不要です');
  await expect(cards.nth(1)).toContainText('Codex');
});

test('使っているものを選ぶ：建物で絞り込み、選んだ製品は再読み込みしても残る', async ({ page }) => {
  await page.goto('/news/week-46/');
  const picker = page.locator('[data-change-picker]');
  const cards = picker.locator('li:visible');
  await expect(cards).toHaveCount(3);
  await expect(picker.getByRole('button', { name: /Claude API/ })).toContainText('要対応 1');
  // 窓 1 つが変更 1 件
  await expect(picker.locator('.tower i')).toHaveCount(3);
  await expect(picker.locator('.tower i.lit')).toHaveCount(2);
  // すること（action）のある変更は、押すと「こうする」と公式の発表が開く
  await expect(picker.locator('li.urgent')).toHaveCount(2);
  const urgent = picker.locator('li.urgent').first();
  await expect(urgent.getByText('こうする：')).toBeHidden();
  // だれの話かは、開く前に分かる。開くと「こうする」に同じ文が出るので隠す
  await expect(urgent.locator('.when')).toHaveText('ステータス行を自分で設定しているなら');
  await urgent.locator('summary').click();
  await expect(urgent.getByText('こうする：')).toBeVisible();
  await expect(urgent.locator('.when')).toBeHidden();
  await expect(urgent.getByRole('link', { name: '公式の発表を読む →' })).toBeVisible();
  await expect(picker.locator('li.urgent code')).toHaveText(['statusLine']);

  const codex = picker.getByRole('button', { name: /Codex/ });
  await expect(codex).toHaveAttribute('aria-pressed', 'false');
  await codex.click();
  await expect(codex).toHaveAttribute('aria-pressed', 'true');
  await expect(cards).toHaveCount(1);
  await expect(cards.first().getByRole('link')).toHaveAttribute(
    'href',
    'https://developers.openai.com/api/docs/changelog',
  );

  await page.reload();
  await expect(codex).toHaveAttribute('aria-pressed', 'true');
  await expect(cards).toHaveCount(1);
  const more = picker.getByRole('button', { name: 'ほかの製品の変更 2 件も見る' });
  await more.click();
  await expect(cards).toHaveCount(3);
  await expect(more).toBeHidden();

  // すること のある製品を選ぶと、「こうする」まで開いて見せる
  await picker.getByRole('button', { name: /Claude API/ }).click();
  await expect(picker.locator('[data-group="claude-api"]').getByText('こうする：')).toBeVisible();
  await picker.getByRole('button', { name: /Claude API/ }).click();

  // 選んだ建物を外すと、全製品に戻る
  await codex.click();
  await expect(codex).toHaveAttribute('aria-pressed', 'false');
  await expect(cards).toHaveCount(3);
});

test('使っているものを選ぶ：何度選び直しても、選んだ製品の変更だけが見える', async ({ page }) => {
  await page.goto('/news/week-46/');
  const picker = page.locator('[data-change-picker]');
  const status = picker.locator('[data-picker-status]');
  const ids = ['claude-api', 'claude-code', 'codex'];
  const on = new Set<string>();
  // 足す・外す・全部外すをまぜる（隠れた製品を後から選ぶと、見えないままになる不具合があった）
  for (const i of [0, 1, 2, 0, 1, 2, 2, 0, 2, 1, 0, 1]) {
    const id = ids[i] as string;
    await picker.locator(`button[data-product="${id}"]`).click();
    if (!on.delete(id)) on.add(id);
    const shown = on.size > 0 ? [...on] : ids;
    for (const g of ids)
      await expect(picker.locator(`[data-group="${g}"]`)).toBeVisible({
        visible: shown.includes(g),
      });
    await expect(status).toHaveText(
      `${on.size > 0 ? '選んだ' : 'すべての'}製品の変更 ${shown.length} 件を表示しています。`,
    );
  }
  // 「ほかの製品も見る」を押したあとは、全部の数だと分かるように書く
  await picker.locator('button[data-product="codex"]').click();
  await picker.locator('[data-picker-more]').click();
  await expect(status).toHaveText('すべての製品の変更 3 件を表示しています。');
});

for (const width of [320, 390]) {
  test(`ニュースは ${width}px の画面で横にはみ出さない`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/news/week-46/');
    await page.getByText('表で見る（3 件）').click();
    await page
      .locator('[data-change-picker]')
      .getByRole('button', { name: /Claude Code/ })
      .click();
    const [scroll, inner] = await page.evaluate(() => [
      document.scrollingElement?.scrollWidth ?? 0,
      window.innerWidth,
    ]);
    expect(scroll).toBeLessThanOrEqual(inner);
  });
}

test.describe('JS が無効のとき', () => {
  test.use({ javaScriptEnabled: false });

  test('製品の建物は出さず、全製品の変更が製品ごとに見える', async ({ page }) => {
    await page.goto('/news/week-46/');
    const picker = page.locator('[data-change-picker]');
    await expect(picker.locator('li:visible')).toHaveCount(3);
    await expect(picker.locator('h3')).toHaveCount(3);
    await expect(page.locator('[data-picker-chips]')).toBeHidden();
    await expect(picker.getByRole('button', { name: /ほかの製品/ })).toBeHidden();
  });

  test('T078: 表は開け、絞り込みの欄は出さず、全件が見える', async ({ page }) => {
    await page.goto('/news/week-46/');
    await page.getByText('表で見る（3 件）').click();
    await expect(page.locator('[data-change-table] tbody tr:visible')).toHaveCount(3);
    await expect(page.locator('[data-change-filter]')).toBeHidden();
  });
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

test('ホームの冒頭は、初級から上級まで AI の使い方を体系的に学べるサイトだと伝える', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('AI の使い方を、はじめてから使いこなしまで。');
  await expect(page).toHaveTitle('AI の使い方を、はじめてから使いこなしまで | semantictime.net');
  await expect(page.locator('.hero .lead')).toContainText('初級・中級・上級の順に体系的に');
});

test('製品のハブは読者向けの言葉で書き、作る側の決まりを出さない', async ({ page }) => {
  await page.goto('/claude-code/');
  await expect(page.locator('main')).not.toContainText('記事番号は固定');
  await expect(page.getByRole('heading', { name: '読む順に並べた記事' })).toBeVisible();
});

test('ニュースは「今週はこの3つ」→ 製品ごとの変更 → 本文（要点）→ たたんだ表 → ほかの週の順に置く', async ({
  page,
}) => {
  await page.goto('/news/week-46/');
  const y = async (selector: string) => (await page.locator(selector).boundingBox())?.y ?? 0;
  const topY = await y('[data-change-top]');
  const summaryY = (await page.getByRole('heading', { name: '要するに' }).boundingBox())?.y ?? 0;
  const pickerY = await y('[data-change-picker]');
  const tableY = await y('[data-change-details]');
  const weeksY = await y('[data-week-nav]');
  expect(topY).toBeLessThan(pickerY);
  expect(pickerY).toBeLessThan(summaryY);
  expect(summaryY).toBeLessThan(tableY);
  expect(tableY).toBeLessThan(weeksY);
  await expect(page.locator('[data-week-nav]').getByRole('link')).toHaveText(['ニュースの一覧 →']);
});

test('ニュースの記事の冒頭：その週の変更を建物で見せ、題は期間の途中で折らない', async ({
  page,
}) => {
  await page.goto('/news/week-46/');
  await expect(page.locator('header .stage .tower')).toHaveCount(3);
  await expect(page.locator('header .stage .tower .lit')).toHaveCount(2);
  await expect(page.locator('header .stage')).toContainText('2 件');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('header .stage .tower').first()).toBeHidden();
  const lines = await page
    .locator('h1 .part')
    .evaluateAll((parts) => parts.map((p) => p.getClientRects().length));
  for (const n of lines) expect(n).toBe(1);
});

test('ニュースの一覧：号の番号・今週の3つの見出し・製品ごとの建物で、開く前に中身が分かる', async ({
  page,
}) => {
  await page.goto('/news/');
  const issue = page.getByRole('link', { name: /第46週の公式の変更/ });
  await expect(issue.locator('.no')).toHaveText('46');
  await expect(issue.locator('.pick')).toHaveText([
    '旧セッション API が削除された',
    'Codex CLI に新しいコマンドが加わった',
  ]);
  await expect(issue).toContainText('変更 3 件');
  await expect(issue).toContainText('要対応 2 件');
  await expect(issue.locator('.tower')).toHaveCount(3);
  await expect(issue.locator('.tower i')).toHaveCount(3);

  await page.setViewportSize({ width: 390, height: 844 });
  const [no, chart] = await Promise.all([
    issue.locator('.no').boundingBox(),
    issue.locator('.town').boundingBox(),
  ]);
  const overlaps =
    (chart?.y ?? 0) < (no?.y ?? 0) + (no?.height ?? 0) &&
    (chart?.x ?? 0) < (no?.x ?? 0) + (no?.width ?? 0);
  expect(overlaps).toBe(false);
});

test('製品のハブの行：駅の番号・記事の絵・できるようになることを出す', async ({ page }) => {
  await page.goto('/claude-code/');
  const rows = page.locator('main a.row');
  await expect(rows.locator('.picture svg')).toHaveCount(await rows.count());
  await expect(rows.first().locator('.station')).toHaveText(/^\d{2}$/);
});

test('ホームの「レベルの順に学ぶ」：初級・中級・上級の3段で、ニュースは入れず、レベルのページへつなぐ', async ({
  page,
}) => {
  await page.goto('/');
  const road = page.locator('[data-road] > li');
  await expect(road).toHaveCount(3);
  await expect(road.nth(0)).toContainText('初級');
  await expect(road.nth(2)).toContainText('上級');
  await expect(page.locator('[data-road]')).not.toContainText('第46週');
  await road
    .nth(2)
    .getByRole('link', { name: /上級の記事/ })
    .click();
  await expect(page).toHaveURL(/\/level\/advanced\/$/);
  await expect(page.locator('[data-level-list] li')).toHaveCount(1);
});

test('ホームは入口を絞る：主ボタンは初級の 1 本目へ、右の列・目的のカード・変更の帯は置かない', async ({
  page,
}) => {
  await page.goto('/');
  const first = await page
    .locator('[data-road] > li')
    .first()
    .locator('ul a')
    .first()
    .getAttribute('href');
  await expect(page.getByRole('link', { name: '初級の1本目から読む →' })).toHaveAttribute(
    'href',
    first ?? '',
  );
  await expect(page.locator('main aside')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '目的から探す' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: '変わった、そのあと。' })).toHaveCount(0);
});

test('ホームの「製品から探す」：記事のある製品だけをハブへつなぐ', async ({ page }) => {
  await page.goto('/');
  const products = page.locator('[data-products]');
  await expect(products.getByRole('link', { name: /Claude Code/ })).toHaveAttribute(
    'href',
    '/claude-code/',
  );
  await expect(products.getByRole('link', { name: /Claude Code/ })).toContainText(
    '開発の作業を任せる',
  );
  await expect(products.getByRole('link', { name: /Gemini/ })).toHaveCount(0);
  await expect(products.locator('[data-diorama]')).toHaveCount(await products.locator('a').count());
  for (const card of await products.locator('a').all()) {
    await expect(card).toContainText(/記事 [1-9]\d* 本/);
  }
});

test('ホームのレベルの段：記事の絵のカードを 3 枚まで出し、新しい順はバックナンバーへつなぐ', async ({
  page,
}) => {
  await page.goto('/');
  const cards = page.locator('[data-road] a.card');
  await expect(cards.first()).toBeVisible();
  await expect(cards.locator('.picture svg')).toHaveCount(await cards.count());
  for (const step of await page.locator('[data-road] > li').all()) {
    expect(await step.locator('ul > li').count()).toBeLessThanOrEqual(3);
  }
  await expect(page.getByRole('link', { name: '新しい順に見る →' })).toHaveAttribute(
    'href',
    '/archive/',
  );
});

test('ホームのニュース：「レベルの順に学ぶ」のすぐ下に、今週の3つの見出しと製品ごとの建物を出す', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('main h2')).toHaveText([
    'レベルの順に学ぶ',
    '今週の公式の変更',
    '製品から探す',
  ]);
  const news = page.locator('[data-news]');
  await expect(news.getByRole('link', { name: /第46週の公式の変更/ })).toBeVisible();
  await expect(news.locator('.pick').first()).toHaveText('旧セッション API が削除された');
  await expect(news).toContainText('変更 3 件');
  await expect(news).toContainText('要対応 2 件');
  await expect(news.locator('.tower')).toHaveCount(3);
  await expect(news.getByRole('link', { name: 'ニュースの一覧 →' })).toHaveAttribute(
    'href',
    '/news/',
  );
});

test('ニュースの一覧の下に、公式の変更の帯を出す', async ({ page }) => {
  await page.goto('/news/');
  const band = page.getByRole('region', { name: '変わった、そのあと。' });
  await expect(band).toContainText('直近 7 日に');
  await expect(band.getByRole('row').nth(1)).toContainText('Anthropic');
});

test('学びの路線図：記事を駅にして読む順につなぎ、最初の駅は主ボタンと同じ記事、記事のないレベルは準備中', async ({
  page,
}) => {
  await page.goto('/');
  const map = page.locator('[data-route-map]');
  const stations = map.locator('a.station');
  // 駅の数は、レベルの段に並ぶ記事の数と同じ（ニュースは入れない）
  const total = await page
    .locator('[data-road] .road-all')
    .evaluateAll((links) =>
      links.reduce((n, a) => n + Number(/(\d+) 本/.exec(a.textContent ?? '')?.[1] ?? 0), 0),
    );
  await expect(stations).toHaveCount(total);
  await expect(map).not.toContainText('第46週');
  const cta = await page.getByRole('link', { name: '初級の1本目から読む →' }).getAttribute('href');
  await expect(stations.first()).toHaveAttribute('href', cta ?? '');
  // 駅の番号は読む順の通し（記事番号ではない）
  const numbers = Array.from({ length: total }, (_, i) => String(i + 1).padStart(2, '0'));
  await expect(map.locator('.wide a.station text:not(.start)')).toHaveText(numbers);
  await expect(map.locator('.tall .stop a .code')).toHaveText(numbers);
  await expect(map.locator('.terminal')).toHaveCount(
    await page.locator('[data-road] > li.soon').count(),
  );
});

for (const width of [390, 320]) {
  test(`幅 ${width} でも、ホームは横にはみ出さない`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    const [scroll, inner] = await page.evaluate(() => [
      document.scrollingElement?.scrollWidth ?? 0,
      window.innerWidth,
    ]);
    expect(scroll).toBeLessThanOrEqual(inner);
  });
}

test('記事の冒頭に学びの路線、最後に次の駅：レベルの一覧と同じ読む順でつなぐ', async ({ page }) => {
  await page.goto('/level/beginner/');
  const hrefs = await page
    .locator('[data-level-list] a.row')
    .evaluateAll((links) => links.map((a) => a.getAttribute('href') ?? ''));
  expect(hrefs.length).toBeGreaterThanOrEqual(2);
  // 読む順の一覧は、左に路線の線と駅の丸
  await expect(page.locator('[data-level-list] a.row .rail')).toHaveCount(hrefs.length);
  // どの行にも、記事の絵（なければアイコン）がある
  await expect(page.locator('[data-level-list] a.row .picture svg')).toHaveCount(hrefs.length);

  await page.goto(hrefs[0] ?? '/');
  const strip = page.getByRole('navigation', { name: '学びの路線' });
  await expect(strip).toContainText('1 / ');
  await expect(strip.locator('[aria-current="step"]')).toHaveCount(1);
  await expect(page.locator('[data-next-stop]')).toHaveAttribute('href', hrefs[1] ?? '');
});

test('ニュースの記事には学びの路線を出さない', async ({ page }) => {
  await page.goto('/news/week-46/');
  await expect(page.locator('[data-route-strip]')).toHaveCount(0);
  await expect(page.locator('[data-next-stop]')).toHaveCount(0);
});

test('記事の最後の案内は、次の駅と同じ記事を連載の回や同じ製品の記事に重ねない', async ({
  page,
}) => {
  for (const level of ['beginner', 'intermediate']) {
    await page.goto(`/level/${level}/`);
    const hrefs = await page
      .locator('[data-level-list] a.row')
      .evaluateAll((links) => links.map((a) => a.getAttribute('href') ?? ''));
    for (const href of hrefs) {
      await page.goto(href);
      const nav = page.getByRole('navigation', { name: '次に読む' });
      const next = await nav.locator('[data-next-stop]').getAttribute('href');
      await expect(nav.locator(`a[href="${next}"]`)).toHaveCount(1);
    }
  }
});

test('読んだ駅：記事を開くと、路線図・一覧・記事の冒頭の路線で塗られ、路線図に読んだ数が出る', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('[data-visited-progress]')).toBeHidden();
  const first = await page.locator('[data-route-map] .wide a.station').first().getAttribute('href');
  await page.goto(first ?? '/');
  await page.goto('/');
  await expect(page.locator(`[data-route-map] .wide a.station.visited`)).toHaveCount(1);
  await expect(page.locator('[data-visited-progress]')).toContainText('読んだ駅 1 /');
  await page.goto('/level/beginner/');
  await expect(page.locator('[data-level-list] a.row.visited')).toHaveCount(1);
  // サーバーには送らない（localStorage の値だけ）
  const stored = await page.evaluate(() => localStorage.getItem('semantictime:visited'));
  expect(stored).toBe(first);
});

test('予定の駅：路線図に点線の駅で出し、リンクにしない。凡例を添える', async ({ page }) => {
  await page.goto('/');
  const map = page.locator('[data-route-map]');
  const planned = map.locator('.wide .planned');
  expect(await planned.count()).toBeGreaterThan(0);
  await expect(map.locator('.wide .planned a')).toHaveCount(0);
  await expect(map.locator('.legend')).toContainText('予定の記事');
});

test('予定の駅の順は、街・縦の路線・学ぶ順のページで同じ', async ({ page }) => {
  const titles = (selector: string) =>
    page
      .locator(selector)
      .evaluateAll((els) => els.map((e) => (e.textContent ?? '').replace('予定', '').trim()));
  await page.goto('/');
  const town = await titles('.hero .stop.planned .tip');
  const tall = await titles('[data-route-map] .tall .planned-row');
  await page.goto('/level/');
  const list = await titles('.planned li');
  expect(list.length).toBeGreaterThan(1);
  expect(list[0]).toContain('サブエージェント');
  expect(town).toEqual(list);
  expect(tall).toEqual(list);
});

test('路線の終点の記事は、次の予定の駅を案内する', async ({ page }) => {
  await page.goto('/');
  const last = await page.locator('[data-route-map] .wide a.station').last().getAttribute('href');
  await page.goto(last ?? '/');
  await expect(page.locator('[data-next-stop]')).toContainText('次は予定の駅');
});

test('狭い画面のホームは縦の路線：駅の題まで読め、レベルのカードは出さない', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const map = page.locator('[data-route-map]');
  await expect(map.locator('.wide')).toBeHidden();
  const wideStations = await map.locator('.wide a.station').count();
  await expect(map.locator('.tall .stop a')).toHaveCount(wideStations);
  await expect(map.locator('.tall .stop a').first()).toBeVisible();
  await expect(page.locator('[data-road]')).toBeHidden();
});

test('狭い画面の記事も、冒頭に小さな路線を出す', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/level/beginner/');
  const href = await page.locator('[data-level-list] a.row').first().getAttribute('href');
  await page.goto(href ?? '/');
  await expect(page.locator('[data-route-strip]')).toBeVisible();
  await expect(page.locator('[data-route-strip] [aria-current="step"] .dot')).toBeVisible();
  await expect(page.locator('[data-route-strip]')).toContainText('駅目');
  const [scroll, inner] = await page.evaluate(() => [
    document.scrollingElement?.scrollWidth ?? 0,
    window.innerWidth,
  ]);
  expect(scroll).toBeLessThanOrEqual(inner);
});
