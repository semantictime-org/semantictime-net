// 「トークンとは」の模型を描く。1つの文を、積み木に切り分けて数える。
// 0：文字で数える／1・2：モデルごとに区切り方が違い、同じ文でも数が変わる（区切り方は例）。
import { Color } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { tokenOf } from '../../lib/explainers';
import { createStage, type Start } from './stage';

const TEXT = [...'今日の天気を教えて'];
const SPLITS = [
  TEXT,
  ['今日', 'の', '天気', 'を', '教え', 'て'],
  ['今日', 'の', '天', '気', 'を', '教', 'えて'],
];
const SIZE = 1.6;
const GAP = 0.75;

export const start: Start = (root, canvas, tell) => {
  const s = createStage(root, canvas);
  const ink = new Color(s.color('ink'));
  const tones = [new Color(s.color('teal')), new Color(s.color('key'))];
  const blocks = TEXT.map(() => {
    const g = s.group();
    const paint = s.paint(s.color('ink'));
    s.add(new RoundedBoxGeometry(SIZE - 0.06, 1.3, 1.9, 4, 0.16), paint, g).position.y = 0.65;
    return { g, paint };
  });
  const labels = TEXT.map((t) => s.label(t, 'on-color big'));

  let scene = 0;
  let last = '';
  s.onDraw(() => {
    const tilt = s.get('tilt');
    const cut = s.get('cut');
    const split = SPLITS[scene] ?? TEXT;
    const parts = scene === 0 ? 0 : split.length - 1;
    const width = TEXT.length * SIZE + parts * GAP * cut;
    let done = 0;
    blocks.forEach(({ g, paint }, i) => {
      const token = tokenOf(split, i);
      const hop = Math.min(1, Math.max(0, s.get('count') - token));
      const y = Math.sin(hop * Math.PI) * 1.2;
      if (hop > 0.5) done = token + 1;
      g.position.set(
        (i + 0.5) * SIZE + (scene === 0 ? 0 : token * GAP * cut) - width / 2,
        y * tilt,
        0,
      );
      g.scale.y = 0.2 + 0.8 * tilt;
      paint.color.copy(ink);
      if (scene > 0) paint.color.lerp(tones[token % 2] ?? ink, cut);
      const el = labels[i];
      if (el) s.pin(el, g.position.x, g.position.y + 1.3 * g.scale.y, 0);
    });
    s.look({ x: 0, z: 0.3, width: SIZE * 9 + GAP * 6 + 3, depth: 6 }, tilt);
    const score = `${scene}-${done}`;
    if (score !== last) {
      last = score;
      tell({
        what: ['文字の数', 'モデルA', 'モデルB'][scene] ?? '',
        total: done,
        unit: scene === 0 ? '文字' : 'トークン',
      });
    }
  });

  return {
    still: s.still,
    settle: 1100,
    pace: 2300,
    rest: 2800,
    beats: (k) => (k === 0 ? 1 : 2),
    show: (next) => {
      scene = next;
      s.set('cut', 0);
      s.set('count', 0);
      s.wake();
    },
    beat: (n) => {
      if (scene > 0 && n === 0) s.to('cut', 1, 1100);
      else s.to('count', SPLITS[scene]?.length ?? 0, 2000);
    },
    rise: () => s.to('tilt', 1, 1700, 350),
  };
};
