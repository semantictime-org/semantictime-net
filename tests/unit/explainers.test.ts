import { describe, expect, test } from 'vitest';
import { deskAt, ringAt, tidied, tokenOf } from '../../src/lib/explainers';

describe('deskAt（コンテキストウィンドウの机）', () => {
  const sizes = [1, 3, 2, 2, 2, 2];

  test('広さに収まるうちは、載せた順にすべて残る', () => {
    expect(deskAt(sizes, 10, 1, 5)).toEqual({ onDesk: [0, 1, 2, 3, 4], fallen: [], used: 10 });
  });

  test('広さを超えると、指示を除いた一番古いものから落ちる', () => {
    expect(deskAt(sizes, 10, 1, 6)).toEqual({ onDesk: [0, 2, 3, 4, 5], fallen: [1], used: 9 });
  });

  test('1つ落としても足りなければ、次に古いものも落とす', () => {
    expect(deskAt([1, 1, 1, 4], 5, 1, 4)).toEqual({ onDesk: [0, 3], fallen: [1, 2], used: 5 });
  });

  test('落とせるものがなければ、超えたまま残す（いま載せたものは落とさない）', () => {
    expect(deskAt([2, 9], 5, 1, 2)).toEqual({ onDesk: [0, 1], fallen: [], used: 11 });
  });

  test('0 個なら空', () => {
    expect(deskAt(sizes, 10, 1, 0)).toEqual({ onDesk: [], fallen: [], used: 0 });
  });
});

describe('ringAt（エージェントの環状線）', () => {
  test('左奥 → 右奥 → 手前の順に回り、1周で元に戻る', () => {
    const [a, b, c, d] = [0, 1 / 3, 2 / 3, 1].map((k) => ringAt(k, 2));
    expect(a?.x).toBeLessThan(0);
    expect(b?.x).toBeGreaterThan(0);
    expect(c?.z).toBeCloseTo(2);
    expect(d?.x).toBeCloseTo(a?.x ?? 0);
  });

  test('車両は進む向きを向く', () => {
    const [p, q] = [ringAt(0.2, 2), ringAt(0.2001, 2)];
    const ahead = Math.atan2(-(q.z - p.z), q.x - p.x);
    expect(Math.cos(ahead - p.turn)).toBeCloseTo(1, 4);
  });
});

describe('tokenOf（トークンの区切り）', () => {
  test('文字が何番目の区切りに入るか', () => {
    const split = ['今日', 'の', '天気'];
    expect([0, 1, 2, 3, 4].map((i) => tokenOf(split, i))).toEqual([0, 0, 1, 2, 2]);
  });
});

describe('tidied（Hooks の門）', () => {
  test('指示だけだと忘れることがあり、Hooks なら必ず整う', () => {
    expect([0, 1, 2, 3].filter((i) => tidied(0, i, 'Edit'))).toHaveLength(2);
    expect([0, 1, 2, 3].filter((i) => tidied(1, i, 'Edit'))).toHaveLength(4);
  });

  test('Bash で書き換えたファイルは、matcher に合わないので整わない', () => {
    expect(tidied(2, 2, 'Bash')).toBe(false);
    expect(tidied(2, 1, 'Write')).toBe(true);
  });
});
