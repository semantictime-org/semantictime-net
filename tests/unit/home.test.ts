import { describe, expect, test } from 'vitest';
import { isChangeVisible } from '../../src/lib/change-filter';
import {
  changeFlow,
  pickHeroTicket,
  vendorActivity,
  buildFrontPage,
  groupByMonth,
  verificationStats,
  type HeroCandidate,
} from '../../src/lib/home';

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

describe('pickHeroTicket（帯に重ねる検証票）', () => {
  const a = (id: string, verifiedAt: string, over: Partial<HeroCandidate> = {}): HeroCandidate => ({
    id,
    verifiedAt: new Date(verifiedAt),
    verification: 'hands-on',
    type: 'how-to',
    ...over,
  });

  test('実機で検証した記事のうち、検証日がいちばん新しいもの', () => {
    expect(
      pickHeroTicket([a('x', '2026-11-01'), a('y', '2026-11-20'), a('z', '2026-11-10')])?.id,
    ).toBe('y');
  });
  test('ニュースと出典だけの記事は選ばない', () => {
    expect(
      pickHeroTicket([
        a('news', '2026-12-01', { type: 'news', verification: 'sources' }),
        a('src', '2026-12-01', { verification: 'sources' }),
        a('old', '2026-10-01'),
      ])?.id,
    ).toBe('old');
  });
  test('同じ日なら ID の順。候補がなければ undefined', () => {
    expect(pickHeroTicket([a('b', '2026-11-01'), a('a', '2026-11-01')])?.id).toBe('a');
    expect(pickHeroTicket([])).toBeUndefined();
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
