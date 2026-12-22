// 「学びの街」を描く。最初は真上から見た平らな路線図で、カメラが傾くと段と建物が起き上がる。
// 読んだ駅のまわりは窓に灯りがともる（記録はブラウザの中だけ。lib/visited）。画面の外では描くのを止める。
// GPU の助けがない環境では WebGLRenderer が失敗し、呼び出し側が下の路線図（RouteMap）に戻す。
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  Sprite,
  SpriteMaterial,
  Vector3,
  WebGLRenderer,
} from 'three';
import { layoutTown, RISE, zoneAt } from '../../lib/route-town';
import { parseVisited, VISITED_KEY } from '../../lib/visited';

// 夜の街の色（レベルの色と背景はデザイントークンから読む）
const LAND = ['#141a2c', '#19203a', '#1f2748'];
const WALLS = ['#26304f', '#2b3560', '#222b49', '#303a68'];
const WARM = ['#ffd68a', '#ffc15e', '#ffe7b8'];
const DARK_GLASS = '#3a4675';
const LAMP = '#ffc66b';
const FRAME_MS = 1000 / 62; // 速い画面でも 60 コマまで
const NARROW_VIEW = 24; // 狭い画面に映す街の幅
const TRIP = 26; // 電車が最初の駅から終点まで行き、消えるまでの秒数

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
// 毎回同じ街になるように、種を決めた乱数を使う
const random = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const readPaths = (): ReadonlySet<string> => {
  try {
    return new Set(parseVisited(localStorage.getItem(VISITED_KEY)));
  } catch {
    return new Set();
  }
};

const haloTexture = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    const fill = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    fill.addColorStop(0, 'rgba(255,255,255,1)');
    fill.addColorStop(0.35, 'rgba(255,255,255,.35)');
    fill.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = fill;
    g.fillRect(0, 0, 128, 128);
  }
  return new CanvasTexture(c);
};

