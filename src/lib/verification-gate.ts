// 検証ゲートの判定。副作用を持たない純粋関数だけを置く。
// PR 本文の取得・更新は scripts/check-verification-gate.ts と scripts/reset-verification.ts で行う。
// 公開前の期間（site.config.ts の agentVerification）は、エージェントがコミットの末尾に書いた確認の結果
// （Agent-Verified / Needs-Human）でも通す。人の確認が要るときだけ、人の印を求める。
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
  /** エージェントの確認の結果。エージェントの確認を使わない期間は null */
  readonly agent: AgentReport | null;
}

export interface AgentReport {
  /** エージェントが確かめた種類 */
  readonly verified: readonly Verification[];
  /** 人に見てほしい理由。なければ null */
  readonly needsHuman: string | null;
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

const AGENT_VERIFIED = /^Agent-Verified: *(.+)$/m;
const NEEDS_HUMAN = /^Needs-Human: *(.+)$/m;
const isVerification = (value: string): value is Verification =>
  (VERIFICATION as readonly string[]).includes(value);

/** コミットのメッセージの末尾（trailer）から、エージェントの確認の結果を読む */
export const parseAgentReport = (message: string): AgentReport => ({
  verified: (AGENT_VERIFIED.exec(message)?.[1] ?? '')
    .split(',')
    .map((v) => v.trim())
    .filter(isVerification),
  needsHuman: NEEDS_HUMAN.exec(message)?.[1]?.trim() ?? null,
});

/** ニュースは人の印を求めない（運用の判断）。ニュースは news/ にしか置けないことを schemas.ts が保証する */
const needsMark = (a: ChangedArticle): boolean => !a.headDraft && !a.id.startsWith(`${NEWS_DIR}/`);

export const evaluateGate = (input: GateInput): GateResult => {
  const { changedArticles, agent } = input;

  const gated = changedArticles.filter(needsMark);
  if (gated.length === 0) {
    return {
      required: false,
      passed: true,
      reason: '印の要る公開記事の変更がないため対象外（下書きとニュースは対象外）',
    };
  }

  const needed = VERIFICATION.filter((kind) => gated.some((a) => a.verification === kind));
  if (agent && agent.needsHuman === null && needed.every((k) => agent.verified.includes(k))) {
    return {
      required: true,
      passed: true,
      reason: `エージェントが確認済み（${needed.map((k) => MARK_LABEL[k]).join('・')}）`,
    };
  }
  const result = evaluateHumanMark(input, needed);
  return agent?.needsHuman && !result.passed
    ? { ...result, reason: `人の確認が要る（${agent.needsHuman}）。${result.reason}` }
    : result;
};

/** 人（コードオーナー）が PR 本文に付けた印で判定する */
const evaluateHumanMark = (input: GateInput, needed: readonly Verification[]): GateResult => {
  const { body, editorLogin, codeOwner } = input;
  const section = verificationSection(body);
  if (section === undefined) {
    return {
      required: true,
      passed: false,
      reason: 'PR 本文に検証の節（verification:start〜end）がない',
    };
  }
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
