// 「Hooks で整形を走らせる」の模型を描く。書き換えたファイルが、ベルトを流れてくる。
// 0：CLAUDE.md の指示だけ（整形を忘れることがある）／1：Hooks の門を必ず通る／2：matcher に合わないものは素通り。
import { Color, SphereGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { tidied } from '../../lib/explainers';
import { createStage, type Start } from './stage';

const TOOLS = [
  ['Edit', 'Write', 'Edit', 'Write'],
  ['Edit', 'Write', 'Edit', 'Write'],
  ['Edit', 'Write', 'Bash', 'Edit'],
];
const FROM = -8.6;
const GATE = -3;
const SLOT = [7.4, 5, 2.6, 0.2]; // 先に来たものほど奥へ進む
const LINES = [
  { width: 1.3, off: 0.22 },
  { width: 0.8, off: -0.3 },
  { width: 1.1, off: 0.34 },
  { width: 0.6, off: 0.05 },
];

export const start: Start = (root, canvas, tell) => {
  const s = createStage(root, canvas);
  const white = s.paint('#ffffff');
  const teal = s.paint(s.color('teal'));
  const rough = new Color(s.color('rose'));
  const neat = new Color(s.color('teal'));

  const belt = s.group();
  s.add(new RoundedBoxGeometry(19, 0.5, 3.6, 3, 0.2), s.paint('#c9d3ea'), belt).position.y = 0.25;
  const gate = s.group();
  for (const z of [-2.1, 2.1])
    s.add(new RoundedBoxGeometry(0.7, 2, 0.5, 3, 0.15), teal, gate).position.set(0, 1, z);
  s.add(new RoundedBoxGeometry(0.8, 0.4, 4.7, 3, 0.15), teal, gate).position.y = 2.1;
  const lamp = s.add(new SphereGeometry(0.34, 24, 16), s.paint(s.color('orange-on-band')), gate);
  lamp.position.y = 2.5;
  gate.position.x = GATE;

  const files = SLOT.map(() => {
    const g = s.group();
    s.add(new RoundedBoxGeometry(2, 0.24, 2.6, 3, 0.1), white, g).position.y = 0.12;
    const paint = s.paint(s.color('rose'));
    const lines = LINES.map(({ width }, k) => {
      const m = s.add(new RoundedBoxGeometry(width, 0.12, 0.24, 2, 0.05), paint, g);
      m.position.set(0, 0.28, -0.85 + k * 0.56);
      return m;
    });
    return { g, paint, lines, scene: 0 };
  });
  const names = files.map(() => s.label(''));
  const sign = s.label('Hooks（Prettier）', 'tag');

  let scene = 0;
  let last = '';
  s.onDraw(() => {
    const tilt = s.get('tilt');
    const open = s.get('gate');
    belt.scale.y = 0.3 + 0.7 * tilt;
    gate.visible = open > 0.01;
    gate.scale.set(1, Math.max(0.01, open * (0.1 + 0.9 * tilt)), 1);
    let glow = 0;
    let done = 0;
    files.forEach((f, i) => {
      const run = s.get(`run${i}`);
      const slot = SLOT[i] ?? 0;
      // 0 → 1 で自分の場所まで流れ、1 → 2 でベルトの先へ抜ける
      const x = run <= 1 ? FROM + (slot - FROM) * run : slot + (run - 1) * 4;
      const seen = Math.max(0, Math.min(1, run * 20, (2 - run) * 2));
      const ok = tidied(f.scene, i, TOOLS[f.scene]?.[i] ?? '');
      const tidy = ok ? Math.min(1, Math.max(0, (x - GATE + 0.6) / 1.2)) : 0;
      if (f.scene > 0 && ok && Math.abs(x - GATE) < 1.4 && seen > 0) glow = 1;
      if (f.scene === scene && run > 0 && run <= 1 && tidy > 0.5) done += 1;
      f.g.visible = seen > 0.01;
      f.g.scale.setScalar(seen || 0.001);
      f.g.position.set(x, 0.5 * belt.scale.y, 0);
      f.g.rotation.y = (1 - tidy) * 0.16 * (i % 2 ? -1 : 1);
      f.lines.forEach((m, k) => {
        const line = LINES[k] ?? { width: 0, off: 0 };
        m.position.x = line.off * (1 - tidy) + (-0.8 + line.width / 2) * tidy;
      });
      f.paint.color.copy(rough).lerp(neat, tidy);
      const el = names[i];
      if (el) {
        el.textContent = TOOLS[f.scene]?.[i] ?? '';
        s.pin(el, x, 0.4, 2.7, seen);
      }
    });
    lamp.scale.setScalar(1 + glow * 0.5);
    s.pin(sign, GATE, 2.3 * tilt, -3.4, open * 2 - 1);
    s.look({ x: 0, z: 0, width: 21.6, depth: 9.5 }, tilt);

    const score = `${scene}-${done}`;
    if (score !== last) {
      last = score;
      tell({ what: '整ったファイル', total: done, unit: `／ ${SLOT.length}`, bad: scene === 0 });
    }
  });

  return {
    still: s.still,
    settle: 1100,
    pace: 1300,
    rest: 3400,
    beats: () => SLOT.length,
    show: (next) => {
      scene = next;
      files.forEach((_, i) => {
        if (s.get(`run${i}`) > 0) s.to(`run${i}`, 2, 700);
      });
      s.to('gate', scene > 0 ? 1 : 0, 900);
      s.wake();
    },
    beat: (n) => {
      const f = files[n];
      if (f) f.scene = scene;
      s.set(`run${n}`, 0);
      s.to(`run${n}`, 1, 2300);
    },
    rise: () => s.to('tilt', 1, 1700, 350),
  };
};
