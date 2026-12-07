// 本文の表（Markdown から作られた単純な表の HTML）の各セルに、同じ列の見出しの文字を data-label として付ける。
// 狭い画面では表を行ごとのカードに組み替え、見出しを CSS の attr(data-label) で各セルの上に出す。

const HEAD = /<thead[^>]*>([\s\S]*?)<\/thead>/;
const HEAD_CELL = /<th\b[^>]*>([\s\S]*?)<\/th>/g;
const ROW = /<tr\b[^>]*>[\s\S]*?<\/tr>/g;
const DATA_CELL = /<td\b/;

const labelOf = (cellHtml: string): string =>
  cellHtml
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/"/g, '&quot;');

/** 表の中身の HTML（thead と tbody）を受け取り、td に data-label を付けて返す */
export const labelTableCells = (html: string): string => {
  const head = HEAD.exec(html)?.[1];
  if (head === undefined) return html;
  const labels = [...head.matchAll(HEAD_CELL)].map((m) => labelOf(m[1] ?? ''));
  return html.replace(ROW, (row) =>
    row
      .split(DATA_CELL)
      .map((part, i) => {
        if (i === 0) return part;
        const label = labels[i - 1];
        return label ? `<td data-label="${label}"${part}` : `<td${part}`;
      })
      .join(''),
  );
};

const INLINE_CODE = /<code>([^<]*)<\/code>/g;
const WORD = /\S+/g;

/** セルの中のコードを、空白で区切った語ごとに span で包む。
 * ブラウザーは「-」の後ろで行を折るので、狭い画面で「-o」が「-」と「o」に割れる。語の中では折らないよう CSS（prose.css の .code-word）で止める */
export const keepCodeWords = (html: string): string =>
  html.replace(
    INLINE_CODE,
    (_, code: string) =>
      `<code>${code.replace(WORD, (word) => `<span class="code-word">${word}</span>`)}</code>`,
  );
