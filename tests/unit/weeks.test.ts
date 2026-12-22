import { describe, expect, it } from 'vitest';
import { termOf } from '../../src/lib/terms';
import { groupByWeek } from '../../src/lib/weeks';

const on = (d: string) => ({ publishedAt: new Date(`${d}T09:00:00+09:00`) });

describe('groupByWeek（バックナンバーの週）', () => {
  it('月曜から日曜までを 1 週とし、新しい週から並べる', () => {
    const weeks = groupByWeek([on('2026-12-14'), on('2026-12-20'), on('2026-12-21')]);
    expect(weeks.map((w) => [w.from, w.to, w.items.length, w.before])).toEqual([
      ['2026-12-21', '2026-12-27', 1, 2],
      ['2026-12-14', '2026-12-20', 2, 0],
    ]);
  });
});

describe('termOf', () => {
  it('題を、言葉と意味に分ける', () => {
    expect(termOf('MCP とは：外部をつなぐ共通規格')).toEqual({
      word: 'MCP',
      meaning: '外部をつなぐ共通規格',
    });
    expect(termOf('トークンとは：数える単位').word).toBe('トークン');
  });
});
