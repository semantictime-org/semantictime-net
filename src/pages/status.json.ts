// /status.json：公開記事ごとの検証の状態と、今朝の公式の変更履歴の取得結果（機械で読む形）。下書きは含まない。
import type { APIRoute } from 'astro';
import { SITE } from '../../site.config';
import { verifiedWithLines } from '../lib/article-meta';
import { buildStatusFeed } from '../lib/status-feed';
import { loadCatalog } from '../queries/catalog';
import { loadUpstream, upstreamFor } from '../queries/upstream';

export const GET: APIRoute = async () => {
  const [catalog, upstream] = await Promise.all([loadCatalog(), loadUpstream()]);
  const latest = new Map<string, string>();
  for (const item of upstream.items) {
    const prev = latest.get(item.source);
    if (prev === undefined || item.date > prev) latest.set(item.source, item.date);
  }
  const summaries = [...catalog.summaryById.values()];
  const feed = buildStatusFeed({
    siteUrl: SITE.url,
    generatedAt: new Date(),
    checkedAt: upstream.checkedAt,
    sources: upstream.sources.map((s) => ({ ...s, latest: latest.get(s.url) })),
    articles: await Promise.all(
      summaries.map(async (a) => ({
        id: a.id,
        station: a.station,
        title: a.title,
        product: a.entry.data.products[0]?.id,
        type: a.entry.data.type,
        verification: a.entry.data.verification,
        verifiedAt: a.entry.data.verifiedAt,
        verifiedWith: verifiedWithLines(a.entry.data.verifiedWith),
        record: a.record,
        upstream: await upstreamFor(a.entry),
      })),
    ),
  });
  return new Response(`${JSON.stringify(feed, null, 2)}\n`, {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
