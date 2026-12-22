// バックナンバー：公開した記事を週（月曜〜日曜、JST）ごとに分け、街が週ごとに育つ様子を出す。純粋関数。
import { addDays, toJstDate } from './dates.ts';

export interface WeekGroup<T> {
  /** 月曜と日曜（YYYY-MM-DD） */
  readonly from: string;
  readonly to: string;
  /** その週に公開した記事（新しい順） */
  readonly items: readonly T[];
  /** その週の前までに公開していた本数 */
  readonly before: number;
}

const at = (jst: string) => new Date(`${jst}T00:00:00+09:00`);
const weekday = (jst: string) => (new Date(`${jst}T00:00:00Z`).getUTCDay() + 6) % 7;
const mondayOf = (date: Date) => addDays(date, -weekday(toJstDate(date)));

export const groupByWeek = <T extends { readonly publishedAt: Date }>(
  items: readonly T[],
): readonly WeekGroup<T>[] => {
  const sorted = items.toSorted((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
  return [...Map.groupBy(sorted, (i) => mondayOf(i.publishedAt))].map(([from, own]) => ({
    from,
    to: addDays(at(from), 6),
    items: own,
    before: sorted.filter((i) => toJstDate(i.publishedAt) < from).length,
  }));
};
