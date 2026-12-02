// 公式の変更履歴（上流）をビルドのときに取得し、記事ごとの状態を出す。
// 取得は本番・プレビューのビルドだけ（毎朝 06:00 の再ビルドが「今朝の確認」になる）。
// 取得に失敗した変更履歴は ok: false として残し、ビルドは止めない。
import { readFileSync } from 'node:fs';
import { getCollection, type CollectionEntry } from 'astro:content';
import { z } from 'astro/zod';
import { parse } from 'yaml';
import type { UpstreamInput } from '../lib/article-meta';
import { parseDeployEnv } from '../lib/seo';
import {
  relatedItems,
  upstreamStateOf,
  type UpstreamItem,
  type UpstreamVerdict,
} from '../lib/upstream';
import { fetchChangelog } from '../lib/upstream-fetch';
import { toJstDate } from '../lib/dates';

const JUDGMENTS_FILE = 'src/data/upstream-judgments.yaml';
const FIXTURE_FILE = 'tests/fixtures/upstream.json';

export interface UpstreamSource {
  readonly url: string;
  readonly ok: boolean;
}

export interface UpstreamSnapshot {
  /** 取得した時刻。取得していないビルド（手元・CI）では undefined */
  readonly checkedAt: Date | undefined;
  readonly sources: readonly UpstreamSource[];
  readonly items: readonly UpstreamItem[];
}

const itemSchema = z.object({
  id: z.string(),
  source: z.string(),
  date: z.string(),
  title: z.string(),
  url: z.string(),
  text: z.string(),
});

const fixtureSchema = z.object({
  checkedAt: z.coerce.date(),
  sources: z.array(z.object({ url: z.string(), ok: z.boolean() })),
  items: z.array(itemSchema),
});

const judgmentsSchema = z.array(
  z.object({
    id: z.string().regex(/^[0-9a-f]{10}$/),
    verdict: z.enum(['no-action', 'action']),
    note: z.string().optional(),
  }),
);

const fetchAll = async (): Promise<UpstreamSnapshot> => {
  const vendors = await getCollection('vendors');
  const checkedAt = new Date();
  const results = await Promise.all(vendors.flatMap((v) => v.data.changelogs).map(fetchChangelog));
  return {
    checkedAt,
    sources: results.map((r) => ({ url: r.url, ok: r.ok })),
    items: results.flatMap((r) => r.items),
  };
};

const shouldFetch = (): boolean => {
  const env = parseDeployEnv(import.meta.env.PUBLIC_DEPLOY_ENV);
  return env === 'production' || env === 'preview';
};

const load = async (): Promise<UpstreamSnapshot> => {
  if (process.env['CONTENT_FIXTURES'] === '1') {
    return fixtureSchema.parse(JSON.parse(readFileSync(FIXTURE_FILE, 'utf8')));
  }
  if (shouldFetch()) return fetchAll();
  return { checkedAt: undefined, sources: [], items: [] };
};

// 1回のビルドで1回だけ取得する
let snapshot: Promise<UpstreamSnapshot> | undefined;
export const loadUpstream = (): Promise<UpstreamSnapshot> => (snapshot ??= load());

export const loadJudgments = (): ReadonlyMap<string, UpstreamVerdict> =>
  new Map(
    judgmentsSchema
      .parse(parse(readFileSync(JUDGMENTS_FILE, 'utf8')))
      .map((j) => [j.id, j.verdict] as const),
  );

const JST_TIME = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Tokyo',
  hour: '2-digit',
  minute: '2-digit',
});

/** 取得した時刻を '2026.12.02 06:00' にする */
export const checkedLabel = (date: Date): string =>
  `${toJstDate(date).replaceAll('-', '.')} ${JST_TIME.format(date)}`;

/**
 * 記事に関係しそうな公式の変更。変更履歴を取得していない・照合する機能がない記事は undefined。
 * 照合の対象は、記事の機能（features）の別名と、その機能の製品の会社の変更履歴。
 */
export const relatedFor = async (
  entry: CollectionEntry<'articles'>,
): Promise<readonly UpstreamItem[] | undefined> => {
  const [up, features, products, vendors] = await Promise.all([
    loadUpstream(),
    getCollection('features'),
    getCollection('products'),
    getCollection('vendors'),
  ]);
  if (!up.checkedAt) return undefined;
  const ids = new Set(entry.data.features.map((f) => f.id));
  const used = features.filter((f) => ids.has(f.id));
  if (used.length === 0) return undefined;
  const vendorOf = new Map(products.map((p) => [p.id, p.data.vendor?.id]));
  const vendorIds = new Set(used.map((f) => vendorOf.get(f.data.product)));
  const sources = vendors.filter((v) => vendorIds.has(v.id)).flatMap((v) => v.data.changelogs);
  return relatedItems(up.items, {
    aliases: used.flatMap((f) => f.data.aliases),
    sources,
    since: toJstDate(entry.data.verifiedAt),
  });
};

/** 記事に関係しそうな公式の変更の判定（検証票と札に出す） */
export const upstreamFor = async (
  entry: CollectionEntry<'articles'>,
): Promise<UpstreamInput | undefined> => {
  const [up, related] = await Promise.all([loadUpstream(), relatedFor(entry)]);
  if (!up.checkedAt || !related) return undefined;
  return { ...upstreamStateOf(related, loadJudgments()), checkedAt: checkedLabel(up.checkedAt) };
};
