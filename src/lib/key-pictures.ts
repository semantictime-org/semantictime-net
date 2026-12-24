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

/** 指示だけだと抜ける回があり、Hooks は毎回動く */
const hooksAlways = (): string => {
  const row = (y: number, name: string, marks: readonly boolean[]) =>
    text(16, y + 27, 18, name, 'start') +
    marks
      .map(
        (ok, i) =>
          rect(118 + i * 48, y, 42, 42, ok ? 'teal-bg' : 'orange-fill') +
          at(ok ? 'check' : 'x', 127 + i * 48, y + 9, 24, ok ? 'icon' : 'icon ink'),
      )
      .join('');
  return (
    row(34, '指示だけ', [true, false, true, false]) + row(96, 'Hooks', [true, true, true, true])
  );
};

/** 書き換えの直後に、自分のコマンドが走る */
const hooksAfter = (): string =>
  (
    [
      ['file-pen', '書く', 'plate'],
      ['zap', 'Hooks', 'orange-fill'],
      ['sparkles', '整う', 'teal-bg'],
    ] as const
  )
    .map(
      ([icon, name, cls], i) =>
        rect(12 + i * 104, 40, 88, 90, cls) +
        at(icon, 41 + i * 104, 54, 30, i === 1 ? 'icon ink' : 'icon') +
        text(56 + i * 104, 114, 20, name) +
        (i > 0 ? wire(`M${-2 + i * 104} 85h12m-6 -6l6 6l-6 6`) : ''),
    )
    .join('');

/** 設定は、プロジェクトの中のファイル 1 つ */
const hooksFile = (): string =>
  at('folder', 18, 14, 28) +
  text(54, 35, 18, 'プロジェクト', 'start') +
  wire('M32 48v30h22M32 78v50h52') +
  at('folder', 58, 64, 26) +
  text(92, 84, 18, '.claude', 'start') +
  rect(86, 106, 216, 46, 'orange-fill') +
  at('settings', 98, 117, 24, 'icon ink') +
  text(130, 136, 19, 'settings.json', 'start');

/** 初級・中級・上級を通る 1 本の路線 */
const siteRoute = (): string =>
  (
    [
      ['teal', '初級'],
      ['orange', '中級'],
      ['purple', '上級'],
    ] as const
  )
    .map(
      ([tone, name], i) =>
        rect(16 + i * 98, 70, 92, 12, `${tone}-fill`) +
        `<circle cx="${62 + i * 98}" cy="76" r="17" class="plate"/>` +
        `<circle cx="${62 + i * 98}" cy="76" r="11" class="${tone}-fill"/>` +
        text(62 + i * 98, 128, 21, name),
    )
    .join('');

/** たくさんの変更から、使う人に関わるものだけを残す */
const siteNews = (): string =>
  Array.from({ length: 15 }, (_, i) =>
    rect(
      18 + (i % 3) * 32,
      14 + Math.floor(i / 3) * 29,
      26,
      21,
      [1, 6, 11].includes(i) ? 'orange-fill' : 'grey',
    ),
  ).join('') +
  wire('M126 85h34m-9 -9l9 9l-9 9') +
  [0, 1, 2]
    .map(
      (i) =>
        rect(178, 14 + i * 50, 126, 42, 'orange-fill') +
        text(241, 42 + i * 50, 19, `ニュース ${i + 1}`),
    )
    .join('');

/** 確かめた日と版を書いた札 */
const siteDate = (): string =>
  rect(40, 20, 240, 130, 'plate') +
  text(60, 54, 18, '確かめた日', 'start') +
  text(58, 100, 38, '2026.12.22', 'start num blue') +
  at('circle-check', 60, 114, 24) +
  text(92, 133, 18, '製品の版も記録', 'start');

/** 決めるのは人、動かして確かめるのは AI */
const methodWho = (): string =>
  (
    [
      ['user', '人', '決める', 'orange-fill'],
      ['bot', 'AI', '動かして確かめる', 'teal-bg'],
    ] as const
  )
    .map(
      ([icon, name, note, cls], i) =>
        rect(12, 16 + i * 74, 296, 64, cls) +
        at(icon, 26, 33 + i * 74, 30, 'icon ink') +
        text(70, 56 + i * 74, 23, name, 'start') +
        text(296, 55 + i * 74, 19, note, 'end'),
    )
    .join('');