export function start(root: HTMLElement, hero: HTMLElement) {
  const canvas = root.querySelector('canvas');
  const els = [...root.querySelectorAll<HTMLElement>('[data-stop]')];
  const zoneEls = [...root.querySelectorAll<HTMLElement>('[data-zone]')];
  if (!canvas || els.length === 0) throw new Error('街に置く駅がない');
  const css = getComputedStyle(root);
  const token = (name: string) => css.getPropertyValue(name).trim();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const level = ['teal', 'orange', 'purple'].map((c) => token(`--color-${c}-on-band`));
  const colorOf = (zone: number) => level[zone] ?? '#fff';
  const night = token('--color-band');

  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'low-power',
    failIfMajorPerformanceCaveat: true,
  });
  renderer.setClearColor(night);
  const scene = new Scene();
  const fog = new Fog(night, 70, 150);
  scene.fog = fog;
  const camera = new PerspectiveCamera(24, 2, 1, 600);
  scene.add(new HemisphereLight('#8fa4ff', '#1a2140', 1.5));
  const moon = new DirectionalLight('#b9c6ff', 1.3);
  moon.position.set(-20, 40, 30);
  scene.add(moon);

  // ---- 駅と段 ----
  const layout = layoutTown(
    els.map((el) => ({ zone: Number(el.dataset['stop']), lane: Number(el.dataset['lane']) })),
    zoneEls.length,
    Number(root.dataset['lanes']),
  );
  const stops = els.map((el, i) => {
    const p = layout.stops[i] ?? { x: 0, y: 0, z: 0 };
    return {
      el,
      zone: Number(el.dataset['stop']),
      path: el instanceof HTMLAnchorElement ? el.pathname : undefined,
      pos: new Vector3(p.x, p.y, p.z),
      read: false,
    };
  });
  const firstX = stops[0]?.pos.x ?? 0;
  const lastZone = layout.zones.length - 1;
  layout.zones.forEach(({ left, width }, i) => {
    // 左右の端の段は、広い画面でも切れないように画面の外まで延ばす
    const x0 = i === 0 ? left - 90 : left;
    const x1 = left + width + (i === lastZone ? 90 : 0);
    const block = new Mesh(
      new BoxGeometry(x1 - x0, 30, 38),
      new MeshLambertMaterial({ color: LAND[i] ?? '#1f2748' }),
    );
    block.position.set((x0 + x1) / 2, i * RISE - 15.2, -9.5);
    const lip = new Mesh(
      new BoxGeometry(x1 - x0, 0.14, 0.14),
      new MeshBasicMaterial({ color: colorOf(i) }),
    );
    lip.position.set((x0 + x1) / 2, i * RISE - 0.2, 9.55);
    scene.add(block, lip);
  });
  const signs = zoneEls.map((el, i) => ({
    el,
    pos: new Vector3((layout.zones[i]?.left ?? 0) + 1.2, i * RISE, 10.4),
  }));

  // ---- 線路 ----
  const curve = new CatmullRomCurve3(
    layout.path.map((p) => new Vector3(p.x, p.y, p.z)),
    false,
    'centripetal',
  );
  curve.arcLengthDivisions = 1500;
  const length = curve.getLength();
  const N = 1400;
  const track = Array.from({ length: N + 1 }, (_, i) => ({
    p: curve.getPointAt(i / N),
    d: curve.getTangentAt(i / N),
  }));
  const along = (x: number) => {
    const i = track.findIndex((q) => q.p.x >= x);
    return (i < 0 ? N : i) / N;
  };
  const openEnd = along(stops.findLast((s) => s.path)?.pos.x ?? firstX);
  // 次のレベルへ向かう線は、向かう先の色にする
  const headingTo = (x: number) =>
    (stops.find((s) => x <= s.pos.x + 0.2) ?? stops.at(-1))?.zone ?? 0;
  const ribbon = (half: number, y: number, glow: boolean) => {
    const sides = glow ? [-1, 0, 1] : [-1, 1];
    const position: number[] = [];
    const color: number[] = [];
    const index: number[] = [];
    track.forEach(({ p, d }, i) => {
      const flat = Math.hypot(d.x, d.z) || 1;
      const c = new Color(colorOf(headingTo(p.x)));
      const planned = i / N > openEnd;
      const power = glow ? (planned ? 0 : 0.34 * clamp(1 - Math.abs(d.y) * 3)) : planned ? 0.85 : 1;
      for (const s of sides) {
        position.push(p.x - (d.z / flat) * s * half, p.y + y, p.z + (d.x / flat) * s * half);
        const k = glow && s !== 0 ? 0 : power;
        color.push(c.r * k, c.g * k, c.b * k);
      }
      const dash = planned && Math.floor((i / N) * length * 1.1) % 2 === 0; // 予定の線は点線
      if (i === N || dash) return;
      for (let k = 0; k < sides.length - 1; k++) {
        const a = i * sides.length + k;
        index.push(a, a + 1, a + sides.length, a + 1, a + sides.length + 1, a + sides.length);
      }
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
    geometry.setIndex(index);
    const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
    if (glow) {
      material.fog = false;
      material.transparent = true;
      material.blending = AdditiveBlending;
      material.depthWrite = false;
    }
    scene.add(new Mesh(geometry, material));
    return { geometry, count: index.length };
  };
  const lines = [ribbon(0.42, 0.3, false), ribbon(2.1, 0.12, true)];
  track.forEach(({ p }, i) => {
    const base = zoneAt(layout, p.x) * RISE;
    if (i % 9 || p.y - base < 0.35) return;
    const pillar = new Mesh(
      new BoxGeometry(0.22, p.y - base + 0.2, 0.5),
      new MeshLambertMaterial({ color: '#2a3357' }),
    );
    pillar.position.set(p.x, (p.y + base) / 2, p.z);
    scene.add(pillar);
  });

  // ---- 駅の丸 ----
  const halo = haloTexture();
  const glowOf = (color: string, size: number, opacity: number) => {
    const s = new Sprite(
      new SpriteMaterial({
        map: halo,
        color,
        opacity,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    s.scale.setScalar(size);
    return s;
  };
  const marks = stops.map((s) => {
    const g = new Group();
    const ring = new Mesh(
      new CylinderGeometry(1, 1, 0.3, 40),
      new MeshBasicMaterial({ color: colorOf(s.zone) }),
    );
    const topMaterial = new MeshBasicMaterial({ color: s.path ? '#ffffff' : night });
    const top = new Mesh(new CylinderGeometry(0.66, 0.66, 0.36, 40), topMaterial);
    top.position.y = 0.02;
    const glow = glowOf(colorOf(s.zone), 4.5, s.path ? 0.45 : 0);
    g.add(ring, top, glow);
    g.position.copy(s.pos).y += 0.4;
    scene.add(g);
    return { g, topMaterial, glow };
  });

  // ---- 建物と窓 ----
  const rnd = random(20261222);
  const near = (x: number) =>
    stops.reduce(
      (best, s, i) => (Math.abs(s.pos.x - x) < Math.abs((stops[best]?.pos.x ?? 0) - x) ? i : best),
      0,
    );
  const reach = layout.width / 2 + 40;
  const blocks: {
    x: number;
    y: number;
    z: number;
    w: number;
    h: number;
    d: number;
    stop: number;
  }[] = [];
  for (let gx = -reach; gx < reach; gx += 2.7)
    for (let gz = -26; gz < 8.6; gz += 2.9) {
      const x = gx + (rnd() - 0.5) * 0.9;
      const z = gz + (rnd() - 0.5) * 0.9;
      const w = 1.3 + rnd() * 0.8;
      // 左の奥は文字の後ろになるので低くし、右へ行くほど高くする
      const tall = lerp(1.2, 6.4, clamp((x + 22) / 44));
      const h = z < -7 ? 0.9 + rnd() ** 2 * tall : 0.6 + rnd() * 1.1;
      const d = 1.3 + rnd() * 0.7;
      const keep = rnd();
      if (keep > (z < -5 ? 0.86 : 0.5)) continue;
      if (layout.zones.some((q, i) => i > 0 && Math.abs(x - q.left) < 1.4)) continue;
      if (track.some(({ p }) => Math.hypot(p.x - x, p.z - z) < (z > p.z ? 3.1 : 2.3))) continue;
      blocks.push({ x, y: zoneAt(layout, x) * RISE, z, w, h, d, stop: near(x) });
    }
  const bodies = new InstancedMesh(
    new BoxGeometry(1, 1, 1),
    new MeshLambertMaterial(),
    blocks.length,
  );
  const panes: { block: number; x: number; y: number; z: number; side: boolean; luck: number }[] =
    [];
  blocks.forEach((b, i) => {
    bodies.setColorAt(i, new Color(WALLS[Math.floor(rnd() * WALLS.length)]));
    for (let y = 0.45; y < b.h - 0.25; y += 0.62) {
      for (const c of [-1, 0, 1])
        panes.push({
          block: i,
          x: c * b.w * 0.29,
          y,
          z: b.d / 2 + 0.015,
          side: false,
          luck: rnd(),
        });
      for (const c of [-0.5, 0.5])
        panes.push({
          block: i,
          x: -b.w / 2 - 0.015,
          y,
          z: c * b.d * 0.42,
          side: true,
          luck: rnd(),
        });
    }
  });
  const windows = new InstancedMesh(
    new PlaneGeometry(0.26, 0.3),
    new MeshBasicMaterial({ side: DoubleSide }),
    panes.length,
  );
  bodies.frustumCulled = windows.frustumCulled = false; // 大きさを毎回変えるので、見えないと誤って判定させない
  scene.add(bodies, windows);
  const m = new Matrix4();
  const front = new Quaternion();
  const sideways = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);
  const v = new Vector3();
  const size = new Vector3();
  const grow = (k: number) => {
    const up = blocks.map((b) =>
      Math.max(0.02, ease(clamp(k * 1.7 - ((b.x + reach) / (2 * reach)) * 0.7))),
    );
    blocks.forEach((b, i) => {
      const h = b.h * (up[i] ?? 1);
      bodies.setMatrixAt(i, m.compose(v.set(b.x, b.y + h / 2, b.z), front, size.set(b.w, h, b.d)));
    });
    panes.forEach((p, i) => {
      const b = blocks[p.block];
      const u = up[p.block] ?? 1;
      if (b)
        windows.setMatrixAt(
          i,
          m.compose(
            v.set(b.x + p.x, b.y + p.y * u, b.z + p.z),
            p.side ? sideways : front,
            size.set(1, u, 1),
          ),
        );
    });
    bodies.instanceMatrix.needsUpdate = windows.instanceMatrix.needsUpdate = true;
  };

  // ---- 読んだ駅に灯りをともす ----
  const count = root.querySelector('[data-town-count]');
  const light = () => {
    const read = readPaths();
    stops.forEach((s, i) => {
      s.read = s.path !== undefined && read.has(s.path);
      s.el.classList.toggle('read', s.read);
      const mark = marks[i];
      if (!mark || s.path === undefined) return;
      mark.topMaterial.color.set(s.read ? colorOf(s.zone) : '#ffffff');
      mark.glow.material.color.set(s.read ? LAMP : colorOf(s.zone));
      mark.glow.material.opacity = s.read ? 0.6 : 0.45;
      mark.glow.scale.setScalar(s.read ? 8 : 4.5);
    });
    panes.forEach((p, i) => {
      const s = stops[blocks[p.block]?.stop ?? 0];
      const lit = p.luck < (s?.read ? 0.88 : s?.path ? 0.16 : 0.05);
      windows.setColorAt(i, new Color(lit ? WARM[i % WARM.length] : DARK_GLASS));
    });
    if (windows.instanceColor) windows.instanceColor.needsUpdate = true;
    if (count)
      count.textContent = `${stops.filter((s) => s.read).length} / ${stops.filter((s) => s.path).length}`;
  };
  light();

  // ---- 電車 ----
  const cars = [0, 1, 2].map((i) => {
    const g = new Group();
    const body = new Mesh(
      new BoxGeometry(1.7, 0.85, 0.95),
      new MeshBasicMaterial({ color: '#f4f7ff' }),
    );
    body.position.y = 0.85;
    const pane = new Mesh(
      new BoxGeometry(1.4, 0.3, 0.98),
      new MeshBasicMaterial({ color: '#ffcf70' }),
    );
    pane.position.y = 0.95;
    g.add(body, pane);
    if (i === 0) {
      const lamp = glowOf('#ffe2a0', 6, 0.9);
      lamp.position.set(1.2, 0.8, 0);
      g.add(lamp);
    }
    scene.add(g);
    return g;
  });
  const from = along(firstX);
  let trainX = firstX;
  // 最初の駅から、書いてある最後の駅まで走る。着いたら消えて、また最初の駅から（学ぶ向きにだけ進む）
  const drive = (t: number) => {
    const at = t % TRIP;
    const u = lerp(from, openEnd, ease(clamp((at / TRIP) * 1.12)));
    const size = Math.max(0.001, ease(Math.min(1, at, TRIP - at)));
    cars.forEach((c, i) => {
      const on = Math.max(0, u - (i * 1.85) / length);
      const p = curve.getPointAt(on);
      const d = curve.getTangentAt(on);
      c.position.copy(p);
      c.scale.setScalar(size);
      c.rotation.set(0, Math.atan2(-d.z, d.x), Math.asin(d.y));
      if (i === 0) trainX = p.x;
    });
  };

  // ---- カメラと、立体に重ねる文字 ----
  let W = 1;
  let H = 1;
  let narrow = false;
  const resize = () => {
    W = root.clientWidth || 1;
    H = root.clientHeight || 1;
    narrow = W <= 700;
    renderer.setPixelRatio(Math.min(devicePixelRatio, narrow ? 1.5 : 1.75));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  };
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  // 狭い画面で見ている所。指かボタンで動かしたら、電車を追うのをやめて選んだ所（chosen）に留まる
  const minX = firstX + 4;
  const maxX = Math.max(minX, (stops.at(-1)?.pos.x ?? firstX) - 10);
  let follow = minX;
  let chosen: number | undefined;
  const view = (k: number) => {
    // 広い画面は街の全体、狭い画面は電車を追う
    const wide = narrow ? NARROW_VIEW : Math.max(layout.width + 8, 41 * camera.aspect);
    const x = narrow ? follow + 3 : 0;
    const y = narrow ? 1.2 : lerp(2, 9.2, k);
    const dist = wide / camera.aspect / 2 / Math.tan((camera.fov * Math.PI) / 360);
    const up = (lerp(88, narrow ? 34 : 27, k) * Math.PI) / 180 - pointer.sy * 0.03;
    const turn = lerp(0, -0.1, k) + pointer.sx * 0.05;
    camera.position.set(
      x + Math.sin(turn) * Math.cos(up) * dist,
      y + Math.sin(up) * dist,
      Math.cos(turn) * Math.cos(up) * dist,
    );
    camera.lookAt(x, y, 0);
    camera.updateMatrixWorld();
    fog.near = dist + 6;
    fog.far = dist + 52;
  };
  const place = (el: HTMLElement, p: Vector3) => {
    v.copy(p).project(camera);
    const x = (v.x + 1) * W * 0.5;
    el.style.transform = `translate(${x.toFixed(1)}px, ${((1 - v.y) * H * 0.5).toFixed(1)}px)`;
    el.classList.toggle('end', x > W - 220);
    el.classList.toggle('begin', x < 220);
    el.style.visibility = x < 14 || x > W - 14 ? 'hidden' : 'visible';
  };

  let clock = 0;
  let last = 0;
  let grown = -1;
  const draw = () => {
    const t = still ? 11 : clock;
    const g = clamp((t - 0.9) / 2);
    if (g !== grown) grow((grown = g));
    for (const l of lines)
      l.geometry.setDrawRange(0, Math.floor((l.count / 6) * clamp(t / 1.5)) * 6);
    marks.forEach((k, i) =>
      k.g.scale.setScalar(Math.max(0.001, ease(clamp((t - 0.2 - i * 0.09) / 0.4)))),
    );
    drive(Math.max(0, t - 2.4));
    follow +=
      chosen === undefined ? (Math.max(minX, trainX) - follow) * 0.04 : (chosen - follow) * 0.16;
    pointer.sx += (pointer.x - pointer.sx) * 0.05;
    pointer.sy += (pointer.y - pointer.sy) * 0.05;
    view(ease(clamp((t - 0.7) / 1.7)));
    for (const s of stops) place(s.el, s.pos);
    for (const z of signs) place(z.el, z.pos);
    renderer.render(scene, camera);
  };
  const frame = (now: number) => {
    if (now - last < FRAME_MS) return;
    clock += Math.min(0.1, (now - last) / 1000); // 止めていた間の時間は進めない
    last = now;
    draw();
  };

  // ---- 動かす・止める ----
  const button = root.querySelector<HTMLButtonElement>('[data-town-pause]');
  let visible = true;
  let paused = still;
  const run = () => renderer.setAnimationLoop(visible && !paused ? frame : null);
  if (button && !still) {
    button.hidden = false;
    button.addEventListener('click', () => {
      paused = !paused;
      button.textContent = paused ? '動かす' : '動きを止める';
      run();
    });
    new IntersectionObserver((entries) => {
      visible = entries.at(-1)?.isIntersecting ?? true;
      run();
    }).observe(root);
    if (matchMedia('(pointer: fine)').matches)
      hero.addEventListener('pointermove', (e) => {
        pointer.x = (e.clientX / W) * 2 - 1;
        pointer.y = ((e.clientY - hero.getBoundingClientRect().top) / H) * 2 - 1;
      });
  }

  // ---- 狭い画面で、街を横に動かす（縦の動きはページの送りに残す。CSS の touch-action） ----
  const [back, next] = root.querySelectorAll<HTMLButtonElement>('[data-town-move]');
  const move = (x: number, now = false) => {
    chosen = Math.min(maxX, Math.max(minX, x));
    if (back) back.disabled = chosen <= minX;
    if (next) next.disabled = chosen >= maxX;
    if (now || paused) follow = chosen;
    if (paused) draw();
  };
  back?.addEventListener('click', () => move((chosen ?? follow) - NARROW_VIEW / 2));
  next?.addEventListener('click', () => move((chosen ?? follow) + NARROW_VIEW / 2));
  let drag: { id: number; x: number; from: number; last: number; speed: number } | undefined;
  let dragged = false;
  root.addEventListener('pointerdown', (e) => {
    dragged = false;
    if (narrow && e.isPrimary)
      drag = { id: e.pointerId, x: e.clientX, from: follow, last: e.clientX, speed: 0 };
  });
  root.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return;
    if (!dragged && Math.abs(e.clientX - drag.x) < 8) return;
    if (!dragged) root.setPointerCapture(e.pointerId);
    dragged = true;
    drag.speed = lerp(drag.speed, e.clientX - drag.last, 0.5);
    drag.last = e.clientX;
    move(drag.from - ((e.clientX - drag.x) / W) * NARROW_VIEW, true);
  });
  const drop = (e: PointerEvent) => {
    if (drag?.id !== e.pointerId) return;
    if (dragged) move(follow - ((drag.speed * 2) / W) * NARROW_VIEW); // はじいた勢いで少し進む
    drag = undefined;
  };
  root.addEventListener('pointerup', drop);
  root.addEventListener('pointercancel', drop);
  root.addEventListener('dragstart', (e) => e.preventDefault());
  // 動かし終わりに指の下の駅が開かないようにする
  root.addEventListener(
    'click',
    (e) => {
      if (dragged && e.detail > 0) e.preventDefault();
      dragged = false;
    },
    true,
  );

  resize();
  new ResizeObserver(() => {
    resize();
    draw();
  }).observe(root);
  // 記事から「戻る」で帰ってきたとき、読んだ駅の灯りを付け直す
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    light();
    draw();
  });
  draw();
}
