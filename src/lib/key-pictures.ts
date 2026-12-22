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

const at = (icon: string, x: number, y: number, size = 24, cls = 'icon') =>
  iconSvg(icon)
    .replace('<svg ', `<svg x="${x}" y="${y}" class="${cls}" `)
    .replace('width="24" height="24"', `width="${size}" height="${size}"`);
const wire = (d: string, cls = 'wire') => `<path class="${cls}" d="${d}"/>`;

/** 窓に入るのは決まった量だけ。古い紙は外に出る */
const windowSize = (): string =>
  rect(10, 52, 44, 70, 'grey') +
  text(32, 95, 18, '表', 'faint') +
  wire('M104 87H64m9 -8l-9 8l9 8', 'wire orange-line') +
  ['会話', '資料', '質問']
    .map(
      (name, i) =>
        rect(120 + i * 62, 52, 56, 70, i === 2 ? 'teal-bg' : 'blue-bg') +
        text(148 + i * 62, 94, 20, name),
    )
    .join('') +
  '<rect class="frame" x="111" y="40" width="198" height="94" rx="8"/>' +
  text(210, 28, 17, '見渡せるのは、ここだけ', 'blue') +
  text(32, 148, 17, '外れた', 'orange');

/** 指示から返事まで、同じ窓に載る */
const windowAll = (): string => {
  const rows = [
    ['settings', '指示'],
    ['message-square', '会話'],
    ['file-text', '資料'],
    ['puzzle', '道具'],
    ['user', '質問'],
    ['sparkles', '返事'],
  ] as const;
  return (
    '<rect class="frame" x="12" y="14" width="296" height="142" rx="8"/>' +
    rows
      .map(([icon, name], i) => {
        const [x, y] = [24 + (i % 3) * 93, 26 + Math.floor(i / 3) * 62];
        return (
          rect(x, y, 86, 56, i === 5 ? 'teal-bg' : 'plate') +
          at(icon, x + 8, y + 16, 22) +
          text(x + 55, y + 35, 19, name)
        );
      })
      .join('')
  );
};

/** 同じ 1 行でも、まわりが増えると埋もれる */
const windowBuried = (): string => {
  const lines = (x: number, w: number, n: number, gap: number, hit: number) =>
    Array.from({ length: n }, (_, i) =>
      i === hit
        ? ''
        : `<rect x="${x}" y="${34 + i * gap}" width="${w - ((i * 23) % 34)}" height="4" class="grey"/>`,
    ).join('');
  const found = (x: number, y: number, cls: string) => rect(x, y, 96, 26, cls);
  return (
    rect(14, 20, 128, 104, 'plate') +
    lines(30, 96, 3, 36, 1) +
    found(30, 58, 'orange-fill') +
    text(78, 77, 17, '3月 120') +
    rect(178, 20, 128, 104, 'plate') +
    lines(194, 96, 11, 8, -1) +
    '<rect x="194" y="74" width="60" height="4" class="orange-fill"/>' +
    text(78, 152, 18, '見つかる', 'teal') +
    text(242, 152, 18, '埋もれる', 'orange')
  );
};

/** 考える・使う・見る を回る輪 */
const agentLoop = (): string => {
  const stops = [
    ['brain', '考える', 160, 32],
    ['terminal', '使う', 248, 118],
    ['search', '見る', 72, 118],
  ] as const;
  return (
    wire('M204 36C236 42 252 62 254 86m-9 -8l9 9l8 -10') +
    wire('M200 128H122m9 -9l-9 9l9 9') +
    wire('M66 86C68 62 84 42 116 36m-11 -7l12 7l-8 11') +
    stops
      .map(
        ([icon, name, x, y]) =>
          rect(x - 46, y - 22, 92, 44, 'plate') +
          at(icon, x - 40, y - 12, 24) +
          text(x + 16, y + 7, 18, name),
      )
      .join('')
  );
};