/** 記事のとおりに動かして、結果を見る */
const methodRun = (): string =>
  rect(14, 34, 110, 96, 'blue-bg') +
  at('file-text', 53, 48, 32, 'icon ink') +
  text(69, 112, 18, '記事の手順') +
  wire('M132 82h38m-9 -9l9 9l-9 9') +
  rect(182, 34, 124, 96, 'teal-bg') +
  at('terminal', 228, 48, 32, 'icon ink') +
  text(244, 112, 18, '本当の結果');

/** 頼むときに入れる 3 つ */
const askThree = (): string =>
  (
    [
      ['user', '状況', 'だれが、何のために'],
      ['list-checks', 'タスク', '何をしてほしい'],
      ['settings', 'ルール', '長さ・形・口調'],
    ] as const
  )
    .map(
      ([icon, name, note], i) =>
        rect(12, 10 + i * 52, 296, 46, i === 0 ? 'teal-bg' : i === 1 ? 'blue-bg' : 'orange-fill') +
        at(icon, 22, 21 + i * 52, 24, 'icon ink') +
        text(54, 40 + i * 52, 20, name, 'start') +
        text(300, 40 + i * 52, 17, note, 'end'),
    )
    .join('');

/** 出力は草案。場所と直し方を伝えて、近づける */
const askFix = (): string => {
  const sheet = (x: number, name: string, cls: string, lines: string) =>
    rect(x, 24, 84, 104, cls) + `<path class="wire" d="${lines}"/>` + text(x + 42, 152, 18, name);
  return (
    sheet(14, '草案', 'plate', 'M28 48h50M28 66h56M28 84h40M28 102h54') +
    rect(116, 50, 88, 50, 'orange-fill') +
    text(160, 72, 17, 'ここを') +
    text(160, 92, 17, 'こう直す') +
    wire('M102 75h10M208 75h10m-6 -6l6 6l-6 6') +
    sheet(222, '使える', 'teal-bg', 'M236 48h56M236 72h56v36h-56zM236 90h56M264 72v36')
  );
};

/** 一度置いた前提が、どのチャットにも届く */
const projectOnce = (): string =>
  rect(12, 30, 116, 50, 'teal-fill') +
  text(70, 62, 20, '指示', 'on-color') +
  rect(12, 86, 116, 50, 'blue-fill') +
  text(70, 118, 20, '資料', 'on-color') +
  [0, 1, 2]
    .map(
      (i) =>
        wire(`M132 83C162 83 158 ${33 + i * 52} 186 ${33 + i * 52}`) +
        rect(188, 12 + i * 52, 120, 42, 'plate') +
        at('message-square', 193, 21 + i * 52, 22) +
        text(220, 40 + i * 52, 17, `チャット${i + 1}`, 'start'),
    )
    .join('');

/** 指示は答え方、資料は見てほしいもの */
const projectSplit = (): string =>
  (
    [
      ['settings', '指示', 'どう答えるか', 'teal-bg'],
      ['file-text', '資料', '何を見るか', 'blue-bg'],
    ] as const
  )
    .map(
      ([icon, name, note, cls], i) =>
        rect(12, 16 + i * 74, 296, 64, cls) +
        at(icon, 26, 33 + i * 74, 30, 'icon ink') +
        text(70, 56 + i * 74, 23, name, 'start') +
        text(296, 55 + i * 74, 20, note, 'end'),
    )
    .join('');

/** チャットどうしは直接つながらない。資料を通して渡す */
const projectWalls = (): string =>
  rect(12, 14, 112, 50, 'plate') +
  text(68, 46, 18, 'チャット1') +
  rect(196, 14, 112, 50, 'plate') +
  text(252, 46, 18, 'チャット2') +
  at('x', 147, 26, 26, 'icon warn') +
  wire('M68 68V130H104m-9 -8l9 8l-9 8') +
  wire('M216 130H252V72m-8 9l8 -9l8 9') +
  rect(108, 104, 104, 52, 'blue-fill') +
  text(160, 137, 20, '資料', 'on-color');

/** 並んだ手順のうち、頼みに合う1つだけが選ばれる */
const skillMatch = (): string =>
  rect(10, 58, 122, 54, 'plate') +
  text(71, 91, 17, '週報を作って') +
  wire('M136 85C162 85 160 33 184 33m-9 -8l9 8l-9 8') +
  ['週報', '議事録', '案内文']
    .map(
      (name, i) =>
        rect(190, 12 + i * 52, 118, 42, i === 0 ? 'teal-fill' : 'grey') +
        text(249, 40 + i * 52, 20, name, i === 0 ? 'on-color' : 'faint'),
    )
    .join('');

