// 製品と連載の一覧（/products/・/series/・ホームの右の列）と、ホームの「目的から探す」に出す値を組み立てる。
import { readFileSync } from 'node:fs';
import { getCollection } from 'astro:content';
import { z } from 'astro/zod';
import { parse } from 'yaml';
import { ROUTES, seriesHref } from '../lib/article-view';
import { iconSvg } from '../lib/icons';
import { CATEGORIES } from '../lib/taxonomy';
import type { loadCatalog } from './catalog';

type Catalog = Awaited<ReturnType<typeof loadCatalog>>;

/** 会社に属さない路線（AI の基本）をまとめる欄の名前。各社より先に置く */
const COMMON_GROUP = '共通';

export interface ProductEntry {
  readonly id: string;
  readonly name: string;
  /** 記事の本数（ニュースとハブそのものは数えない） */
  readonly count: number;
  /** 製品のハブ。記事がなければハブがないので undefined */
  readonly href: string | undefined;
}

export interface VendorGroup {
  /** 会社の ID。会社に属さない路線の欄は undefined */
  readonly id: string | undefined;
  readonly name: string;
  readonly products: readonly ProductEntry[];
}

const categoryRank = (categories: readonly (typeof CATEGORIES)[number][]): number =>
  CATEGORIES.indexOf(categories[0] ?? 'audio');

/** 会社ごとの全製品（vendors.yaml の order の順）。製品のない会社の欄は出さない */
export const productDirectory = (catalog: Catalog): readonly VendorGroup[] => {
  const countByProduct = Map.groupBy(
    catalog.catalogArticles.filter((a) => a.type !== 'news' && a.type !== 'landing'),
    (a) => a.products[0] ?? '',
  );
  return [
    { id: undefined, name: COMMON_GROUP, order: 0 },
    ...catalog.vendors.map((v) => ({ id: v.id, name: v.data.name, order: v.data.order })),
  ]
    .toSorted((a, b) => a.order - b.order)
    .map((v) => ({
      id: v.id,
      name: v.name,
      // 会社の中は分野の順（チャット → コーディング → API → 画像・動画）。どの会社もアプリ → ツール → API になる
      products: catalog.products
        .filter((p) => p.data.vendor?.id === v.id)
        .toSorted((a, b) => categoryRank(a.data.categories) - categoryRank(b.data.categories))
        .map((p) => ({
          id: p.id,
          name: p.data.name,
          count: countByProduct.get(p.id)?.length ?? 0,
          href: catalog.hubProductIds.has(p.id) ? `/${p.id}/` : undefined,
        })),
    }))
    .filter((g) => g.products.length > 0);
};

export interface SeriesEntry {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** 公開済みの回の数 */
  readonly count: number;
  /** 連載のページ。公開済みの回がなければページがないので undefined */
  readonly href: string | undefined;
}

/** 全連載（series.yaml の order の順） */
export const loadSeriesDirectory = async (catalog: Catalog): Promise<readonly SeriesEntry[]> =>
  (await getCollection('series'))
    .toSorted((a, b) => a.data.order - b.data.order)
    .map((s) => {
      const count = catalog.articles.filter((a) => a.data.series?.id.id === s.id).length;
      return {
        id: s.id,
        name: s.data.name,
        description: s.data.description,
        count,
        href: count > 0 ? seriesHref(s.id) : undefined,
      };
    });

const GOALS_FILE = 'src/data/goals.yaml';

export interface GoalEntry {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly icon: string;
  readonly count: number;
  readonly href: string;
}

/** ホームの「目的から探す」（goals.yaml の順）。行き先の記事が 0 本のカードは出さない。知らない行き先はビルドを止める */
export const loadGoals = async (catalog: Catalog): Promise<readonly GoalEntry[]> => {
  const goals = z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        description: z.string(),
        icon: z.string(),
        to: z.string(),
      }),
    )
    .parse(parse(readFileSync(GOALS_FILE, 'utf8')));
  const targets = new Map<string, { count: number; href: string | undefined }>([
    ...(await loadSeriesDirectory(catalog)).map((s) => [`series:${s.id}`, s] as const),
    ...productDirectory(catalog)
      .flatMap((g) => g.products)
      .map((p) => [`product:${p.id}`, p] as const),
    [
      'news',
      {
        count: catalog.catalogArticles.filter((a) => a.type === 'news').length,
        href: ROUTES.news,
      },
    ],
  ]);
  return goals.flatMap((g) => {
    const target = targets.get(g.to);
    if (!target) throw new Error(`${GOALS_FILE}: 行き先「${g.to}」はない（${g.id}）`);
    iconSvg(g.icon); // 知らないアイコンはここで止める
    return target.count > 0 && target.href
      ? [{ ...g, count: target.count, href: target.href }]
      : [];
  });
};
