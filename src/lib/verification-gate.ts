// 検証ゲートの判定。副作用を持たない純粋関数だけを置く。
// PR 本文の取得・更新は scripts/check-verification-gate.ts と scripts/reset-verification.ts で行う。
import { NEWS_DIR } from './schemas.ts';
import { VERIFICATION, type Verification } from './taxonomy.ts';

export interface ChangedArticle {
  readonly id: string;
  /** head の版で下書きか（削除された記事は false として扱う） */
  readonly headDraft: boolean;
  /** どの印が要るかを決める（実機で検証した記事か、出典で確かめた記事か） */
  readonly verification: Verification;
}

export interface GateInput {
  readonly changedArticles: readonly ChangedArticle[];
  readonly body: string;
  /** PR 本文を最後に編集したユーザーのログイン名。一度も編集されていなければ null */
  readonly editorLogin: string | null;
  readonly codeOwner: string;
}

export interface GateResult {
  /** この PR に検証ゲートが必要か */
  readonly required: boolean;
  readonly passed: boolean;
  readonly reason: string;
}

const SECTION = /<!-- verification:start -->([\s\S]*?)<!-- verification:end -->/;
/** 記事の検証の種類ごとに、PR 本文で印を付ける行 */
const MARK_LABEL: Readonly<Record<Verification, string>> = {
  'hands-on': '実機で検証した',
  sources: '一次情報の出典を確かめた',
};
const isChecked = (section: string, label: string): boolean =>
  new RegExp(`^\\s*- \\[[xX]\\] ${label}\\s*$`, 'm').test(section);
const CHECKED_GLOBAL = new RegExp(
  `^(\\s*- \\[)[xX](\\] (?:${Object.values(MARK_LABEL).join('|')})\\s*)$`,
  'gm',
);

const verificationSection = (body: string): string | undefined => SECTION.exec(body)?.[1];

/** ニュースは人の印を求めない（運用の判断）。ニュースは news/ にしか置けないことを schemas.ts が保証する */
const needsMark = (a: ChangedArticle): boolean => !a.headDraft && !a.id.startsWith(`${NEWS_DIR}/`);

export const evaluateGate = (input: GateInput): GateResult => {
  const { changedArticles, body, editorLogin, codeOwner } = input;

  const gated = changedArticles.filter(needsMark);
  if (gated.length === 0) {
    return {
      required: false,
      passed: true,
      reason: '印の要る公開記事の変更がないため対象外（下書きとニュースは対象外）',
    };
  }

  const section = verificationSection(body);
  if (section === undefined) {
    return {
      required: true,
      passed: false,
      reason: 'PR 本文に検証の節（verification:start〜end）がない',
    };
  }
  const needed = VERIFICATION.filter((kind) =>
    gated.some((a) => a.verification === kind),
  );
  const missing = needed.map((kind) => MARK_LABEL[kind]).filter((l) => !isChecked(section, l));
  if (missing.length > 0) {
    return {
      required: true,
      passed: false,
      reason: `${missing.map((l) => `「${l}」`).join('と')}に印が付いていない`,
    };
  }
  if (editorLogin !== codeOwner) {
    return {
      required: true,
      passed: false,
      reason: `印を付けたのがコードオーナー（${codeOwner}）ではない（最終編集者: ${editorLogin ?? 'なし'}）`,
    };
  }
  return {
    required: true,
    passed: true,
    reason: `コードオーナーが確認済み（${needed.map((k) => MARK_LABEL[k]).join('・')}）`,
  };
};

/** 検証の節の中の印だけを外す（push があったときに使う）。ほかのチェックボックスは変えない。 */
export const uncheckVerification = (body: string): string =>
  body.replace(SECTION, (section) => section.replace(CHECKED_GLOBAL, '$1 $2'));

/** CODEOWNERS から、全体（`*`）に割り当てられたユーザーのログイン名を読む */
export const parseCodeOwners = (codeowners: string): readonly string[] =>
  codeowners
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('* '))
    .flatMap((line) => line.split(/\s+/).slice(1))
    .filter((owner) => owner.startsWith('@'))
    .map((owner) => owner.slice(1));
