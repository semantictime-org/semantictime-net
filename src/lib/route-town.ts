// ホームの冒頭の街（components/home/route-town.ts）の置き場所の計算。描画の部品（three）に頼らない。
/** 駅の間隔・段の高さ・街の奥行き方向の線路の幅 */
export const STEP = 6;
export const RISE = 3.4;
const LANE_MAX = 3.6;
const LANES_DEPTH = 7.2;
// 駅が少ない段でも、段の名前と説明が隣に重ならない最小の幅（駅 2 つ分）
const MIN_SLOTS = 2;

export interface TownStop {
  /** 段（0 = 初級） */
  readonly zone: number;
  /** 線路（製品の順） */
  readonly lane: number;
}
export interface TownPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}
export interface TownLayout {
  /** 段ごとの左端と幅 */
  readonly zones: readonly { readonly left: number; readonly width: number }[];
  readonly stops: readonly TownPoint[];
  /** 線路が通る点（左の画面の外から、最後の駅まで） */
  readonly path: readonly TownPoint[];
  readonly width: number;
}

/** 横は読む順、奥行きは製品の線路、高さはレベルの段 */
export const layoutTown = (
  stops: readonly TownStop[],
  zoneCount: number,
  laneCount: number,
): TownLayout => {
  const counts = Array.from(
    { length: zoneCount },
    (_, i) => stops.filter((s) => s.zone === i).length,
  );
  const slots = counts.map((n) => Math.max(n, MIN_SLOTS));
  const width = slots.reduce((a, b) => a + b, 0) * STEP;
  const zones = slots.map((n, i) => ({
    left: slots.slice(0, i).reduce((a, b) => a + b, 0) * STEP - width / 2,
    width: n * STEP,
  }));
  const gap = laneCount > 1 ? Math.min(LANE_MAX, LANES_DEPTH / (laneCount - 1)) : 0;
  const placed = stops.map((s, n) => {
    const nth = stops.slice(0, n).filter((o) => o.zone === s.zone).length;
    const pad = ((slots[s.zone] ?? MIN_SLOTS) - (counts[s.zone] ?? 0)) / 2;
    return {
      x: (zones[s.zone]?.left ?? 0) + (pad + nth + 0.5) * STEP,
      y: s.zone * RISE,
      z: (s.lane - (laneCount - 1) / 2) * gap,
    };
  });
  const first = placed[0] ?? { x: 0, y: 0, z: 0 };
  const path: TownPoint[] = [
    { ...first, x: first.x - 60 },
    { ...first, x: first.x - 5 },
  ];
  placed.forEach((p, i) => {
    const prev = placed[i - 1];
    if (prev && prev.y !== p.y) {
      // 次の段の壁に当たる前に、その段の高さまで上がる
      const wall = zones[stops[i]?.zone ?? 0]?.left ?? 0;
      path.push(
        { x: prev.x + (wall - prev.x) * 0.2, y: prev.y + 0.1, z: prev.z },
        { x: wall - 0.2, y: p.y + 0.02, z: prev.z + (p.z - prev.z) * 0.6 },
      );
    }
    path.push(p);
  });
  return { zones, stops: placed, path, width };
};

/** 横の位置から、段の番号 */
export const zoneAt = (layout: TownLayout, x: number): number =>
  Math.max(
    0,
    layout.zones.findLastIndex((z) => x >= z.left),
  );
