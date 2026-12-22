// ニュースのカード（今週はこの3つ・製品ごとの変更）に出す値と、選んだ製品の覚え方。純粋関数。
import type { ChangeCategory } from './taxonomy.ts';

/** 変更の種類を、カードの短い言葉にする */
const KIND_LABEL: Readonly<Record<ChangeCategory, string>> = {
  feature: '新しく',
  change: '変わった',
  deprecation: '終わる',
  removal: '終わった',
  fix: '直った',
};

export interface ChangeKind {
  readonly label: string;
  /** src/lib/icons.ts の名前 */
  readonly icon: string;
}

/** 破壊的な変更と、提供が終わる・終わった変更は注意の三角、新機能はきらめき */
export const changeKind = (category: ChangeCategory, breaking: boolean): ChangeKind => ({
  label: KIND_LABEL[category],
  icon:
    breaking || category === 'removal' || category === 'deprecation'
      ? 'triangle-alert'
      : category === 'feature'
        ? 'sparkles'
        : 'refresh-cw',
});

/** 選んだ製品を覚える localStorage のキー。サイトで1つにし、次の週のページでも同じ製品を選んだまま開く */
export const PICKS_KEY = 'semantictime:news-products';

/** 製品 ID の形（products.yaml の id）。ほかの値は捨てる */
const PRODUCT_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** 製品ごとに、はじめから見せる件数 */
const HEAD = 2;

/** はじめから見せる変更の数。要対応を先に 2 件まで見せる（たたむのが 1 件だけなら、そのまま全部見せる） */
export const headOf = (urgent: number, info: number): { urgent: number; info: number } => {
  if (urgent + info <= HEAD + 1) return { urgent, info };
  const first = Math.min(urgent, HEAD);
  return { urgent: first, info: Math.min(info, HEAD - first) };
};

/** action の「〜なら、…します」から、だれの話か（〜なら）を取り出す。その形でなければ undefined */
export const conditionOf = (action: string): string | undefined =>
  /^.+?なら(?=[、（ ])/.exec(action)?.[0];

/** 保存した値（空白区切りの製品 ID）を配列に戻す。壊れた値は捨てる */
export const parsePicks = (raw: string | null): readonly string[] =>
  (raw ?? '').split(' ').filter((id) => PRODUCT_ID.test(id));

export const serializePicks = (picks: readonly string[]): string => picks.join(' ');

/** 製品を選ぶ・外す */
export const togglePick = (picks: readonly string[], id: string): readonly string[] =>
  picks.includes(id) ? picks.filter((p) => p !== id) : [...picks, id];

export interface TextPart {
  readonly text: string;
  readonly code: boolean;
}

/** action の `…` をコードとして出すため、文とコードの切れに分ける（HTML は組み立てない） */
export const splitCode = (text: string): readonly TextPart[] =>
  text
    .split('`')
    .map((part, i) => ({ text: part, code: i % 2 === 1 }))
    .filter((p) => p.text !== '');
