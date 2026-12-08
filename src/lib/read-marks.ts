// ニュースの「対応が必要な人」の表で、確かめ終えた行に付ける印。ブラウザの小さなスクリプトから使う（純粋関数）。
// 印は行の1つ目のセルの文字で覚える（行の順番が変わっても、同じ行に印が残る）。

const SEPARATOR = '\n';

export const rowKey = (text: string): string => text.replace(/\s+/g, ' ').trim();

export const parseMarks = (raw: string | null): readonly string[] =>
  raw ? raw.split(SEPARATOR).filter((key) => key !== '') : [];

export const serializeMarks = (marks: readonly string[]): string => marks.join(SEPARATOR);

export const withMark = (marks: readonly string[], key: string, on: boolean): readonly string[] =>
  on ? (marks.includes(key) ? marks : [...marks, key]) : marks.filter((k) => k !== key);

export const progressText = (done: number, total: number): string =>
  done >= total ? `${total} 件すべて確認済み` : `${total} 件中 ${done} 件を確認済み`;
