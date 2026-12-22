import { describe, expect, test } from 'vitest';
import { layoutTown, RISE, STEP, zoneAt, type TownStop } from '../../src/lib/route-town';

const stops: readonly TownStop[] = [
  { zone: 0, lane: 0 },
  { zone: 0, lane: 2 },
  { zone: 0, lane: 1 },
  { zone: 1, lane: 2 },
  { zone: 2, lane: 0 },
];

describe('学びの街の置き場所', () => {
  const town = layoutTown(stops, 3, 3);

  test('駅は読む順に左から右へ並び、段が上がるほど高い', () => {
    const xs = town.stops.map((s) => s.x);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    expect(town.stops.map((s) => s.y)).toEqual([0, 0, 0, RISE, 2 * RISE]);
  });

  test('駅が 1 つか 0 の段も、駅 2 つ分の幅を取る', () => {
    expect(town.zones.map((z) => z.width)).toEqual([3 * STEP, 2 * STEP, 2 * STEP]);
    expect(layoutTown([{ zone: 0, lane: 0 }], 3, 1).zones[2]?.width).toBe(2 * STEP);
  });

  test('線路は、次の段の壁に着く前にその段の高さまで上がる', () => {
    for (const zone of [1, 2]) {
      const wall = town.zones[zone]?.left ?? 0;
      const before = town.path.filter((p) => p.x < wall).at(-1);
      expect(before?.y).toBeGreaterThanOrEqual(zone * RISE);
    }
  });

  test('横の位置から段が分かる（左の外は初級）', () => {
    expect(zoneAt(town, -999)).toBe(0);
    expect(town.stops.map((s) => zoneAt(town, s.x))).toEqual([0, 0, 0, 1, 2]);
  });

  test('線路が 1 本でも、線路がたくさんあっても、奥行きに収まる', () => {
    expect(layoutTown([{ zone: 0, lane: 0 }], 3, 1).stops[0]?.z).toBe(0);
    const deep = layoutTown(
      [
        { zone: 0, lane: 0 },
        { zone: 0, lane: 8 },
      ],
      3,
      9,
    );
    expect(deep.stops.map((s) => s.z)).toEqual([-3.6, 3.6]);
  });
});
