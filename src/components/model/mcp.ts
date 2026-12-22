// 「MCP とは」の模型を描く。左に AI のアプリ、右に外部の道具。
// 0：共通規格がないとき（組み合わせの数だけ線を作る）／1：MCP があるとき（まんなかの口に1回ずつ）／2：ホストの中を見る。
import {
  CatmullRomCurve3,
  CylinderGeometry,
  Mesh,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type MeshLambertMaterial,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { joints, MAX, rowZ, ROW } from '../../lib/mcp-model';
import { createStage, type Start } from './stage';

const HALF = 2.4; // 箱の幅の半分
const LINE_Y = 0.55;

const PACE = 2300;

export const start: Start = (root, canvas, tell) => {
  const s = createStage(root, canvas);
  const { paint, group, add } = s;
  const labels = {
    app: ['Claude', 'ChatGPT', 'VS Code'].map((t) => s.label(t)),
    tool: ['ファイル', 'Sentry', 'データベース'].map((t) => s.label(t)),
    client: Array.from({ length: MAX }, () => s.label('クライアント', 'on-color')),
    hub: s.label('MCP', 'on-color'),
    host: s.label('ホスト（Claude）', 'tag'),
    server: s.label('サーバー', 'tag'),
  };
  const navy = paint(s.color('ink'));
  const white = paint('#ffffff');
  const teal = paint(s.color('teal'));
  const tealSoft = paint('#8fd8d2');
  const rose = paint(s.color('rose'));

  // ---- 箱：アプリは窓のある画面、道具は重なった機械 ----
  const apps = Array.from({ length: MAX }, () => {
    const g = group();
    add(new RoundedBoxGeometry(HALF * 2, 1, 2.5, 4, 0.28), navy, g).position.y = 0.5;
    add(new RoundedBoxGeometry(HALF * 2 - 0.3, 0.2, 2.2, 4, 0.1), white, g).position.y = 1;
    return g;
  });
  const tools = Array.from({ length: MAX }, () => {
    const g = group();
    [0.32, 0.92, 1.52].forEach((y, i) => {
      const m = add(
        new RoundedBoxGeometry(HALF * 2, 0.5, 2.5, 4, 0.2),
        i === 2 ? white : tealSoft,
        g,
      );
      m.position.y = y;
    });
    return g;
  });
  const hub = group();
  add(new RoundedBoxGeometry(1.9, 1.3, 1, 4, 0.3), teal, hub).position.y = 0.65;

  // ---- ホストの中：ふたのない箱に、つなぐ道具の数だけクライアントが並ぶ ----
  const tray = group();
  const base = add(new RoundedBoxGeometry(6.4, 0.3, 1, 3, 0.1), navy, tray);
  const walls = [0, 1, 2, 3].map(() => add(new RoundedBoxGeometry(1, 1, 1, 3, 0.1), navy, tray));
  const clients = Array.from({ length: MAX }, () => {
    const g = group();
    add(new RoundedBoxGeometry(4.2, 0.9, 1.7, 4, 0.25), teal, g).position.y = 0.75;
    return g;
  });

  // ---- 線（位置が変わったら作り直し、伸び縮みは描く長さで見せる） ----
  interface Line {
    mesh: Mesh<TubeGeometry, MeshLambertMaterial>;
    curve: CatmullRomCurve3;
    ends: Mesh[];
  }
  const plug = new CylinderGeometry(0.3, 0.3, 0.5, 20);
  const makeLine = (material: MeshLambertMaterial): Line => {
    const curve = new CatmullRomCurve3([new Vector3(), new Vector3(1, 0, 0)]);
    const g = group();
    const mesh = new Mesh(new TubeGeometry(curve, 1, 0.1, 6), material);
    mesh.castShadow = true;
    g.add(mesh);
    const ends = [0, 1].map(() => add(plug, material, g));
    return { mesh, curve, ends };
  };
  const shape = (l: Line, a: Vector3, b: Vector3, lift: number) => {
    const at = (k: number, y: number) =>
      new Vector3(a.x + (b.x - a.x) * k, y, a.z + (b.z - a.z) * (k < 0.3 ? 0 : k > 0.7 ? 1 : 0.5));
    l.curve = new CatmullRomCurve3(
      [a, at(0.16, LINE_Y + lift * 0.5), at(0.5, LINE_Y + lift), at(0.84, LINE_Y + lift * 0.5), b],
      false,
      'centripetal',
    );
    l.mesh.geometry.dispose();
    l.mesh.geometry = new TubeGeometry(l.curve, 44, 0.12, 8);
    l.ends[0]?.position.copy(a);
    l.ends[1]?.position.copy(b);
  };
  const grow = (l: Line, k: number, fromEnd = false) => {
    const count = l.mesh.geometry.index?.count ?? 0;
    const n = Math.round((count / 48) * Math.min(1, Math.max(0, k))) * 48;
    l.mesh.visible = n > 0;
    l.mesh.geometry.setDrawRange(fromEnd ? count - n : 0, n);
    l.ends.forEach((e, i) => (e.visible = (i === 0) !== fromEnd ? k > 0.02 : k > 0.98));
  };
  const each = (n: number) => Array.from({ length: n }, (_, i) => i);
  const direct = each(MAX * MAX).map(() => makeLine(rose));
  const appLines = each(MAX).map(() => makeLine(teal));
  const toolLines = each(MAX).map(() => makeLine(teal));
  const clientLines = each(MAX).map(() => makeLine(teal));

  // ---- 頼みごとの玉 ----
  const ball = add(new SphereGeometry(0.42, 24, 16), paint(s.color('orange-on-band')), group());
  let route: CatmullRomCurve3[] = [];

  let scene = 0;
  const row = each(MAX).map((i) => rowZ(i, MAX));

  let shaped = 0;
  s.onDraw(() => {
    const mcp = s.get('mcp');
    const inside = s.get('inside');
    const tilt = s.get('tilt');
    const small = 0.001;
    const side = s.narrow() ? 6.6 : 8; // 中央から左右の列までの距離
    const thick = 0.25 + 0.75 * tilt; // 真上から見ている間は薄い札、傾くと厚みが出る

    if (side !== shaped) {
      shaped = side;
      for (const i of each(MAX)) {
        const a = (x: number, z: number) => new Vector3(x, LINE_Y, z);
        for (const j of each(MAX)) {
          const l = direct[i * MAX + j];
          // 高さをばらして、立体で見ても1本ずつ別の線だと分かるようにする
          if (l)
            shape(
              l,
              a(-side + HALF, (row[i] ?? 0) + (j - 1.5) * 0.45),
              a(side - HALF, (row[j] ?? 0) + (i - 1.5) * 0.45),
              0.5 + ((i * 3 + j * 5) % 4) * 0.75,
            );
        }
        const al = appLines[i];
        const tl = toolLines[i];
        const cl = clientLines[i];
        if (al) shape(al, a(-side + HALF, row[i] ?? 0), a(-0.95, row[i] ?? 0), 0);
        if (tl) shape(tl, a(0.95, row[i] ?? 0), a(side - HALF, row[i] ?? 0), 0);
        if (cl) shape(cl, a(-side + 2.1, row[i] ?? 0), a(-0.95, row[i] ?? 0), 0);
      }
    }

    for (const i of each(MAX)) {
      const shown = 1 - inside;
      apps[i]?.position.set(-side, 0, row[i] ?? 0);
      apps[i]?.scale.set(shown || small, thick * shown || small, shown || small);
      tools[i]?.position.set(side, 0, row[i] ?? 0);
      tools[i]?.scale.set(1, thick, 1);
      const c = Math.min(1, Math.max(0, inside * 2 - 1));
      clients[i]?.position.set(-side, 0.2, row[i] ?? 0);
      clients[i]?.scale.setScalar(c || small);
      for (const j of each(MAX)) {
        const l = direct[i * MAX + j];
        if (l) grow(l, 1 - mcp * 2);
      }
      const late = mcp * 2 - 1;
      const [al, tl, cl] = [appLines[i], toolLines[i], clientLines[i]];
      if (al) grow(al, late * (1 - inside * 2));
      if (tl) grow(tl, late, true);
      if (cl) grow(cl, inside * 2 - 1);
    }
    hub.scale.set(1, thick * mcp || small, (MAX * ROW - 0.5) * (mcp || small));
    const deep = MAX * ROW + 0.4;
    const open = Math.min(1, inside * 2);
    tray.position.set(-side, 0, 0);
    tray.visible = open > 0.01;
    tray.scale.setScalar(open || small);
    base.scale.z = deep;
    base.position.y = 0.15;
    walls.forEach((w, i) => {
      const long = i < 2;
      w.scale.set(long ? 0.25 : 6.4, 0.9, long ? deep : 0.25);
      w.position.set(long ? (i ? 3.1 : -3.1) : 0, 0.45, long ? 0 : (i === 2 ? 1 : -1) * (deep / 2));
    });

    const p = s.get('ball');
    ball.visible = p > 0 && p < 1 && route.length > 0;
    if (ball.visible) {
      const q = p < 0.5 ? p * 2 : 2 - p * 2; // 行って、返ってくる
      const n = Math.min(route.length - 1, Math.floor(q * route.length));
      ball.position.copy(route[n]?.getPointAt(Math.min(1, q * route.length - n)) ?? ball.position);
      ball.position.y += 0.15;
    }

    s.look(
      { x: 0, z: 0, width: s.narrow() ? 21.8 : 25, depth: MAX * ROW + (inside > 0.5 ? 4.6 : 3) },
      tilt,
    );
    labels.app.forEach((el, i) => s.pin(el, -side, 1.1 * thick, row[i] ?? 0, 1 - inside * 2));
    labels.tool.forEach((el, i) => s.pin(el, side, 1.8 * thick, row[i] ?? 0));
    labels.client.forEach((el, i) =>
      s.pin(el, -side, 1.45, row[i] ?? 0, Math.max(0, inside * 2 - 1)),
    );
    s.pin(labels.hub, 0, 1.35 * thick, 0, Math.max(0, mcp * 2 - 1));
    const back = -(deep / 2) - 1;
    s.pin(labels.host, -side + 0.7, 0.9, back, Math.max(0, inside * 2 - 1));
    s.pin(labels.server, side, 1.6, back, Math.max(0, inside * 2 - 1));
  });

  return {
    still: s.still,
    settle: 2600,
    pace: PACE,
    rest: 0,
    beats: () => 3,
    show: (next) => {
      scene = next;
      s.set('ball', 0);
      s.to('mcp', scene > 0 ? 1 : 0, 1500);
      s.to('inside', scene === 2 ? 1 : 0, 1300);
      tell(
        scene === 2
          ? { what: 'クライアント', total: MAX, unit: '＝ 道具の数' }
          : {
              what: '作るつなぎ',
              total: joints(MAX, MAX, scene > 0),
              unit: `${MAX} ${scene > 0 ? '＋' : '×'} ${MAX}`,
              bad: scene === 0,
            },
      );
    },
    rise: () => s.to('tilt', 1, 1700, 350),
    /** アプリから道具へ、頼みごとが行って返る */
    beat: (n) => {
      const app = n % MAX;
      const tool = (n * 2 + 1) % MAX;
      const pick = (...l: (Line | undefined)[]) => l.flatMap((x) => (x ? [x.curve] : []));
      const from = scene === 2 ? tool : app;
      const middle = new CatmullRomCurve3([
        new Vector3(0, 1.5, rowZ(from, MAX)),
        new Vector3(0, 1.5, rowZ(tool, MAX) + 0.01),
      ]);
      route =
        scene === 0
          ? pick(direct[app * MAX + tool])
          : [
              ...pick(scene === 2 ? clientLines[tool] : appLines[app]),
              middle,
              ...pick(toolLines[tool]),
            ];
      s.set('ball', 0);
      s.to('ball', 1, PACE - 200);
    },
  };
};
