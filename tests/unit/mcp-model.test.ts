import { describe, expect, it } from 'vitest';
import { joints, rowZ, ROW } from '../../src/lib/mcp-model';

describe('MCP の模型', () => {
  it('共通規格がないと組み合わせの数だけ、あるとアプリと道具の数を足しただけ、つなぎを作る', () => {
    expect(joints(3, 3, false)).toBe(9);
    expect(joints(3, 3, true)).toBe(6);
    expect(joints(10, 10, false)).toBe(100);
    expect(joints(10, 10, true)).toBe(20);
  });

  it('いくつ並べても中央にそろう', () => {
    expect(rowZ(0, 1)).toBe(0);
    expect(rowZ(0, 3)).toBe(-ROW);
    expect(rowZ(0, 4) + rowZ(3, 4)).toBe(0);
  });
});
