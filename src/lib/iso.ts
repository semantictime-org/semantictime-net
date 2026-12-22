// 斜めから見下ろした立体を SVG の線で描くための計算（一覧の街区と、記事の冒頭の場面）。純粋関数。
// x は横、y は手前、z は上。u と v は、x と y が 1 進んだときの画面の上の動き。
export type Pair = readonly [number, number];

export interface Faces {
  readonly top: string;
  /** 手前の面（x と z の面） */
  readonly front: string;
  /** 横の面（y と z の面） */
  readonly side: string;
}

const r = (n: number) => Math.round(n * 100) / 100;
const poly = (points: readonly Pair[]) =>
  `M${points.map(([x, y]) => `${r(x)} ${r(y)}`).join('L')}z`;

export const isoView = (u: Pair, v: Pair, origin: Pair) => {
  const at = (x: number, y: number, z = 0): Pair => [
    origin[0] + x * u[0] + y * v[0],
    origin[1] + x * u[1] + y * v[1] - z,
  ];
  const matrix = (a: Pair, b: Pair, [x, y]: Pair) =>
    `matrix(${[a[0], a[1], b[0], b[1], x, y].map(r).join(' ')})`;
  return {
    at,
    /** 立体の中の動きを、画面の上の動きにする */
    shift: (x: number, y: number, z = 0) =>
      `translate(${r(x * u[0] + y * v[0])} ${r(x * u[1] + y * v[1] - z)})`,
    /** 床に置いた四角 */
    floor: (x: number, y: number, w: number, d: number, z = 0) =>
      poly([at(x, y, z), at(x + w, y, z), at(x + w, y + d, z), at(x, y + d, z)]),
    box: (x: number, y: number, z: number, w: number, d: number, h: number): Faces => {
      // 横の面は、手前を向いているほう（x が進むと画面の下へ行くなら x の大きいほう）
      const sx = u[1] > 0 ? x + w : x;
      return {
        top: poly([
          at(x, y, z + h),
          at(x + w, y, z + h),
          at(x + w, y + d, z + h),
          at(x, y + d, z + h),
        ]),
        front: poly([
          at(x, y + d, z + h),
          at(x + w, y + d, z + h),
          at(x + w, y + d, z),
          at(x, y + d, z),
        ]),
        side: poly([at(sx, y, z + h), at(sx, y + d, z + h), at(sx, y + d, z), at(sx, y, z)]),
      };
    },
    /** 面の左上を原点にして、その面の上に字や絵を描くための変形 */
    onFront: (x: number, y: number, z: number) => matrix(u, [0, 1], at(x, y, z)),
    onSide: (x: number, y: number, z: number) => matrix([-v[0], -v[1]], [0, 1], at(x, y, z)),
    onTop: (x: number, y: number, z: number) => matrix(u, v, at(x, y, z)),
  };
};

/** 0〜1 に収めて、始めと終わりをなめらかにする */
export const smooth = (from: number, to: number, t: number): number => {
  const k = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return k * k * (3 - 2 * k);
};