/** 先に見るのは名前と説明。手順は、合うときだけ読む */
const skillLabel = (): string =>
  rect(12, 14, 180, 58, 'teal-fill') +
  text(102, 50, 20, '名前と説明', 'on-color') +
  rect(12, 78, 180, 78, 'blue-bg') +
  text(102, 124, 20, '手順') +
  text(204, 50, 18, 'いつも見る', 'start') +
  text(204, 124, 18, '合えば読む', 'start');

/** 頼む、見る、直すをくり返す */
const skillLoop = (): string =>
  (
    [
      ['message-square', '使う', 'teal-bg'],
      ['search', '見る', 'blue-bg'],
      ['refresh-cw', '直す', 'teal-bg'],
    ] as const
  )
    .map(
      ([icon, name, cls], i) =>
        rect(12 + i * 106, 20, 84, 88, cls) +
        at(icon, 39 + i * 106, 32, 30, 'icon ink') +
        text(54 + i * 106, 94, 20, name),
    )
    .join('') +
  wire('M99 64h16m-7 -7l7 7l-7 7') +
  wire('M205 64h16m-7 -7l7 7l-7 7') +
  wire('M266 114V144H54V116m-8 9l8 -9l8 9');

/** 頼んだその時に、アプリの今の中身を見に行く */
const connectorLive = (): string =>
  (
    [
      ['clock', '予定'],
      ['message-square', 'メール'],
      ['folder', '資料'],
    ] as const
  )
    .map(
      ([icon, name], i) =>
        rect(190, 12 + i * 52, 118, 42, 'plate') +
        at(icon, 200, 21 + i * 52, 24, 'icon ink') +
        text(264, 40 + i * 52, 19, name) +
        wire(`M104 85C150 85 140 ${33 + i * 52} 186 ${33 + i * 52}`),
    )
    .join('') +
  rect(12, 50, 92, 70, 'teal-fill') +
  text(58, 92, 20, 'Claude', 'on-color');

/** 読む操作は通し、書き換える操作は先に聞く */
const connectorGate = (): string =>
  rect(12, 24, 96, 50, 'teal-bg') +
  text(60, 56, 21, '読む') +
  wire('M114 49h92m-8 -8l8 8l-8 8') +
  rect(214, 24, 96, 50, 'teal-fill') +
  text(262, 56, 19, 'そのまま', 'on-color') +
  rect(12, 96, 96, 50, 'orange-fill') +
  text(60, 128, 21, '書く', 'on-color') +
  wire('M114 121h22') +
  at('user', 146, 107, 28, 'icon ink') +
  wire('M184 121h22m-8 -8l8 8l-8 8') +
  rect(214, 96, 96, 50, 'plate') +
  text(262, 128, 19, '先に聞く');

/** 会話ごとに切る。使わなくなったら外す */
const connectorOff = (): string =>
  text(20, 46, 19, 'この会話だけ', 'start') +
  '<rect class="grey" x="222" y="24" width="72" height="34" rx="17"/>' +
  '<circle class="plate" cx="240" cy="41" r="13"/>' +
  '<rect class="grey" x="16" y="84" width="288" height="2"/>' +
  text(20, 132, 19, 'もう使わない', 'start') +
  rect(210, 108, 94, 38, 'orange-fill') +
  text(257, 133, 19, '外す', 'on-color');

/** 会話の横に、配れる 1 枚が開く */
const artifactBeside = (): string =>
  rect(10, 18, 108, 30, 'orange-fill') +
  text(64, 40, 18, '1枚にして', 'on-color') +
  rect(10, 60, 84, 12, 'grey') +
  rect(10, 82, 60, 12, 'grey') +
  text(58, 136, 19, '会話') +
  wire('M126 84h26m-8 -8l8 8l-8 8') +
  rect(164, 12, 146, 146, 'plate') +
  text(237, 44, 20, '勉強会の案内') +
  rect(180, 60, 114, 24, 'teal-bg') +
  rect(180, 90, 114, 24, 'teal-bg') +
  rect(180, 128, 80, 12, 'grey');

