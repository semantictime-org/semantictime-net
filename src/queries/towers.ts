// ページの冒頭の夜の街並み（components/page/Skyline）に建てる、記事の建物。学びの路線と同じ順に並べる。
import type { Tower } from '../components/page/Skyline.astro';
import { levelRoad } from '../lib/home';
import type { ArticleSummary } from './catalog';

export const towersOf = (articles: Iterable<ArticleSummary>): readonly Tower[] =>
  levelRoad(
    [...articles]
      .filter((a) => a.entry.data.type !== 'news' && a.entry.data.type !== 'landing')
      .map((a) => ({
        id: a.id,
        level: a.entry.data.level,
        station: a.station,
        publishedAt: a.entry.data.publishedAt,
        summary: a,
      })),
  ).flatMap((s) => s.items.map((i) => ({ href: i.summary.href, level: s.level })));
