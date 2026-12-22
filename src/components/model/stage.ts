// 記事の「触れる模型」の土台。真上から見た平らな図として始まり、カメラが傾くと起き上がる。
// 動くのは押したときと触ったときだけで、動き終わったら描くのを止める。文字は HTML を重ねる。
import {
  DirectionalLight,
  HemisphereLight,
  Group,
  Mesh,
  MeshLambertMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
} from 'three';

const ease = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);

export interface View {
  x: number;
  z: number;
  /** 画面の横に入れる幅 */
  width: number;
  /** 画面の縦に入れる、床の奥行き */
  depth: number;
}

/** 模型の上に大きく見せる数 */
export interface Score {
  what: string;
  total: number;
  unit: string;
  /** 困った状態の数（赤で見せる） */
  bad?: boolean;
}

/** 模型1つの決まり。場面を show で組み、beat を順に呼ぶと場面の中の動きが進む */
export interface Model {
  still: boolean;
  /** 場面を組んでから最初の動きまで・動きの間隔・最後の動きのあとに足す時間（ミリ秒） */
  settle: number;
  pace: number;
  rest: number;
  beats: (scene: number) => number;
  show: (scene: number) => void;
  beat: (n: number) => void;
  /** 平らな図から起き上がる */
  rise: () => void;
}

export type Start = (
  root: HTMLElement,
  canvas: HTMLCanvasElement,
  tell: (score: Score) => void,
) => Model;

interface Tween {
  from: number;
  to: number;
  start: number;
  time: number;
}

export const createStage = (root: HTMLElement, canvas: HTMLCanvasElement) => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
    failIfMajorPerformanceCaveat: true,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const camera = new PerspectiveCamera(20, 2, 1, 400);
  scene.add(new HemisphereLight('#ffffff', '#c9d2ea', 2.1));
  const sun = new DirectionalLight('#ffffff', 1.9);
  sun.position.set(-14, 30, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 18, bottom: -18, far: 80 });
  scene.add(sun);
  const floor = new Mesh(
    new PlaneGeometry(200, 200),
    new ShadowMaterial({ color: '#26345e', opacity: 0.16 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // ---- 値の動き（名前をつけた数を、目標まで滑らかに動かす） ----
  const tweens = new Map<string, Tween>();
  let now = performance.now();
  const get = (name: string): number => {
    const w = tweens.get(name);
    if (!w) return 0;
    const k = Math.min(1, Math.max(0, (now - w.start) / w.time));
    return w.from + (w.to - w.from) * ease(k);
  };
  const to = (name: string, value: number, time = 900, delay = 0) => {
    const current = get(name);
    if (tweens.has(name) && tweens.get(name)?.to === value) return;
    tweens.set(name, {
      from: current,
      to: value,
      start: performance.now() + delay,
      time: still ? 1 : time,
    });
    wake();
  };
  const set = (name: string, value: number) =>
    tweens.set(name, { from: value, to: value, start: 0, time: 1 });

  // ---- カメラ ----
  let W = 1;
  let H = 1;
  let turn = 0;
  const v = new Vector3();
  const TOP = 58; // 上に重ねる数字の分だけ、模型を下げて置く
  const look = (view: View, tilt: number) => {
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const up = ((90 - 46 * tilt) * Math.PI) / 180;
    // 横幅と、傾けたときの奥行きの、どちらも入る距離まで離れる
    const dist =
      (Math.max((view.width * (H - TOP)) / W, view.depth * Math.sin(up) + 2.8 * tilt) / 2 / tan) *
      (H / (H - TOP));
    const side = (-0.16 + turn) * tilt;
    camera.position.set(
      view.x + Math.sin(side) * Math.cos(up) * dist,
      Math.sin(up) * dist,
      view.z + Math.cos(side) * Math.cos(up) * dist + 0.001,
    );
    camera.lookAt(view.x, 0.4 * tilt, view.z);
    camera.updateMatrixWorld();
  };
  /** 文字を立体の点に重ねる。shown は 0〜1 の濃さ */
  const pin = (el: HTMLElement, x: number, y: number, z: number, shown = 1) => {
    v.set(x, y, z).project(camera);
    el.style.transform = `translate(${((v.x + 1) * W * 0.5).toFixed(1)}px, ${((1 - v.y) * H * 0.5).toFixed(1)}px) translate(-50%, -50%)`;
    el.style.opacity = shown.toFixed(2);
    el.style.visibility = shown < 0.05 ? 'hidden' : 'visible';
  };

  // ---- 部品 ----
  const labels = root.querySelector<HTMLElement>('[data-labels]');
  /** 立体に重ねる文字（on-color：濃い面の上、tag：札、big：大きく） */
  const label = (text: string, look = '') => {
    const el = document.createElement('b');
    el.className = look;
    el.textContent = text;
    labels?.append(el);
    return el;
  };
  const paint = (hex: string) => new MeshLambertMaterial({ color: hex });
  const group = () => {
    const g = new Group();
    scene.add(g);
    return g;
  };
  const add = (geometry: BufferGeometry, material: MeshLambertMaterial, parent: Group) => {
    const m = new Mesh(geometry, material);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // ---- 描く（動いている間だけ） ----
  let draw = () => {};
  let running = false;
  const moving = () => [...tweens.values()].some((w) => now < w.start + w.time);
  const frame = () => {
    now = performance.now();
    draw();
    renderer.render(scene, camera);
    if (moving()) requestAnimationFrame(frame);
    else running = false;
  };
  const wake = () => {
    if (running) return;
    running = true;
    requestAnimationFrame(frame);
  };
  const resize = () => {
    W = canvas.clientWidth || 1;
    H = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.setViewOffset(W, H, 0, -TOP / 2, W, H);
    camera.updateProjectionMatrix();
    wake();
  };
  new ResizeObserver(resize).observe(canvas);

  // ---- 横になぞると、模型を少し回して見られる（縦はページの送り） ----
  let drag: { x: number; turn: number } | undefined;
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    drag = { x: e.clientX, turn };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    turn = Math.min(1, Math.max(-0.5, drag.turn - ((e.clientX - drag.x) / W) * 1.8));
    wake();
  });
  const drop = () => (drag = undefined);
  canvas.addEventListener('pointerup', drop);
  canvas.addEventListener('pointercancel', drop);

  const css = getComputedStyle(root);
  return {
    scene,
    still,
    to,
    set,
    get,
    look,
    pin,
    wake,
    label,
    paint,
    group,
    add,
    narrow: () => W < 520,
    color: (name: string) => css.getPropertyValue(`--color-${name}`).trim(),
    onDraw: (f: () => void) => {
      draw = f;
      resize();
    },
  };
};