/** 直すところだけを番号で頼む。頼んでいない所は残る */
const artifactFix = (): string =>
  ['上へ', '消す', '足す']
    .map(
      (name, i) =>
        `<circle class="orange-fill" cx="26" cy="${33 + i * 52}" r="16"/>` +
        text(26, 40 + i * 52, 19, String(i + 1), 'on-color') +
        text(76, 40 + i * 52, 20, name),
    )
    .join('') +
  wire('M112 85h32m-8 -8l8 8l-8 8') +
  rect(158, 12, 152, 146, 'plate') +
  rect(174, 28, 120, 28, 'orange-fill') +
  text(234, 48, 18, '直した所', 'on-color') +
  rect(174, 70, 120, 12, 'grey') +
  rect(174, 92, 96, 12, 'grey') +
  text(234, 138, 18, 'ほかは同じ');

/** はじめは自分だけ。共有を押すと、相手に見える */
const artifactShare = (): string =>
  rect(12, 30, 112, 110, 'plate') +
  at('user', 52, 46, 32, 'icon ink') +
  text(68, 116, 20, '自分だけ') +
  rect(134, 66, 52, 34, 'orange-fill') +
  text(160, 90, 18, '共有', 'on-color') +
  wire('M190 83h14m-7 -7l7 7l-7 7') +
  rect(212, 30, 98, 48, 'teal-fill') +
  text(261, 61, 19, 'リンク', 'on-color') +
  rect(212, 92, 98, 48, 'teal-bg') +
  text(261, 123, 19, 'ファイル');

/** 仕事は動かさず、Claude のほうが行く */
const placeGo = (): string =>
  rect(12, 50, 92, 70, 'teal-fill') +
  text(58, 92, 20, 'Claude', 'on-color') +
  wire('M112 85h52m-8 -8l8 8l-8 8') +
  rect(176, 14, 132, 142, 'plate') +
  at('folder', 226, 28, 32, 'icon ink') +
  text(242, 88, 20, '仕事の場所') +
  rect(196, 106, 92, 34, 'orange-fill') +
  text(242, 130, 19, 'ここで');

/** 仕事の置き場所で、開く所が決まる */
const placePick = (): string =>
  (
    [
      ['folder', 'フォルダー', 'アプリ'],
      ['globe', 'サイト', 'Chrome'],
      ['message-square', 'Slack', 'Tag'],
    ] as const
  )
    .map(
      ([icon, from, to], i) =>
        rect(10, 12 + i * 52, 156, 42, 'plate') +
        at(icon, 20, 21 + i * 52, 24, 'icon ink') +
        text(104, 40 + i * 52, 19, from) +
        wire(`M174 ${33 + i * 52}h26m-8 -8l8 8l-8 8`) +
        rect(212, 12 + i * 52, 98, 42, 'teal-fill') +
        text(261, 40 + i * 52, 19, to, 'on-color'),
    )
    .join('');

/** 見えるのは、つないだ所の中だけ */
const placeSee = (): string =>
  rect(14, 24, 136, 122, 'teal-bg') +
  at('folder', 66, 42, 32, 'icon ink') +
  text(82, 102, 19, 'つないだ所') +
  text(82, 130, 19, '見える') +
  rect(170, 24, 136, 122, 'grey') +
  at('laptop', 222, 42, 32, 'icon ink') +
  text(238, 102, 19, 'ほかの所') +
  text(238, 130, 19, '見えない');

/** 自分と Claude の間で、同じものを行き来させて仕上げる */
const claudeTogether = (): string =>
  rect(10, 50, 84, 70, 'plate') +
  at('user', 38, 60, 28, 'icon ink') +
  text(52, 110, 19, '自分') +
  rect(226, 50, 84, 70, 'teal-fill') +
  text(268, 92, 20, 'Claude', 'on-color') +
  rect(128, 40, 64, 90, 'blue-bg') +
  at('file-text', 144, 68, 32, 'icon ink') +
  wire('M98 34C124 10 196 10 222 34m-2 -12l2 12l-12 -2') +
  wire('M222 136C196 160 124 160 98 136m2 12l-2 -12l12 2');

