// 記事の頭の「要点」に添える小さな絵（components/mdx/Keys）。1 枚で 1 つのことだけを見せる。
// 色は Keys.astro が class で付ける。字は 320×170 の絵の中で 17px 以上にする。純粋関数。
import { iconSvg } from './icons.ts';

const text = (x: number, y: number, size: number, body: string, cls = '') =>
  `<text x="${x}" y="${y}" font-size="${size}" class="${cls}">${body}</text>`;
const rect = (x: number, y: number, w: number, h: number, cls: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" class="${cls}"/>`;

/** 1 つの文を、まとまりごとに塗り分けて数える */
const tokenCut = (): string => {
  const parts = ['今日', 'の', '天気', 'を', '教え', 'て'];
  const step = 32;
  let x = 16;
  return parts
    .map((part, i) => {
      const w = part.length * step;
      const tone = i % 2 === 0 ? 'teal' : 'blue';
      const out =
        rect(x + 1.5, 46, w - 3, 50, `${tone}-bg`) +
        text(x + w / 2, 80, 26, part, 'big') +
        text(x + w / 2, 126, 22, String(i + 1), `num ${tone}`);
      x += w;
      return out;
    })
    .join('');
};

/** 同じ文が、新しいモデルでは約 3 割多いトークンになる（10 個と 13 個） */
const tokenModels = (): string => {
  const row = (y: number, label: string, n: number) =>
    text(20, y, 17, label, 'start') +
    Array.from({ length: n }, (_, i) =>
      rect(20 + i * 21.6, y + 10, 18, 32, i < 10 ? 'teal-fill' : 'orange-fill'),
    ).join('');
  return `${row(30, '前のモデル', 10)}${row(104, '新しいモデル', 13)}${text(300, 104, 17, '約3割増', 'end orange')}`;
};

/** トークンの数が、料金・上限・速さにつながる */
const tokenDecides = (): string => {
  const rows = [
    ['coins', '料金'],
    ['layers', '上限'],
    ['gauge', '速さ'],
  ] as const;
  const lines = rows.map(
    (_, i) => `<path d="M126 85C160 85 158 ${33 + i * 52} 190 ${33 + i * 52}"/>`,
  );
  return (
    `<g class="wire">${lines.join('')}</g>` +
    rect(18, 47, 108, 76, 'teal-fill') +
    text(72, 80, 18, 'トークン', 'on-color') +
    text(72, 106, 18, 'の数', 'on-color') +
    rows
      .map(
        ([icon, label], i) =>
          rect(190, 12 + i * 52, 112, 42, 'plate') +
          iconSvg(icon).replace('<svg ', `<svg x="202" y="${21 + i * 52}" class="icon" `) +
          text(238, 40 + i * 52, 20, label, 'start'),
      )
      .join('')
  );
};

const PICTURES: Readonly<Record<string, () => string>> = {
  'token-cut': tokenCut,
  'token-models': tokenModels,
  'token-decides': tokenDecides,
};

/** 名前の絵を、読み上げから隠した SVG の文字列にする。知らない名前はビルドを止める */
export const keyPicture = (name: string): string => {
  const draw = PICTURES[name];
  if (!draw)
    throw new Error(`要点の絵「${name}」はない（使える名前：${Object.keys(PICTURES).join(', ')}）`);
  return `<svg class="picture" viewBox="0 0 320 170" aria-hidden="true" focusable="false">${draw()}</svg>`;
};
