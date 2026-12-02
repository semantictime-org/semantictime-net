// ホームの新しい順の流れを組み立てる（AI Watch 型）。純粋関数。
import { addDays, toJstDate } from './dates.ts';
import type { ContentType, Verification } from './taxonomy.ts';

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
    (a, b) => b.publishedAt.getTime() - a.publishedAt.getTime() || a.id.localeCompare(b.id),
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

export interface HeroCandidate {
  readonly id: string;
  readonly verifiedAt: Date;
  readonly verification: Verification;
  readonly type: ContentType;
}

/** 帯に重ねる検証票の記事：実機で検証した記事（ニュースを除く）のうち、検証日がいちばん新しいもの */
export const pickHeroTicket = <T extends HeroCandidate>(items: readonly T[]): T | undefined =>
  items
    .filter((i) => i.verification === 'hands-on' && i.type !== 'news')
    .toSorted((a, b) => b.verifiedAt.getTime() - a.verifiedAt.getTime() || a.id.localeCompare(b.id))
    .at(0);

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
