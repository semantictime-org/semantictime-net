import { z } from 'astro/zod';
import {
  AI_ASSISTED,
  ARTICLE_STATUS,
  CATEGORIES,
  CHANGE_CATEGORIES,
  CONTENT_TYPES,
  FEATURE_STATUS,
  LEVELS,
  ROLES,
  VERIFICATION,
  type ContentType,
} from './taxonomy.ts';
import { ICON_NAMES } from './icons.ts';

const DESCRIPTION_MIN = 50;
const DESCRIPTION_MAX = 160;
const TITLE_MAX = 80;
const STATION_MIN = 1;
const SERIES_NO_MIN = 1;
const STATION_MAX = 99;
/** ニュースの冒頭「今週はこの3つ」に選べる変更の数 */
const MAX_PICKS = 3;
const SEMVER = /^\d+\.\d+\.\d+$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PRODUCT_CODE = /^[A-Z]{2}$/;
/**
 * リンクとして描画する URL は http(s) だけを通す。z.url() は javascript: や data: も通すため、
 * AI の下書きに紛れ込んだ危険な URL を入口で止める（本文の検査は frontmatter を見ない）。
 */
const httpUrl = () => z.url({ protocol: /^https?$/, error: 'URL は http(s) にする' });
/** ニュースの置き場所（製品のディレクトリではなく、ここに置く） */
export const NEWS_DIR = 'news';

/**
 * 登録済みの ID だけを通す。Astro の reference() は参照先がなくてもビルドを失敗させない
 * （2026-11-15 に astro 7.4.12 で確認）ため、先にこれで検査してスキーマ違反として止める。
 */
export const existingId = (ids: readonly string[], label: string) =>
  z.string().superRefine((id, ctx) => {
    if (!ids.includes(id)) {
      ctx.addIssue({ code: 'custom', message: `未登録の${label}: ${id}` });
    }
  });

const verifiedWithSchema = z
  .object({
    claudeCode: z.string().regex(SEMVER, 'claudeCode は 2.1.325 の形式で書く').optional(),
    model: z.string().min(1).optional(),
    apiVersion: z.string().min(1).optional(),
    // Claude Code 以外の製品の版（例: Codex CLI 0.48.0、Gemini アプリ 2026-11）
    version: z.string().min(1).optional(),
  })
  .refine((v) => Object.values(v).some(Boolean), '検証環境（verifiedWith）を最低1つ書く');

/**
 * 記事のスキーマを作る。features・owner・products・series の参照先は、本番では Astro の reference()、
 * 単体テストでは文字列を渡す（参照先が存在するかはビルドで検証される）。
 */
export const buildArticleSchema = <
  F extends z.ZodType,
  O extends z.ZodType,
  P extends z.ZodType,
  S extends z.ZodType,
>(
  featureRef: F,
  ownerRef: O,
  productRef: P,
  seriesRef: S,
) =>
  z
    .object({
      title: z.string().min(1).max(TITLE_MAX),
      description: z.string().min(DESCRIPTION_MIN).max(DESCRIPTION_MAX),
      type: z.enum(CONTENT_TYPES),
      // 先頭がその記事の路線（置き場所のディレクトリ）。ニュースは 0 件でもよい
      products: z.array(productRef).default([]),
      // 路線の中での固定の番号。作成時に一度だけ付け、読む順を入れ替えても変えない
      stationNo: z.number().int().min(STATION_MIN).max(STATION_MAX).optional(),
      // 一覧のタイルに大きく出すアイコン（src/lib/icons.ts の名前）。書かなければ記号だけのタイル
      icon: z
        .string()
        .refine((name) => ICON_NAMES.includes(name), {
          message: `icon は次のどれか：${ICON_NAMES.join(', ')}`,
        })
        .optional(),
      // 連載の何回目か。回の番号は連載の中で重ならない（lint-content で検査）
      series: z.object({ id: seriesRef, no: z.number().int().min(SERIES_NO_MIN) }).optional(),
      verification: z.enum(VERIFICATION),
      roles: z.array(z.enum(ROLES)).min(1),
      level: z.enum(LEVELS),
      status: z.enum(ARTICLE_STATUS).default('current'),
      features: z.array(featureRef).default([]),
      draft: z.boolean().default(false),
      publishedAt: z.coerce.date(),
      verifiedAt: z.coerce.date(),
      verifiedWith: verifiedWithSchema.optional(),
      // 確かめ直した日と、そのとき何をしたか（公開のあと）。いちばん新しい日付は verifiedAt と同じにする
      history: z.array(z.object({ date: z.coerce.date(), note: z.string().min(1) })).default([]),
      sources: z.array(httpUrl()).min(1),
      owner: ownerRef,
      aiAssisted: z.enum(AI_ASSISTED),
      changes: z
        .array(
          z.object({
            date: z.coerce.date(),
            product: productRef,
            breaking: z.boolean(),
            category: z.enum(CHANGE_CATEGORIES),
            title: z.string().min(1),
            url: httpUrl(),
            // 読者がすること（「こうする」の一文）。破壊的な変更には必ず書く
            action: z.string().min(1).optional(),
            // 「今週はこの3つ」に並べる、変わる前と後（短く。書くなら両方）
            before: z.string().min(1).optional(),
            after: z.string().min(1).optional(),
            // 冒頭の「今週はこの3つ」に出す
            pick: z.boolean().default(false),
          }),
        )
        .optional(),
    })
    .superRefine((a, ctx) => {
      const issue = (path: string, message: string) =>
        ctx.addIssue({ code: 'custom', path: [path], message });
      if (a.type === 'news') {
        if (!a.changes) issue('changes', 'news には changes が必要');
        if ((a.changes ?? []).filter((c) => c.pick).length > MAX_PICKS) {
          issue('changes', `pick: true は ${MAX_PICKS} 件まで（今週はこの3つ）`);
        }
        if (a.changes?.some((c) => c.breaking && !c.action)) {
          issue('changes', '破壊的な変更（breaking: true）には action（こうする）を書く');
        }
        if (a.verification !== 'sources') {
          issue('verification', 'news は実機で検証できないので verification: sources にする');
        }
      } else {
        if (a.changes) issue('changes', 'changes は news のときだけ書ける');
        if (a.products.length === 0) issue('products', 'news 以外は products を1つ以上書く');
        if (a.stationNo === undefined)
          issue('stationNo', 'news 以外は stationNo（記事番号）を書く');
      }
      const latest = a.history
        .map((h) => h.date.getTime())
        .toSorted((x, y) => x - y)
        .at(-1);
      if (latest !== undefined && latest !== a.verifiedAt.getTime()) {
        issue('history', 'いちばん新しい history の日付を verifiedAt と同じにする');
      }
      if (a.verification === 'hands-on' && !a.verifiedWith) {
        issue('verifiedWith', '実機で検証した記事は verifiedWith（検証環境）を書く');
      }
    });

