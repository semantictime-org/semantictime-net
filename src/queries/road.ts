// 学びの路線：学ぶ記事（ニュースと製品のハブを除く）を、レベルごとに読む順で並べる。
// 駅の番号（01・02 …）は初級から通しの読む順。作った順の記事番号（AI04 など）とは別のもの。
// ホーム・学ぶ順・レベルの一覧・記事の前後の駅・街並みは、すべてこの順を使う。
import { levelRoad } from '../lib/home';
import type { ArticleSummary } from './catalog';

export const guideRoad = (articles: Iterable<ArticleSummary>) => {
  const road = levelRoad(
    [...articles]
      .filter((a) => a.entry.data.type !== 'news' && a.entry.data.type !== 'landing')
      .map((a) => ({
        id: a.id,
        level: a.entry.data.level,
        station: a.station,
        publishedAt: a.entry.data.publishedAt,
        a,
      })),
  );
  const order = road.flatMap((s) => s.items);
  return road.map((s) => ({
    level: s.level,
    items: s.items.map((i) => ({ ...i, no: String(order.indexOf(i) + 1).padStart(2, '0') })),
  }));
};
