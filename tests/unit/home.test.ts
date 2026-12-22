import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { isChangeVisible } from '../../src/lib/change-filter';
import {
  changeFlow,
  vendorActivity,
  buildFrontPage,
  groupByMonth,
  levelRoad,
  routeWindow,
  verificationStats,
} from '../../src/lib/home';
import { READING_ORDER } from '../../src/lib/reading-order';
import { LEVELS } from '../../src/lib/taxonomy';

describe('isChangeVisible（T078 の絞り込み）', () => {
  const row = { product: 'claude-code', breaking: false } as const;

  test('何も選ばなければ全件', () => {
    expect(isChangeVisible(row, { products: [], breakingOnly: false })).toBe(true);
  });
  test('選んだ製品だけ', () => {
    expect(isChangeVisible(row, { products: ['codex'], breakingOnly: false })).toBe(false);
    expect(isChangeVisible(row, { products: ['codex', 'claude-code'], breakingOnly: false })).toBe(
      true,
    );
  });
  test('破壊的な変更だけ', () => {
    expect(isChangeVisible(row, { products: [], breakingOnly: true })).toBe(false);
    expect(isChangeVisible({ ...row, breaking: true }, { products: [], breakingOnly: true })).toBe(
      true,
    );
  });
});

describe('buildFrontPage（ホームの新しい順の流れ）', () => {
  const item = (id: string, publishedAt: string) => ({ id, publishedAt: new Date(publishedAt) });
  const items = [
    item('a', '2026-11-13'),
    item('b', '2026-11-15'),
    item('c', '2026-11-14'),
    item('d', '2026-11-15'),
    item('e', '2026-11-12'),
  ];

  test('新しい順の先頭をトップに、残りを日付ごとに分ける（JST）', () => {
    const page = buildFrontPage(items, 2);
    expect(page.top.map((i) => i.id)).toEqual(['d', 'b']);
    expect(page.days.map((d) => [d.date, d.items.map((i) => i.id)])).toEqual([
      ['2026-11-14', ['c']],
      ['2026-11-13', ['a']],
      ['2026-11-12', ['e']],
    ]);
  });

  test('同じ日時なら ID の逆順（週番号の新しいニュースが先）', () => {
    expect(
      buildFrontPage([item('z', '2026-11-15'), item('y', '2026-11-15')], 2).top.map((i) => i.id),
    ).toEqual(['z', 'y']);
  });

  test('記事が 0 本なら、トップも流れも空', () => {
    expect(buildFrontPage([], 3)).toEqual({ top: [], days: [] });
  });

  test('JST の日付で分ける（UTC では前日でも、JST で翌日なら翌日）', () => {
    const page = buildFrontPage([item('late', '2026-11-14T16:30:00Z')], 0);
    expect(page.days[0]?.date).toBe('2026-11-15');
  });
});

describe('groupByMonth（月ごとの一覧）', () => {
  const item = (id: string, publishedAt: string) => ({ id, publishedAt: new Date(publishedAt) });

  test('JST の年月ごとに、新しい月から。月の中も新しい順', () => {
    const months = groupByMonth([
      item('a', '2026-10-31'),
      item('b', '2026-11-02'),
      item('c', '2026-11-14'),
      item('d', '2026-10-31T15:30:00Z'),
    ]);
    expect(months.map((m) => [m.year, m.month, m.items.map((i) => i.id)])).toEqual([
      ['2026', '11', ['c', 'b', 'd']],
      ['2026', '10', ['a']],
    ]);
  });

  test('記事が 0 本なら空', () => {
    expect(groupByMonth([])).toEqual([]);
  });
});

describe('verificationStats（数字の段）', () => {
  test('本数・見直しが必要な本数・最新の検証日', () => {
    expect(
      verificationStats([
        { state: 'ok', verifiedDate: '2026-11-10' },
        { state: 'review', verifiedDate: '2026-09-20' },
        { state: 'stale', verifiedDate: '2026-08-01' },
        { state: 'ok', verifiedDate: '2026-11-15' },
      ]),
    ).toEqual({ count: 4, needsReview: 2, latest: '2026-11-15' });
  });

  test('0 本なら最新の検証日はない', () => {
    expect(verificationStats([])).toEqual({ count: 0, needsReview: 0, latest: undefined });
  });
});

describe('vendorActivity（会社ごとの直近の公式の変更）', () => {
  const vendors = [
    { id: 'anthropic', name: 'Anthropic', changelogs: ['a1', 'a2'] },
    { id: 'openai', name: 'OpenAI', changelogs: ['o1'] },
    { id: 'midjourney', name: 'Midjourney', changelogs: [] },
  ];
  const items = [
    { source: 'a1', date: '2026-12-02' },
    { source: 'a2', date: '2026-11-26' },
    { source: 'a2', date: '2026-11-25' },
    { source: 'o1', date: '2026-11-10' },
  ];

  test('直近 7 日の項目数と最新の日付。変更履歴のない会社は出さない', () => {
    expect(
      vendorActivity(
        vendors,
        [
          { url: 'a1', ok: true },
          { url: 'a2', ok: true },
          { url: 'o1', ok: true },
        ],
        items,
        '2026-12-02',
        7,
      ),
    ).toEqual([
      { id: 'anthropic', name: 'Anthropic', count: 2, latest: '2026-12-02', ok: true },
      { id: 'openai', name: 'OpenAI', count: 0, latest: '2026-11-10', ok: true },
    ]);
  });

  test('1 本でも取得できなければ ok: false', () => {
    expect(
      vendorActivity(
        vendors,
        [
          { url: 'a1', ok: true },
          { url: 'a2', ok: false },
        ],
        [],
        '2026-12-02',
        7,
      )[0],
    ).toMatchObject({ ok: false, count: 0, latest: undefined });
  });
});

