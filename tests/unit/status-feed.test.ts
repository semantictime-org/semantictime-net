import { describe, expect, test } from 'vitest';
import { buildStatusFeed, type StatusArticleInput } from '../../src/lib/status-feed';

const SITE = 'https://semantictime.net';

const article = (over: Partial<StatusArticleInput> = {}): StatusArticleInput => ({
  id: 'claude-code/hooks-format',
  station: 'CC07',
  title: 'Hooks で保存のたびに整形する',
  product: 'claude-code',
  type: 'how-to',
  verification: 'hands-on',
  verifiedAt: new Date('2026-11-01T00:00:00+09:00'),
  verifiedWith: ['Claude Code 2.1.325', 'macOS 26.1'],
  record: {
    label: '手元で確かめた日',
    date: '2026.11.01',
    state: 'review',
    stateLabel: '変更を確認中',
    nextReview: '2026.12.31',
  },
  upstream: { state: 'pending', pending: 2, action: 0, checkedAt: '2026.12.02 06:00' },
  ...over,
});

describe('buildStatusFeed', () => {
  const checkedAt = new Date('2026-12-01T21:00:00Z');
  const feed = buildStatusFeed({
    siteUrl: SITE,
    generatedAt: new Date('2026-12-01T21:01:00Z'),
    checkedAt,
    sources: [
      { url: 'https://a/rss.xml', ok: true, latest: '2026-12-02' },
      { url: 'https://b/notes.md', ok: false, latest: undefined },
    ],
    articles: [
      article({ id: 'news/2026-w46', station: undefined, product: undefined, type: 'news' }),
      article(),
    ],
  });

  test('版と時刻、変更履歴の取得結果', () => {
    expect(feed).toMatchObject({
      version: 1,
      site: SITE,
      generatedAt: '2026-12-01T21:01:00.000Z',
      upstream: {
        checkedAt: '2026-12-01T21:00:00.000Z',
        sources: [
          { url: 'https://a/rss.xml', ok: true, latest: '2026-12-02' },
          { url: 'https://b/notes.md', ok: false, latest: null },
        ],
      },
    });
  });

  test('記事は ID の順。URL は絶対、日付は YYYY-MM-DD、ない値は null', () => {
    expect(feed.articles.map((a) => a.id)).toEqual(['claude-code/hooks-format', 'news/2026-w46']);
    expect(feed.articles[0]).toEqual({
      id: 'claude-code/hooks-format',
      station: 'CC07',
      title: 'Hooks で保存のたびに整形する',
      url: 'https://semantictime.net/claude-code/hooks-format/',
      markdown: 'https://semantictime.net/claude-code/hooks-format.md',
      product: 'claude-code',
      type: 'how-to',
      verification: 'hands-on',
      verifiedAt: '2026-11-01',
      verifiedWith: ['Claude Code 2.1.325', 'macOS 26.1'],
      state: 'review',
      stateLabel: '変更を確認中',
      nextReview: '2026-12-31',
      upstream: { state: 'pending', pending: 2, action: 0 },
    });
    expect(feed.articles[1]).toMatchObject({ station: null, product: null });
  });

  test('変更履歴を取得していないビルドでは checkedAt と記事の upstream が null', () => {
    const local = buildStatusFeed({
      siteUrl: SITE,
      generatedAt: checkedAt,
      checkedAt: undefined,
      sources: [],
      articles: [
        article({ upstream: undefined, record: { ...article().record, nextReview: undefined } }),
      ],
    });
    expect(local.upstream.checkedAt).toBeNull();
    expect(local.articles[0]).toMatchObject({ upstream: null, nextReview: null });
  });
});
