// 一覧のページの冒頭の夜の街並み。手前の列は 1 棟が記事 1 本（ニュースは 1 週）、奥はまわりの街。
// 奥へ行くほど右上へずらす斜めの投影で、毎回同じ形になるように種を決めた乱数を使う。純粋関数。
export const WIDTH = 640;
export const HEIGHT = 270;
/** 手前の列に並べる数の上限（新しいものを残す） */
export const MAX_TOWERS = 12;
const DX = 13; // 奥行き 1 列あたりの右へのずれ
const DY = 30; // 奥行き 1 列あたりの上へのずれ
const GROUND = HEIGHT - 34;

export interface Building {
  readonly front: string;
  readonly side: string;
  readonly roof: string;
  /** 暗い窓と、灯りのついた窓 */
  readonly dark: string;
  readonly lit: string;
  /** 手前の線路の駅の位置 */
  readonly x: number;
}

const random = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const building = (
  x: number,
  row: number,
  w: number,
  h: number,
  next: () => number,
  litRate: number,
): Building => {
  const left = Math.round(x + row * DX);
  const base = GROUND - row * DY;
  const top = base - h;
  const [ox, oy] = [9, 7]; // 屋上と側面の奥行き
  const windows: { path: string; on: boolean }[] = [];
  const cols = Math.max(2, Math.floor((w - 5) / 9));
  const gap = (w - cols * 5) / (cols + 1);
  for (let y = top + 8; y < base - 9; y += 11)
    for (let c = 0; c < cols; c += 1)
      windows.push({
        path: `M${(left + gap + c * (5 + gap)).toFixed(1)} ${y}h5v6h-5z`,
        on: next() < litRate,
      });
  const join = (on: boolean) =>
    windows
      .filter((p) => p.on === on)
      .map((p) => p.path)
      .join('');
  return {
    front: `M${left} ${top}h${w}v${h}h-${w}z`,
    side: `M${left + w} ${top}l${ox} -${oy}v${h}l-${ox} ${oy}z`,
    roof: `M${left} ${top}l${ox} -${oy}h${w}l-${ox} ${oy}z`,
    dark: join(false),
    lit: join(true),
    x: left + w / 2,
  };
};

/** heights は手前の建物の高さの割合（0〜1）。省くと、並びに変化が付く高さを自動で決める */
export const skyline = (
  count: number,
  heights: readonly number[] = [],
): { towers: readonly Building[]; town: readonly (readonly Building[])[]; y: number } => {
  const next = random(20261222);
  const n = Math.min(count, MAX_TOWERS);
  const pitch = Math.min(62, 560 / Math.max(n, 1));
  const start = WIDTH - 40 - n * pitch;
  const town = [4, 3, 2].map((row) =>
    Array.from({ length: 14 }, (_, i) =>
      building(
        i * 48 - 46 + next() * 10,
        row,
        26 + Math.round(next() * 12),
        Math.round(24 + next() * (24 + i * 4)),
        next,
        0.12,
      ),
    ),
  );
  const towers = Array.from({ length: n }, (_, i) =>
    building(
      start + i * pitch,
      0.7,
      Math.min(36, Math.round(pitch * 0.66)),
      Math.round(58 + (heights[i] ?? next()) * 62),
      next,
      0.88,
    ),
  );
  return { towers, town, y: GROUND + 10 };
};

/** フッターの上に立つ、横に長い街の影。建物の輪郭と、灯りのついた窓だけを返す */
export const HORIZON_WIDTH = 1600;
export const HORIZON_HEIGHT = 120;
export const horizon = (): { readonly walls: string; readonly lit: string } => {
  const next = random(20261223);
  // 地面。建物の隙間が足もとまで抜けて柵に見えないようにする
  let walls = `M0 ${HORIZON_HEIGHT - 14}h${HORIZON_WIDTH}v14H0z`;
  let lit = '';
  for (let x = 0; x < HORIZON_WIDTH;) {
    const w = 26 + Math.round(next() * 26);
    // 左から右へ、街が少しずつ高くなる（初級 → 上級）
    const h = Math.round(18 + (0.35 + (0.65 * x) / HORIZON_WIDTH) * next() * 92);
    const top = HORIZON_HEIGHT - h;
    walls += `M${x} ${HORIZON_HEIGHT}V${top}h${w}V${HORIZON_HEIGHT}z`;
    for (let y = top + 8; y < HORIZON_HEIGHT - 8; y += 12)
      for (let c = x + 6; c < x + w - 8; c += 10) if (next() < 0.26) lit += `M${c} ${y}h4v5h-4z`;
    x += w + (next() < 0.25 ? 6 : 0);
  }
  return { walls, lit };
};
