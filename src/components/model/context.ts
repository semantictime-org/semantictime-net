// 「コンテキストウィンドウとは」の模型を描く。机に、指示・表・資料が載っていく。
// 0：表を渡す／1：資料が増えて、机がいっぱいになる／2：質問が載ると、最初に渡した表が押し出されて落ちる。
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { deskAt } from '../../lib/explainers';
import { createStage, type Start } from './stage';

const CAPACITY = 10;
const FIXED = 1; // 指示は、いつも机に残る
const ITEMS = [
  { name: '指示', size: 1 },
  { name: '売上の表', size: 3 },
  { name: '資料A', size: 2 },
  { name: '資料B', size: 2 },
  { name: '資料C', size: 2 },
  { name: '質問', size: 2 },
];
const SIZES = ITEMS.map((i) => i.size);
const TABLE = 1;
const QUESTION = ITEMS.length - 1;
const BEFORE = [0, 2, QUESTION]; // 場面のはじめに、もう載っている数
const UNIT = 1.5; // 量 1 の幅
const DESK = 1.9; // 机の高さ

/** n 個目まで渡したときの、i 番目の中心の位置 */
const xAt = (i: number, n: number): number => {
  const { onDesk } = deskAt(SIZES, CAPACITY, FIXED, n);
  const before = onDesk.filter((k) => k < i).reduce((sum, k) => sum + (SIZES[k] ?? 0), 0);
  return (before + (SIZES[i] ?? 0) / 2 - CAPACITY / 2) * UNIT;
};

export const start: Start = (root, canvas, tell) => {
  const s = createStage(root, canvas);
  const navy = s.paint(s.color('ink'));
  const colors = [
    navy,
    s.paint(s.color('orange-on-band')),
    ...[0, 1, 2].map(() => s.paint('#a9e0db')),
    s.paint(s.color('key')),
  ];
  const wood = s.paint('#ffffff');

  const desk = s.group();
  s.add(new RoundedBoxGeometry(CAPACITY * UNIT + 0.5, 0.4, 5, 3, 0.15), wood, desk);
  const legs = s.group();
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      s.add(new RoundedBoxGeometry(0.4, 1, 0.4, 2, 0.1), navy, legs).position.set(
        x * (CAPACITY * UNIT * 0.5 - 0.3),
        0.5,
        z * 2,
      );
  const papers = ITEMS.map(({ size }, i) => {
    const g = s.group();
    const paint = colors[i] ?? navy;
    for (const k of Array.from({ length: 3 }, (_, n) => n))
      s.add(new RoundedBoxGeometry(size * UNIT - 0.18, 0.2, 3.6, 3, 0.09), paint, g).position.set(
        0,
        k * 0.24,
        0,
      );
    return g;
  });
  const labels = ITEMS.map(({ name }, i) =>
    s.label(name, i === 0 || i === QUESTION ? 'on-color' : ''),
  );

  let last = -1;
  s.onDraw(() => {
    const tilt = s.get('tilt');
    const top = 0.3 + (DESK - 0.3) * tilt;
    desk.position.y = top - 0.2;
    legs.scale.y = Math.max(0.01, top - 0.3);
    const out = s.get('out');
    const slide = Math.min(1, out * 1.8);
    const fall = Math.max(0, out * 1.8 - 0.8);
    papers.forEach((g, i) => {
      const k = s.get(`in${i}`);
      const gone = i === TABLE;
      g.visible = k > 0.01;
      g.scale.setScalar(Math.min(1, k * 4) || 0.001);
      g.position.set(
        s.get(`x${i}`),
        gone ? (top + 0.12) * (1 - fall ** 2) + 0.12 : top + 0.12 + (1 - k) * 5,
        gone ? slide * 4.4 + fall * 1.3 : 0,
      );
      if (gone) g.position.y += (1 - k) * 5;
      g.rotation.x = gone ? Math.sin(fall * Math.PI) * 0.7 : 0;
      const el = labels[i];
      if (el) s.pin(el, g.position.x, g.position.y + 0.6, g.position.z, k * 3 - 0.2);
    });
    s.look({ x: 0.4, z: 1, width: 18.6, depth: 11.5 }, tilt);

    const used = SIZES.reduce(
      (sum, size, i) => sum + (s.get(`in${i}`) > 0.3 && !(i === TABLE && out > 0.3) ? size : 0),
      0,
    );
    if (used !== last) {
      last = used;
      tell({
        what: '載せた量',
        total: used,
        unit: `／ ${CAPACITY}${used > CAPACITY ? ' あふれる' : ''}`,
        bad: used > CAPACITY,
      });
    }
  });

  let scene = 0;
  /** n 個目まで載った形にする */
  const place = (n: number, time: number) =>
    ITEMS.forEach((_, i) => {
      s.to(`in${i}`, i < n ? 1 : 0, time);
      if (i < n) s.to(`x${i}`, xAt(i, Math.min(n, QUESTION)), 1);
    });
  return {
    still: s.still,
    settle: 1300,
    pace: 1900,
    rest: 3200,
    beats: (k) => (k === 1 ? 3 : 2),
    show: (next) => {
      scene = next;
      s.set('out', 0);
      place(BEFORE[scene] ?? 0, 600);
    },
    beat: (n) => {
      const i = (BEFORE[scene] ?? 0) + n;
      if (scene < 2) {
        s.set(`x${i}`, xAt(i, i + 1));
        s.to(`in${i}`, 1, 900);
        return;
      }
      if (n === 0) {
        // 質問が来るが、もう載せる場所がない
        s.set(`x${QUESTION}`, (CAPACITY / 2 + 0.2) * UNIT);
        s.to(`in${QUESTION}`, 0.55, 900);
        return;
      }
      s.to('out', 1, 1500);
      ITEMS.forEach((_, k) => {
        if (k !== TABLE) s.to(`x${k}`, xAt(k, ITEMS.length), 900, 700);
      });
      s.to(`in${QUESTION}`, 1, 800, 1200);
    },
    rise: () => s.to('tilt', 1, 1700, 350),
  };
};
