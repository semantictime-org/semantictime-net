import { describe, expect, test } from 'vitest';
import { READING_ORDER } from '../../src/lib/reading-order';
import { buildHub } from '../../src/queries/hub';

// 記事番号は、読む順とわざと逆に付ける
const ids = READING_ORDER.filter((id) => id.startsWith('claude-app/'));
const articles = ids.map((id, i) => ({ id, stationNo: ids.length - i }));

const catalog = {
  productById: new Map([
    ['claude-app', { id: 'claude-app', data: { name: 'Claude アプリ', code: 'CA', route: [] } }],
  ]),
  vendors: [],
  features: [],
  catalogArticles: articles.map((a) => ({ ...a, type: 'guide', products: ['claude-app'] })),
  summaryById: new Map(
    articles.map((a) => [
      a.id,
      {
        id: a.id,
        station: undefined,
        verifiedDate: '2026-12-23',
        record: { state: 'verified' },
        entry: {
          data: { type: 'guide', level: 'beginner', publishedAt: new Date('2026-12-23') },
        },
      },
    ]),
  ),
} as never;

describe('buildHub', () => {
  test('route のない製品の記事は、記事番号ではなく読む順に並ぶ', () => {
    const { sections } = buildHub('claude-app', catalog);
    expect(sections.flatMap((s) => s.articles.map((a) => a.id))).toEqual(ids);
  });
});
