// 割合の図（components/mdx/Share）の計算。一覧の各項目「**名前** 12,900 説明」から、数と、割合どおりの幅を出す。純粋関数。
export interface ShareItem {
  readonly name: string;
  readonly value: number;
  readonly note: string;
}

const ITEM =
  /<li\b[^>]*>\s*(?:<p>)?\s*<strong>([\s\S]*?)<\/strong>\s*([\d,]+)\s*([\s\S]*?)(?:<\/p>)?\s*<\/li>/g;

export const parseShare = (html: string): readonly ShareItem[] => {
  const items = [...html.matchAll(ITEM)].map(([, name = '', value = '', note = '']) => ({
    name,
    value: Number(value.replaceAll(',', '')),
    note,
  }));
  if (items.length < 2) throw new Error('Share は「**名前** 数 説明」の項目を 2 つ以上書く');
  return items;
};

/** 全体を width としたときの、各項目の左端と幅（割合のまま。小さい項目も太らせない） */
export const shareSpans = (
  values: readonly number[],
  width: number,
): readonly { readonly x: number; readonly w: number }[] => {
  const total = values.reduce((a, b) => a + b, 0);
  return values.map((v, i) => ({
    x: (values.slice(0, i).reduce((a, b) => a + b, 0) / total) * width,
    w: (v / total) * width,
  }));
};
