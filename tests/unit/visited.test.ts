import { describe, expect, test } from 'vitest';
import { addVisited, parseVisited, serializeVisited, VISITED_MAX } from '../../src/lib/visited';

describe('読んだ駅（localStorage の値）', () => {
  test('壊れた値・知らない形は空として扱い、パスでない値は捨てる', () => {
    expect(parseVisited(null)).toEqual([]);
    expect(parseVisited('{"a":1}')).toEqual([]);
    expect(parseVisited('/a/ 3 https://x/ /b/ /<script>/')).toEqual(['/a/', '/b/']);
  });
  test('書いて読み戻すと同じ', () => {
    expect(parseVisited(serializeVisited(['/a/b/', '/c/']))).toEqual(['/a/b/', '/c/']);
  });
  test('同じパスは 1 つにまとめて末尾へ。上限を超えたら古いものから消す', () => {
    expect(addVisited(['/a/', '/b/'], '/a/')).toEqual(['/b/', '/a/']);
    const many = Array.from({ length: VISITED_MAX }, (_, i) => `/p${i}/`);
    const next = addVisited(many, '/new/');
    expect(next).toHaveLength(VISITED_MAX);
    expect(next[0]).toBe('/p1/');
    expect(next.at(-1)).toBe('/new/');
  });
});
