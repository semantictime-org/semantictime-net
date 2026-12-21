import { describe, expect, test } from 'vitest';
import { deskAt, loopAt } from '../../src/lib/explainers';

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

describe('loopAt（エージェントの輪）', () => {
  const nodes = ['考える', 'ツールを使う', '結果を見る'];
  const labels = ['考える', 'ツールを使う', '結果を見る', '考える', 'ツールを使う', '報告する'];

  test('最初の手は1周目の「考える」', () => {
    expect(loopAt(labels, nodes, 0)).toEqual({ node: 0, round: 1, done: false });
  });

  test('「考える」に戻ると周が増える', () => {
    expect(loopAt(labels, nodes, 3)).toEqual({ node: 0, round: 2, done: false });
    expect(loopAt(labels, nodes, 4)).toEqual({ node: 1, round: 2, done: false });
  });

  test('輪にない手（報告する）で終わる', () => {
    expect(loopAt(labels, nodes, 5)).toEqual({ node: -1, round: 2, done: true });
  });
});
