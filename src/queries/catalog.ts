// 会社・製品・機能と公開記事をまとめて読む（ハブ・ホーム・ニュースの一覧で使う）。
import { getCollection, type CollectionEntry } from 'astro:content';
import { verificationRecordOf, type VerificationRecord } from '../lib/article-meta';
import { articleHref, LEVEL_LABEL } from '../lib/article-view';
import { stationLabel } from '../lib/catalog';
import { toJstDate } from '../lib/dates';
import { publishedArticles } from './articles';
import { upstreamFor } from './upstream';

export interface ArticleSummary {
  readonly id: string;
  readonly href: string;
  readonly title: string;
  readonly station: string | undefined;
  readonly productName: string | undefined;
  readonly levelLabel: string;
  readonly verifiedDate: string;
  readonly record: VerificationRecord;
  readonly entry: CollectionEntry<'articles'>;
}

export const loadCatalog = async () => {
  const [articles, products, vendors, features] = await Promise.all([
    publishedArticles(),
    getCollection('products'),
    getCollection('vendors'),
    getCollection('features'),
  ]);
  const productById = new Map(products.map((p) => [p.id, p]));
  const now = new Date();

  const summarize = async (entry: CollectionEntry<'articles'>): Promise<ArticleSummary> => {
    const product = productById.get(entry.data.products[0]?.id ?? '');
    return {
      id: entry.id,
      href: articleHref(entry.id),
      title: entry.data.title,
      station:
        product && entry.data.stationNo !== undefined
          ? stationLabel(product.data.code, entry.data.stationNo)
          : undefined,
      productName: product?.data.name,
      levelLabel: LEVEL_LABEL[entry.data.level],
      verifiedDate: toJstDate(entry.data.verifiedAt),
      record: verificationRecordOf(
        {
          verification: entry.data.verification,
          verifiedAt: entry.data.verifiedAt,
          type: entry.data.type,
          categories: product?.data.categories ?? [],
        },
        now,
        await upstreamFor(entry),
      ),
      entry,
    };
  };

  /** 判定（resolveRoute など）に渡す形 */
  const catalogArticles = articles.map((a) => ({
    id: a.id,
    type: a.data.type,
    products: a.data.products.map((p) => p.id),
    ...(a.data.stationNo !== undefined ? { stationNo: a.data.stationNo } : {}),
  }));

  // ハブ（/<product>/）を作る製品。記事が 1 本もない製品のハブは作らない（中身のないページを出さない）
  const hubProductIds = new Set(catalogArticles.flatMap((a) => a.products.slice(0, 1)));

  return {
    articles,
    hubProductIds,
    catalogArticles,
    products,
    vendors,
    features,
    productById,
    summaryById: new Map(
      await Promise.all(articles.map(async (a) => [a.id, await summarize(a)] as const)),
    ),
  };
};