describe('changeFlow（公式の変更 → 判定 → 再検証）', () => {
  test('関係しそうな変更は記事をまたいで重複を除き、判定済みと未判定に分ける', () => {
    expect(
      changeFlow({
        recent: 42,
        relatedIds: ['a', 'b', 'a', 'c'],
        judged: new Set(['a']),
        reverify: 1,
      }),
    ).toEqual({ recent: 42, related: 3, judged: 1, pending: 2, reverify: 1 });
  });
});

describe('levelRoad（ホームのレベルの道筋）', () => {
  const at = (d: string) => new Date(`${d}T00:00:00Z`);
  test('初級・中級・上級の順に分け、各レベルは公開日の古い順。記事のないレベルも空で残す', () => {
    const road = levelRoad([
      { id: 'b2', level: 'beginner', publishedAt: at('2026-12-02') },
      { id: 'i1', level: 'intermediate', publishedAt: at('2026-12-01') },
      { id: 'b1', level: 'beginner', publishedAt: at('2026-11-01') },
    ] as const);
    expect(road.map((s) => s.level)).toEqual(['beginner', 'intermediate', 'advanced']);
    expect(road[0]?.items.map((i) => i.id)).toEqual(['b1', 'b2']);
    expect(road[2]?.items).toEqual([]);
  });

  test('同じ公開日なら駅名の順（AI01 → AI02 → CC01）', () => {
    const road = levelRoad([
      { id: 'z', level: 'beginner', station: 'CC01', publishedAt: at('2026-12-07') },
      { id: 'y', level: 'beginner', station: 'AI02', publishedAt: at('2026-12-07') },
      { id: 'x', level: 'beginner', station: 'AI01', publishedAt: at('2026-12-07') },
    ] as const);
    expect(road[0]?.items.map((i) => i.station)).toEqual(['AI01', 'AI02', 'CC01']);
  });

  test('学ぶ順に書いた記事が先。書いていない記事は、その後に公開日の古い順', () => {
    const road = levelRoad(
      [
        { id: 'old', level: 'beginner', publishedAt: at('2026-11-01') },
        { id: 'second', level: 'beginner', publishedAt: at('2026-12-01') },
        { id: 'first', level: 'beginner', publishedAt: at('2026-12-20') },
      ] as const,
      ['first', 'second'],
    );
    expect(road[0]?.items.map((i) => i.id)).toEqual(['first', 'second', 'old']);
  });

  test('学ぶ順は、同じ製品の記事を続けて並べる（製品を行き来しない）', () => {
    // 決まりは同じレベルの中だけ（次のレベルでは、また Claude アプリから始まる）
    const levelOf = (id: string) =>
      /^level: (\w+)$/m.exec(readFileSync(`src/content/articles/${id}.mdx`, 'utf8'))?.[1];
    for (const level of LEVELS) {
      const products = READING_ORDER.filter((id) => levelOf(id) === level).map(
        (id) => id.split('/')[0],
      );
      const runs = products.filter((p, i) => p !== products[i - 1]);
      expect(runs, level).toEqual([...new Set(products)]);
    }
  });

  test('学ぶ順に書いた記事は、すべて実在する', () => {
    const missing = READING_ORDER.filter((id) => !existsSync(`src/content/articles/${id}.mdx`));
    expect(missing).toEqual([]);
  });
});

describe('routeWindow（記事の冒頭の路線）', () => {
  const order = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => ({ id }));
  const ids = (w: ReturnType<typeof routeWindow<{ id: string }>>) =>
    w?.stops.map((s) => `${s.item.id}${s.offset}`);

  test('今の駅を中心に前後 radius 駅', () => {
    const w = routeWindow(order, 'd', 2);
    expect(w?.index).toBe(3);
    expect(w?.total).toBe(8);
    expect(ids(w)).toEqual(['b-2', 'c-1', 'd0', 'e1', 'f2']);
  });
  test('端では片側に寄せて、駅の数を保つ', () => {
    expect(ids(routeWindow(order, 'a', 2))).toEqual(['a0', 'b1', 'c2', 'd3', 'e4']);
    expect(ids(routeWindow(order, 'h', 2))).toEqual(['d-4', 'e-3', 'f-2', 'g-1', 'h0']);
  });
  test('駅が少なければ全部。路線にない記事は undefined', () => {
    expect(ids(routeWindow(order.slice(0, 2), 'b', 3))).toEqual(['a-1', 'b0']);
    expect(routeWindow(order, 'x', 2)).toBeUndefined();
  });
});
