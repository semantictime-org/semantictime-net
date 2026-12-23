// /llms.txt：公開記事の .md 版を、会社の順・製品ごとに並べる（T054）。下書きは含まない。
import type { APIRoute } from 'astro';
import { SITE } from '../../site.config';
import { buildLlmsTxt } from '../lib/llms';
import { loadCatalog } from '../queries/catalog';
import { guideRoad } from '../queries/road';

const mdUrl = (id: string): string => `${SITE.url}/${id}.md`;

export const GET: APIRoute = async () => {
  const catalog = await loadCatalog();
  const summaries = [...catalog.summaryById.values()];
  // 記事は、サイト全体の読む順（学ぶ順のページと同じ）
  const road = guideRoad(summaries).flatMap((s) => s.items.map((i) => i.id));
  const vendorOrder = new Map(catalog.vendors.map((v) => [v.id, v.data.order]));
  const products = catalog.products.toSorted(
    (a, b) =>
      (vendorOrder.get(a.data.vendor?.id ?? '') ?? 0) -
      (vendorOrder.get(b.data.vendor?.id ?? '') ?? 0),
  );
  const link = (a: (typeof summaries)[number]) => ({
    title: a.title,
    url: mdUrl(a.id),
    note: [a.station, `検証 ${a.verifiedDate}`].filter(Boolean).join('、'),
  });
  const txt = buildLlmsTxt({
    name: SITE.name,
    description: SITE.description,
    sections: [
      ...products.map((p) => ({
        name: p.data.name,
        links: summaries
          .filter((a) => a.entry.data.type !== 'news' && a.entry.data.products[0]?.id === p.id)
          .toSorted((a, b) => road.indexOf(a.id) - road.indexOf(b.id))
          .map(link),
      })),
      {
        name: '検証の状態',
        links: [
          {
            title: 'status.json',
            url: `${SITE.url}/status.json`,
            note: '公開記事ごとの検証日・版・状態と、今朝の公式の変更履歴の取得結果（JSON）',
          },
          {
            title: '検証と編集の方針',
            url: `${SITE.url}/about/method/`,
            note: '状態の意味と、公式の変更を記事に結びつける方法',
          },
        ],
      },
      {
        name: 'ニュース',
        links: summaries
          .filter((a) => a.entry.data.type === 'news')
          .toSorted(
            (a, b) => b.entry.data.publishedAt.getTime() - a.entry.data.publishedAt.getTime(),
          )
          .map(link),
      },
    ],
  });
  return new Response(txt, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