/** 答えの材料は 3 つ。まん中の 1 つは、渡さないと足りない */
const claudeThree = (): string =>
  (
    [
      ['もう知っている', 'plate', ''],
      ['こちらが渡す', 'orange-fill', 'on-color'],
      ['調べてくる', 'plate', ''],
    ] as const
  )
    .map(
      ([name, cls, tone], i) =>
        rect(10, 12 + i * 52, 160, 42, cls) + text(90, 40 + i * 52, 19, name, tone),
    )
    .join('') +
  [33, 85, 137].map((y) => wire(`M174 ${y}C204 ${y} 200 85 226 85`)).join('') +
  rect(230, 50, 80, 70, 'teal-fill') +
  text(270, 92, 20, '答え', 'on-color');

/** 出来上がったものは、使う前に自分が確かめる */
const claudeCheck = (): string =>
  rect(12, 40, 92, 90, 'teal-bg') +
  at('file-text', 42, 54, 32, 'icon ink') +
  text(58, 116, 18, '下書き') +
  wire('M110 85h22m-8 -8l8 8l-8 8') +
  rect(138, 40, 84, 90, 'orange-fill') +
  text(180, 78, 19, '自分で', 'on-color') +
  text(180, 104, 19, '見る', 'on-color') +
  wire('M228 85h22m-8 -8l8 8l-8 8') +
  rect(256, 40, 54, 90, 'plate') +
  text(283, 92, 20, '使う');

/** 毎回の前提はプロジェクトに、決まった手順は Skill に */
const askKeep = (): string =>
  (
    [
      ['folder', 'プロジェクト', '前提と資料', 'blue-bg'],
      ['list-checks', 'Skill', '決まった手順', 'teal-bg'],
    ] as const
  )
    .map(
      ([icon, name, note, cls], i) =>
        rect(12 + i * 152, 24, 144, 122, cls) +
        at(icon, 66 + i * 152, 38, 36, 'icon ink') +
        text(84 + i * 152, 102, 20, name) +
        text(84 + i * 152, 130, 17, note),
    )
    .join('');

/** 4 つを見直すと、返事が使えるものになる */
const steerFour = (): string =>
  ['決める', '伝える', '確かめる', '引き受ける']
    .map(
      (name, i) =>
        rect(12, 8 + i * 40, 132, 34, i % 2 === 0 ? 'teal-bg' : 'blue-bg') +
        text(78, 31 + i * 40, 19, name) +
        wire(`M148 ${25 + i * 40}C186 ${25 + i * 40} 176 85 206 85`),
    )
    .join('') +
  rect(210, 44, 98, 82, 'teal-fill') +
  text(259, 80, 20, '使える', 'on-color') +
  text(259, 106, 20, '返事', 'on-color');

/** 1 行の頼みに、予定表・資料・手順が加わって、案内になる */
const oneLineJob = (): string =>
  ['予定表', '資料', '手順']
    .map(
      (name, i) =>
        rect(12 + i * 102, 10, 92, 44, 'teal-bg') +
        text(58 + i * 102, 39, 20, name) +
        wire(`M${58 + i * 102} 58C${58 + i * 102} 84 160 70 160 98`),
    )
    .join('') +
  rect(12, 104, 118, 52, 'orange-fill') +
  text(71, 137, 20, '1行で頼む', 'on-color') +
  wire('M136 130h48m-9 -9l9 9l-9 9') +
  rect(190, 104, 118, 52, 'teal-fill') +
  text(249, 137, 21, '案内', 'on-color');

/** PowerShell に 1 行貼れば入る */
const installOne = (): string =>
  rect(14, 18, 292, 66, 'ink-fill') +
  text(28, 42, 17, 'PowerShell', 'start on-dark') +
  text(28, 70, 19, '&gt; irm … | iex', 'start on-dark') +
  wire('M160 92v20m-7 -7l7 7l7 -7') +
  rect(76, 118, 168, 42, 'teal-fill') +
  text(160, 146, 21, 'claude', 'on-color');

/** 置き場所を PATH に足すと、名前だけで見つかる */
const installPath = (): string =>
  at('terminal', 26, 34, 44) +
  text(48, 104, 18, '&gt; claude') +
  wire('M88 56h34M206 56h28') +
  rect(124, 34, 80, 44, 'orange-fill') +
  text(164, 63, 20, 'PATH') +
  at('folder', 246, 34, 44) +
  text(268, 104, 18, '.local') +
  text(268, 126, 18, '&#92;bin') +
  text(130, 150, 18, '道を足せば、見つかる');

