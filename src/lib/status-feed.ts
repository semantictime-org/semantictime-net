// /status.json（記事ごとの検証の状態を機械で読む形）を作る。純粋関数。
// 項目の意味は「検証と編集の方針」（/about/method/）と同じ。形を変えるときは version を上げる。
import type { RecordState, UpstreamInput, VerificationRecord } from './article-meta.ts';
import { toJstDate } from './dates.ts';
import type { ContentType, Verification } from './taxonomy.ts';
import type { UpstreamState } from './upstream.ts';

export interface StatusArticleInput {
  readonly id: string;
  readonly station: string | undefined;
  readonly title: string;
  readonly product: string | undefined;
  readonly type: ContentType;
  readonly verification: Verification;
  readonly verifiedAt: Date;
  readonly verifiedWith: readonly string[];
  readonly record: VerificationRecord;
  readonly upstream: UpstreamInput | undefined;
}

export interface StatusArticle {
  readonly id: string;
  readonly station: string | null;
  readonly title: string;
  readonly url: string;
  readonly markdown: string;
  readonly product: string | null;
  readonly type: ContentType;
  readonly verification: Verification;
  readonly verifiedAt: string;
  readonly verifiedWith: readonly string[];
  readonly state: RecordState;
  readonly stateLabel: string;
  readonly nextReview: string | null;
  readonly upstream: {
    readonly state: UpstreamState;
    readonly pending: number;
    readonly action: number;
  } | null;
}

export interface StatusFeed {
  readonly version: 1;
  readonly site: string;
  readonly generatedAt: string;
  readonly upstream: {
    readonly checkedAt: string | null;
    readonly sources: readonly {
      readonly url: string;
      readonly ok: boolean;
      readonly latest: string | null;
    }[];
  };
  readonly articles: readonly StatusArticle[];
}

export const buildStatusFeed = (input: {
  readonly siteUrl: string;
  readonly generatedAt: Date;
  readonly checkedAt: Date | undefined;
  readonly sources: readonly {
    readonly url: string;
    readonly ok: boolean;
    readonly latest: string | undefined;
  }[];
  readonly articles: readonly StatusArticleInput[];
}): StatusFeed => ({
  version: 1,
  site: input.siteUrl,
  generatedAt: input.generatedAt.toISOString(),
  upstream: {
    checkedAt: input.checkedAt?.toISOString() ?? null,
    sources: input.sources.map((s) => ({ url: s.url, ok: s.ok, latest: s.latest ?? null })),
  },
  articles: input.articles
    .toSorted((a, b) => a.id.localeCompare(b.id))
    .map((a) => ({
      id: a.id,
      station: a.station ?? null,
      title: a.title,
      url: `${input.siteUrl}/${a.id}/`,
      markdown: `${input.siteUrl}/${a.id}.md`,
      product: a.product ?? null,
      type: a.type,
      verification: a.verification,
      verifiedAt: toJstDate(a.verifiedAt),
      verifiedWith: a.verifiedWith,
      state: a.record.state,
      stateLabel: a.record.stateLabel,
      nextReview: a.record.nextReview?.replaceAll('.', '-') ?? null,
      upstream: a.upstream
        ? { state: a.upstream.state, pending: a.upstream.pending, action: a.upstream.action }
        : null,
    })),
});
