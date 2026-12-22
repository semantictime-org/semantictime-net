// 「エージェントとは」の模型を描く。電車が「考える → ツールを使う → 結果を見る」の環状線を回る。
// 場面は1周目・2周目・3周目。3周目の終わりに、終わったと判断して輪を抜け、「報告する」に着く。
import { CylinderGeometry, TorusGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ringAt } from '../../lib/explainers';
import { createStage, type Start } from './stage';

const R = 4.4;
const STOPS = ['考える', 'ツールを使う', '結果を見る'];
const EXIT = 8.6; // 「報告する」の駅の位置（輪の手前の駅から、電車の進む左へ）
/** 駅名は、線路に重ならないよう輪の外側に置く（駅からのずれ） */
const NAME = [
  { x: -2.6, z: 0.2 },
  { x: 3.1, z: 0.2 },
  { x: 0.3, z: 1.9 },
  { x: 0, z: 1.9 },
];
const TALK = [
  ['まずテストを見よう', 'テストを実行', '1件失敗'],
  ['計算を確かめよう', 'ファイルを読む', '切り捨てだった'],
  ['四捨五入に直そう', '直して再テスト', 'すべて通った', 'できました'],
];

export const start: Start = (root, canvas, tell) => {
  const s = createStage(root, canvas);
  const navy = s.paint(s.color('ink'));
  const key = s.paint(s.color('key'));
  const teal = s.paint(s.color('teal'));
  const white = s.paint('#ffffff');
  const orange = s.paint(s.color('orange-on-band'));

  const track = s.group();
  const ring = s.add(new TorusGeometry(R, 0.16, 10, 96), key, track);
  ring.rotation.x = Math.PI / 2;
  const branch = s.add(new RoundedBoxGeometry(EXIT, 0.3, 0.3, 2, 0.14), teal, track);
  branch.position.set(-EXIT / 2, 0, R);
  track.position.y = 0.25;

  const places = [...STOPS.map((_, i) => ringAt(i / STOPS.length, R)), { x: -EXIT, z: R, turn: 0 }];
  const stops = places.map(({ x, z }, i) => {
    const g = s.group();
    s.add(new CylinderGeometry(1.25, 1.25, 0.5, 40), i === 3 ? teal : key, g).position.y = 0.25;
    s.add(new CylinderGeometry(0.95, 0.95, 0.16, 40), white, g).position.y = 0.55;
    g.position.set(x, 0, z);
    return g;
  });
  const names = [...STOPS, '報告する'].map((t) => s.label(t));
  const talk = s.label('', 'tag');
  const cars = [0, 1, 2].map((i) => {
    const g = s.group();
    s.add(new RoundedBoxGeometry(1.15, 0.85, 0.85, 4, 0.25), i === 0 ? orange : navy, g);
    return g;
  });

  let scene = 0;
  let at = 0; // 着いた駅
  s.onDraw(() => {
    const tilt = s.get('tilt');
    const go = s.get('go');
    const out = s.get('out');
    cars.forEach((g, i) => {
      // 後ろの車両は、同じ線路を少し遅れて通る
      const path = go * 2 * Math.PI * R + out * EXIT - i * 1.3;
      const end = go * 2 * Math.PI * R;
      const p =
        out > 0 && path > end
          ? { x: end - path, z: R, turn: 0 }
          : ringAt(path / (2 * Math.PI * R), R);
      g.position.set(p.x, 0.75 + 0.35 * tilt, p.z);
      g.rotation.y = p.turn;
    });
    stops.forEach((g, i) => {
      g.scale.y = 0.4 + 0.6 * tilt;
      const el = names[i];
      const off = NAME[i];
      if (el && off)
        s.pin(el, g.position.x + off.x * (s.narrow() ? 1.28 : 1), 0.2, g.position.z + off.z);
    });
    const here = places[at];
    if (here) s.pin(talk, here.x, 1 + 2.1 * tilt, here.z - 1.8 * (1 - tilt), s.get('talk'));
    s.look({ x: s.narrow() ? -0.5 : -1, z: 0.7, width: s.narrow() ? 21.6 : 20, depth: 13 }, tilt);
  });

  return {
    still: s.still,
    settle: 900,
    pace: 2400,
    rest: 900,
    beats: (k) => TALK[k]?.length ?? 0,
    show: (next) => {
      scene = next;
      s.to('talk', 0, 250);
      s.set('out', 0);
      // 続きの周ならそのまま、札で飛んだときは手前の駅から始める
      if (Math.abs(s.get('go') - (scene - 1 / 3)) > 0.01) s.set('go', scene - 1 / 3);
      s.wake();
      tell({ what: '', total: scene + 1, unit: '周目' });
    },
    beat: (n) => {
      at = n;
      talk.textContent = TALK[scene]?.[n] ?? '';
      s.set('talk', 0);
      if (n < STOPS.length) s.to('go', scene + n / STOPS.length, 1000);
      else s.to('out', 1, 1100);
      s.to('talk', 1, 300, 900);
    },
    rise: () => s.to('tilt', 1, 1700, 350),
  };
};