/** 手動は 1 つずつ聞く、自動は確かめながら進む */
const installAsk = (): string =>
  (
    [
      ['user', '手動', '1つずつ聞く', 'teal-bg'],
      ['zap', '自動', '聞かずに進む', 'orange-fill'],
    ] as const
  )
    .map(
      ([icon, name, note, cls], i) =>
        rect(12, 16 + i * 74, 296, 64, cls) +
        at(icon, 26, 33 + i * 74, 30, 'icon ink') +
        text(70, 56 + i * 74, 23, name, 'start') +
        text(296, 55 + i * 74, 19, note, 'end'),
    )
    .join('');

/** 作業を始めるたびに、同じファイルが読まれる */
const mdRead = (): string =>
  rect(14, 40, 104, 90, 'blue-bg') +
  at('file-text', 50, 52, 32, 'icon ink') +
  text(66, 114, 17, 'CLAUDE.md') +
  [0, 1, 2]
    .map(
      (i) =>
        wire(`M122 85C152 85 150 ${33 + i * 52} 180 ${33 + i * 52}`) +
        rect(182, 12 + i * 52, 124, 42, 'teal-bg') +
        text(244, 40 + i * 52, 19, `作業 ${i + 1}`),
    )
    .join('');

/** 置き場所で、効く範囲が決まる */
const mdScope = (): string =>
  rect(10, 8, 300, 154, 'blue-bg') +
  text(24, 36, 19, '自分の全プロジェクト', 'start') +
  rect(26, 50, 268, 98, 'teal-bg') +
  text(40, 78, 19, 'チームで共有', 'start') +
  rect(42, 92, 236, 42, 'orange-fill') +
  text(56, 120, 19, '自分だけ', 'start');

/** 短ければ目に入る。長いと、大事な行が埋もれる */
const mdShort = (): string => {
  const lines = (x: number, from: number, n: number) =>
    wire(
      Array.from({ length: n }, (_, i) => `M${x} ${from + i * 9}h${i % 3 === 1 ? 62 : 80}`).join(
        '',
      ),
      'wire faint-line',
    );
  return (
    rect(24, 22, 112, 84, 'plate') +
    rect(38, 36, 84, 15, 'orange-fill') +
    lines(40, 64, 3) +
    text(80, 134, 20, '短い') +
    text(80, 158, 17, '大事な行が届く') +
    rect(184, 10, 112, 100, 'plate') +
    lines(200, 22, 5) +
    rect(198, 63, 84, 8, 'orange-fill') +
    lines(200, 78, 3) +
    text(240, 134, 20, '長い') +
    text(240, 158, 17, '埋もれる')
  );
};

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
  'site-route': siteRoute,
  'site-news': siteNews,
  'site-date': siteDate,
  'method-who': methodWho,
  'method-run': methodRun,
  'hooks-always': hooksAlways,
  'hooks-after': hooksAfter,
  'hooks-file': hooksFile,
  'project-once': projectOnce,
  'project-split': projectSplit,
  'project-walls': projectWalls,
  'skill-match': skillMatch,
  'skill-label': skillLabel,
  'skill-loop': skillLoop,
  'connector-live': connectorLive,
  'connector-gate': connectorGate,
  'connector-off': connectorOff,
  'artifact-beside': artifactBeside,
  'artifact-fix': artifactFix,
  'artifact-share': artifactShare,
  'place-go': placeGo,
  'place-pick': placePick,
  'place-see': placeSee,
  'claude-together': claudeTogether,
  'claude-three': claudeThree,
  'claude-check': claudeCheck,
  'ask-three': askThree,
  'ask-fix': askFix,
  'ask-keep': askKeep,
  'steer-four': steerFour,
  'one-line-job': oneLineJob,
  'install-one': installOne,
  'install-path': installPath,
  'install-ask': installAsk,
  'md-read': mdRead,
  'md-scope': mdScope,
  'md-short': mdShort,
};

/** 名前の絵を、読み上げから隠した SVG の文字列にする。知らない名前はビルドを止める */
export const keyPicture = (name: string): string => {
  const draw = PICTURES[name];
  if (!draw)
    throw new Error(`要点の絵「${name}」はない（使える名前：${Object.keys(PICTURES).join(', ')}）`);
  return `<svg class="picture" viewBox="0 0 320 170" aria-hidden="true" focusable="false">${draw()}</svg>`;
};
