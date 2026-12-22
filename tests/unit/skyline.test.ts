import { describe, expect, it } from 'vitest';
import { MAX_TOWERS, skyline, WIDTH } from '../../src/lib/skyline';

describe('夜の街並み', () => {
  it('記事 1 本につき 1 棟を建て、上限を超えたら上限まで', () => {
    expect(skyline(0).towers).toHaveLength(0);
    expect(skyline(7).towers).toHaveLength(7);
    expect(skyline(200).towers).toHaveLength(MAX_TOWERS);
  });

  it('何棟でも、左から順に、絵の中に収まる', () => {
    for (const n of [1, 7, MAX_TOWERS]) {
      const xs = skyline(n).towers.map((t) => t.x);
      expect(xs).toEqual([...xs].sort((a, b) => a - b));
      expect(Math.min(...xs)).toBeGreaterThan(0);
      expect(Math.max(...xs)).toBeLessThan(WIDTH - 10);
    }
  });

  it('同じ数なら、いつも同じ形になる', () => {
    expect(skyline(5)).toEqual(skyline(5));
  });
});
