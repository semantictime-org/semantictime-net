import { describe, expect, it } from 'vitest';
import { isoView } from '../../src/lib/iso';
import { CARS, GATE, LETTER, PERIOD, STILL, trainAt } from '../../src/lib/token-train';

const width = (i: number) => (CARS[i] ?? '').length * LETTER;

describe('trainAt（文章の列車がトークンに切り離される）', () => {
  it('門の手前では、すき間なくつながっている', () => {
    const { cars, count } = trainAt(0);
    expect(count).toBe(0);
    cars.slice(1).forEach((c, i) => expect(c.x).toBeCloseTo((cars[i]?.x ?? 0) + width(i)));
    expect(cars.every((c) => c.cut === 0)).toBe(true);
  });

  it('数は増えるだけで、くぐり終えると車両の数になる', () => {
    const counts = Array.from({ length: 80 }, (_, k) => trainAt((k / 80) * STILL).count);
    expect(counts).toEqual(counts.toSorted((a, b) => a - b));
    expect(trainAt(STILL).count).toBe(CARS.length);
  });

  it('止めた絵では、どの車両も門を過ぎて、間があいている', () => {
    const { cars } = trainAt(STILL);
    expect(cars.every((c, i) => c.cut === 1 && c.x + width(i) < GATE)).toBe(true);
    cars.slice(1).forEach((c, i) => expect(c.x).toBeGreaterThan((cars[i]?.x ?? 0) + width(i) + 10));
  });

  it('1 周の終わりには、画面の左へ出ている', () => {
    expect(Math.max(...trainAt(PERIOD).cars.map((c) => c.x))).toBeLessThan(0);
  });
});

describe('isoView', () => {
  it('横の面は、手前を向いているほうを描く', () => {
    const down = isoView([1, 0.5], [-1, 0.5], [0, 0]).box(0, 0, 0, 10, 10, 10);
    const up = isoView([1, -0.5], [1, 0.5], [0, 0]).box(0, 0, 0, 10, 10, 10);
    expect(down.side.startsWith('M10 -5')).toBe(true);
    expect(up.side.startsWith('M0 -10')).toBe(true);
  });
});