/** 手順を先に決めておくのがワークフロー、その場で決めるのがエージェント */
const agentWho = (): string => {
  const row = (y: number, icon: string, name: string, steps: readonly string[], cls: string) =>
    at(icon, 16, y, 26) +
    text(50, y + 20, 18, name, 'start') +
    steps
      .map(
        (s, i) =>
          (i > 0 ? wire(`M${i * 92 - 13} ${y + 53}h26`) : '') +
          rect(16 + i * 92, y + 34, 60, 38, cls) +
          text(46 + i * 92, y + 60, 20, s),
      )
      .join('');
  return (
    row(4, 'user', '人が、先に決める', ['1', '2', '3'], 'plate') +
    row(88, 'bot', 'AI が、その場で決める', ['1', '？', '？'], 'teal-bg')
  );
};

/** 手数が増えるほど、費用とまちがいも積み重なる */
const agentCost = (): string =>
  [28, 48, 72, 100]
    .map(
      (h, i) =>
        rect(24 + i * 50, 138 - h, 42, h, i === 3 ? 'orange-fill' : 'teal-bg') +
        text(45 + i * 50, 160, 17, `${i + 1}手`),
    )
    .join('') +
  at('coins', 234, 42, 26, 'icon warn') +
  text(268, 62, 18, '費用', 'start') +
  at('triangle-alert', 234, 86, 26, 'icon warn') +
  text(268, 98, 17, 'まち', 'start') +
  text(268, 118, 17, 'がい', 'start');

/** 差し込み口の形がそろっている */
const mcpPort = (): string =>
  rect(14, 52, 74, 66, 'blue-fill') +
  text(51, 93, 24, 'AI', 'on-color') +
  wire('M88 85h42') +
  rect(130, 14, 30, 142, 'teal-fill') +
  '<text transform="translate(145 85) rotate(-90)" font-size="18" dy="6" class="on-color">MCP</text>' +
  (
    [
      ['folder', 'ファイル'],
      ['clock', '予定'],
      ['database', '売上の表'],
    ] as const
  )
    .map(
      ([icon, name], i) =>
        wire(`M160 ${35 + i * 50}h22`) +
        rect(182, 16 + i * 50, 126, 38, 'plate') +
        at(icon, 190, 24 + i * 50, 22) +
        text(218, 42 + i * 50, 18, name, 'start'),
    )
    .join('');

/** 1 つ作れば、どのアプリからも使える */
const mcpReuse = (): string =>
  ['Claude', 'ChatGPT', 'VS Code']
    .map(
      (name, i) =>
        wire(`M118 ${33 + i * 52}C160 ${33 + i * 52} 156 85 196 85`) +
        rect(12, 13 + i * 52, 106, 40, 'plate') +
        text(65, 40 + i * 52, 18, name),
    )
    .join('') +
  rect(196, 46, 110, 78, 'teal-fill') +
  text(251, 79, 18, '1回作った', 'on-color') +
  text(251, 104, 18, 'つなぎ', 'on-color');

/** 読むだけでなく、書く・消すまで渡すことになる */
const mcpPower = (): string =>
  (
    [
      ['search', '読む', 'plate'],
      ['file-pen', '書き換える', 'plate'],
      ['triangle-alert', '消す', 'orange-fill'],
    ] as const
  )
    .map(
      ([icon, name, cls], i) =>
        rect(100, 12 + i * 52, 206, 42, cls) +
        at(icon, 112, 21 + i * 52, 24, i === 2 ? 'icon ink' : 'icon') +
        text(148, 40 + i * 52, 20, name, 'start'),
    )
    .join('') +
  at('key-round', 22, 56, 56) +
  wire('M84 85h10');

const PICTURES: Readonly<Record<string, () => string>> = {
  'token-cut': tokenCut,
  'token-models': tokenModels,
  'token-decides': tokenDecides,
  'window-size': windowSize,
  'window-all': windowAll,
  'window-buried': windowBuried,
  'agent-loop': agentLoop,
  'agent-who': agentWho,
  'agent-cost': agentCost,
  'mcp-port': mcpPort,
  'mcp-reuse': mcpReuse,
  'mcp-power': mcpPower,
};

/** 名前の絵を、読み上げから隠した SVG の文字列にする。知らない名前はビルドを止める */
export const keyPicture = (name: string): string => {
  const draw = PICTURES[name];
  if (!draw)
    throw new Error(`要点の絵「${name}」はない（使える名前：${Object.keys(PICTURES).join(', ')}）`);
  return `<svg class="picture" viewBox="0 0 320 170" aria-hidden="true" focusable="false">${draw()}</svg>`;
};
