// ホームの新しい順の流れを組み立てる（AI Watch 型）。純粋関数。
import { addDays, toJstDate } from './dates.ts';
import { READING_ORDER } from './reading-order.ts';
import { LEVELS, type Level } from './taxonomy.ts';

export const EMPTY_VENDOR = '記事は準備中です。';

export interface Dated {
  readonly id: string;
  readonly publishedAt: Date;
}

export interface FrontPage<T extends Dated> {
  /** 冒頭に大きく出す記事（新しい順の先頭から） */
  readonly top: readonly T[];
  /** 残りを公開日（JST）ごとに、新しい日から */
  readonly days: readonly { readonly date: string; readonly items: readonly T[] }[];
}

/** ホームの新しい順の流れ（AI Watch 型）。トップに出した記事は流れに重ねて出さない */
export const buildFrontPage = <T extends Dated>(
  items: readonly T[],
  topCount: number,
): FrontPage<T> => {
  const sorted = items.toSorted(
    (a, b) => b.publishedAt.getTime() - a.publishedAt.getTime() || b.id.localeCompare(a.id),
  );
  const byDate = Map.groupBy(sorted.slice(topCount), (i) => toJstDate(i.publishedAt));
  return {
    top: sorted.slice(0, topCount),
    days: [...byDate].map(([date, list]) => ({ date, items: list })),
  };
};

export interface MonthGroup<T extends Dated> {
  readonly year: string;
  readonly month: string;
  readonly items: readonly T[];
}

/** 月ごとの一覧（バックナンバー）。JST の年月で分け、新しい月から。月の中も新しい順 */
export const groupByMonth = <T extends Dated>(items: readonly T[]): readonly MonthGroup<T>[] => {
  const { top } = buildFrontPage(items, items.length);
  const byMonth = Map.groupBy(top, (i) => toJstDate(i.publishedAt).slice(0, 7));
  return [...byMonth].map(([ym, list]) => {
    const [year = '', month = ''] = ym.split('-');
    return { year, month, items: list };
  });
};

export interface VerificationStats {
  readonly count: number;
  /** 状態が「検証済み」以外（まもなく見直し・期限切れ）の本数 */
  readonly needsReview: number;
  /** いちばん新しい検証日（YYYY-MM-DD） */
  readonly latest: string | undefined;
}

/** ホームの帯と製品のハブに出す数字の段 */
export const verificationStats = (
  items: readonly { readonly state: string; readonly verifiedDate: string }[],
): VerificationStats => ({
  count: items.length,
  needsReview: items.filter((i) => i.state !== 'ok').length,
  latest: items
    .map((i) => i.verifiedDate)
    .toSorted()
    .at(-1),
});

export interface VendorActivity {
  readonly id: string;
  readonly name: string;
  /** 直近の日数のうちに出た項目の数 */
  readonly count: number;
  /** いちばん新しい項目の日付（JST の YYYY-MM-DD） */
  readonly latest: string | undefined;
  /** 会社の変更履歴をすべて取得できたか */
  readonly ok: boolean;
}

/** 会社ごとの直近の公式の変更（CHANGELOG の帯）。変更履歴を持たない会社は出さない */
export const vendorActivity = (
  vendors: readonly {
    readonly id: string;
    readonly name: string;
    readonly changelogs: readonly string[];
  }[],
  sources: readonly { readonly url: string; readonly ok: boolean }[],
  items: readonly { readonly source: string; readonly date: string }[],
  today: string,
  days: number,
): readonly VendorActivity[] => {
  const since = addDays(new Date(`${today}T00:00:00+09:00`), -days);
  return vendors
    .filter((v) => v.changelogs.length > 0)
    .map((v) => {
      const own = items.filter((i) => v.changelogs.includes(i.source));
      return {
        id: v.id,
        name: v.name,
        count: own.filter((i) => i.date > since).length,
        latest: own
          .map((i) => i.date)
          .toSorted()
          .at(-1),
        ok: v.changelogs.every((url) => sources.find((s) => s.url === url)?.ok === true),
      };
    });
};

export interface ChangeFlow {
  /** 直近に出た公式の変更の項目数 */
  readonly recent: number;
  /** 公開中の記事に関係しそうな変更（記事をまたいで重複を除く） */
  readonly related: number;
  readonly judged: number;
  readonly pending: number;
  /** 要再検証の記事の本数 */
  readonly reverify: number;
}

/** CHANGELOG の帯の3段（公式の変更 → 影響の判定 → 再検証） */
export const changeFlow = (input: {
  readonly recent: number;
  readonly relatedIds: readonly string[];
  readonly judged: ReadonlySet<string>;
  readonly reverify: number;
}): ChangeFlow => {
  const ids = new Set(input.relatedIds);
  const judged = [...ids].filter((id) => input.judged.has(id)).length;
  return {
    recent: input.recent,
    related: ids.size,
    judged,
    pending: ids.size - judged,
    reverify: input.reverify,
  };
};

/** 1 週間の変更を製品ごとに数える（WeekTown の建物）。products の順に、変更のある製品だけ */
export const weekLots = (
  changes: readonly {
    readonly product: { readonly id: string };
    readonly action?: string | undefined;
  }[],
  products: readonly { readonly id: string; readonly name: string }[],
) =>
  products.flatMap(({ id, name }) => {
    const own = changes.filter((c) => c.product.id === id);
    return own.length === 0
      ? []
      : [{ id, name, count: own.length, actions: own.filter((c) => c.action).length }];
  });

export interface LevelStep<T extends Dated> {
  readonly level: Level;
  /** 読む順（reading-order.ts の順。ない記事はその後に公開日の古い順、同じ日は駅名の順） */
  readonly items: readonly T[];
}

/** ホームの「レベルの順に学ぶ」。初級→中級→上級の順に、各レベルの記事を読む順に並べる。記事のないレベルも残す（準備中と出す） */
export const levelRoad = <
  T extends Dated & { readonly level: Level; readonly station?: string | undefined },
>(
  items: readonly T[],
  order: readonly string[] = READING_ORDER,
): readonly LevelStep<T>[] => {
  const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
  return LEVELS.map((level) => ({
    level,
    items: items
      .filter((i) => i.level === level)
      .toSorted(
        (a, b) =>
          rank(a.id) - rank(b.id) ||
          a.publishedAt.getTime() - b.publishedAt.getTime() ||
          (a.station ?? a.id).localeCompare(b.station ?? b.id),
      ),
  }));
};

export interface RouteWindow<T> {
  /** 路線の中での位置（0 から） */
  readonly index: number;
  readonly total: number;
  /** 前後の駅。offset は今の駅からの距離（前は負、次は正） */
  readonly stops: readonly { readonly item: T; readonly offset: number }[];
}

/** 記事の冒頭の路線：読む順の中から、今の駅を中心に最大 radius×2+1 駅を切り出す（端では片側に寄せる） */
export const routeWindow = <T extends { readonly id: string }>(
  order: readonly T[],
  id: string,
  radius: number,
): RouteWindow<T> | undefined => {
  const index = order.findIndex((o) => o.id === id);
  if (index < 0) return undefined;
  const size = radius * 2 + 1;
  const from = Math.max(0, Math.min(index - radius, order.length - size));
  return {
    index,
    total: order.length,
    stops: order.slice(from, from + size).map((item, k) => ({ item, offset: from + k - index })),
  };
};
