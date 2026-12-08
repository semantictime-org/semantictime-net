import { describe, expect, test } from 'vitest';
import { summarizeChanges } from '../../src/lib/change-overview';
import type { ChangeCategory } from '../../src/lib/taxonomy';

const c = (product: string, breaking: boolean, category: ChangeCategory = 'feature') => ({
  product,
  productName: product.toUpperCase(),
  breaking,
  category,
});

describe('summarizeChanges（ニュースの全体像）', () => {
  test('全体の件数・破壊的な変更の件数・製品の数を数える', () => {
    const s = summarizeChanges([c('a', true), c('a', false), c('b', false)]);
    expect(s).toMatchObject({ total: 3, breaking: 1, productCount: 2 });
  });

  test('製品は件数の多い順。同じなら破壊的な変更の多い順、その次は名前の順', () => {
    const s = summarizeChanges([
      c('b', false),
      c('c', true),
      c('a', false),
      c('a', false),
      c('d', false),
    ]);
    expect(s.products.map((p) => [p.name, p.total, p.breaking])).toEqual([
      ['A', 2, 0],
      ['C', 1, 1],
      ['B', 1, 0],
      ['D', 1, 0],
    ]);
  });

  test('種類は決まった順（新機能→変更→非推奨→削除→修正）で、0 件の種類は出さない', () => {
    const s = summarizeChanges([
      c('a', false, 'fix'),
      c('a', true, 'removal'),
      c('b', false, 'fix'),
    ]);
    expect(s.categories).toEqual([
      { label: '削除', count: 1 },
      { label: '修正', count: 2 },
    ]);
  });

  test('変更が 0 件なら、すべて 0 で空', () => {
    expect(summarizeChanges([])).toEqual({
      total: 0,
      breaking: 0,
      productCount: 0,
      products: [],
      categories: [],
    });
  });
});
