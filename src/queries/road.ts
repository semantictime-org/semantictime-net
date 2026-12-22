// 学びの路線：学ぶ記事（ニュースと製品のハブを除く）を、レベルごとに読む順で並べる。
// ホーム・学ぶ順・レベルの一覧・記事の前後の駅・街並みは、すべてこの順を使う。
import { levelRoad } from '../lib/home';
import type { ArticleSummary } from './catalog';

export const guideRoad = (articles: Iterable<ArticleSummary>) =>
  levelRoad(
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
