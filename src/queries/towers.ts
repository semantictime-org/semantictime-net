// ページの冒頭の夜の街並み（components/page/Skyline）に建てる、記事の建物。学びの路線と同じ順に並べる。
import type { Tower } from '../components/page/Skyline.astro';
import type { ArticleSummary } from './catalog';
import { guideRoad } from './road';

export const towersOf = (articles: Iterable<ArticleSummary>): readonly Tower[] =>
  guideRoad(articles).flatMap((s) => s.items.map((i) => ({ href: i.a.href, level: s.level })));