export const vendorSchema = z.object({
  id: z.string().regex(SLUG, '会社 ID は英小文字・数字・ハイフンだけ'),
  name: z.string().min(1),
  // ナビとホームで並べる順（固定。会社による特別扱いはしない）
  order: z.number().int().min(1),
  // 公式の変更履歴・リリースノート（上流の追跡に使う）
  changelogs: z.array(httpUrl()).default([]),
});

// 連載（AI 用語の基礎知識、はじめての Claude Code など）。複数の製品にまたがってよい
export const seriesSchema = z.object({
  id: z.string().regex(SLUG, '連載 ID は英小文字・数字・ハイフンだけ'),
  name: z.string().min(1),
  description: z.string().min(1),
  // 一覧で並べる順
  order: z.number().int().min(1),
});

/** 製品のスキーマを作る。vendor の参照先は、本番では reference()、単体テストでは文字列 */
export const buildProductSchema = <V extends z.ZodType>(vendorRef: V) =>
  z.object({
    id: z.string().regex(SLUG, '製品 ID は英小文字・数字・ハイフンだけ'),
    name: z.string().min(1),
    // 使う場面の一言。製品の選び方が分からない人に向けて、製品の一覧とホームに出す
    use: z.string().min(1).optional(),
    // 会社に属さない路線（AI の基本：用語や考え方）は書かない
    vendor: vendorRef.optional(),
    // 記事番号の記号（例: CC07 の CC）。全製品で重複しない
    code: z.string().regex(PRODUCT_CODE, '記号は英大文字 2 字'),
    categories: z.array(z.enum(CATEGORIES)).min(1),
    // 読む順。入れ替えはここだけで行い、記事の番号は変えない
    route: z
      .array(
        z.object({
          section: z.string().min(1),
          articles: z.array(z.string().regex(SLUG, 'route の slug は英小文字・数字・ハイフンだけ')),
        }),
      )
      .default([]),
    routeUpdated: z.coerce.date().optional(),
  });

export const productSchema = buildProductSchema(z.string());

export const featureSchema = z.object({
  id: z.string().regex(SLUG, '機能 ID は英小文字・数字・ハイフンだけ'),
  name: z.string().min(1),
  product: z.string().regex(SLUG),
  status: z.enum(FEATURE_STATUS),
  since: z.coerce.date().optional(),
  deprecatedAt: z.coerce.date().optional(),
  docs: httpUrl(),
  // 上流の変更との照合に使う語。一般的すぎる語（hooks など）は入れない
  aliases: z.array(z.string().min(1)).default([]),
});

export const authorSchema = z.object({
  name: z.string().min(1),
  bio: z.string().min(1),
  credentials: z.array(z.string().min(1)),
  url: httpUrl().optional(),
});

/**
 * 記事の ID（`<product>/<slug>`、ニュースは `news/<slug>`）が置き場所の規則に合っているかを調べ、
 * 違反の説明を返す。違反がなければ空配列。
 */
export const checkArticlePath = (
  id: string,
  products: readonly string[],
  type: ContentType,
): readonly string[] => {
  const parts = id.split('/');
  if (parts.length !== 2) {
    return [`${id}: 記事は src/content/articles/<product>/<slug>.mdx に置く`];
  }
  const [dir, slug] = parts as [string, string];
  const violations: string[] = [];
  if (type === 'news' && dir !== NEWS_DIR) {
    violations.push(`${id}: ニュースは ${NEWS_DIR}/ に置く`);
  }
  if (type !== 'news' && dir !== products[0]) {
    violations.push(
      `${id}: ディレクトリ（${dir}）と products の先頭（${products[0] ?? '-'}）が違う`,
    );
  }
  if (!SLUG.test(slug)) {
    violations.push(`${id}: slug は英小文字・数字・ハイフンだけ`);
  }
  return violations;
};
