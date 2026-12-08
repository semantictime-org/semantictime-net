import { describe, expect, test } from 'vitest';
import {
  parseMarks,
  progressText,
  rowKey,
  serializeMarks,
  withMark,
} from '../../src/lib/read-marks';

describe('read-marks（「対応が必要な人」の確認の印）', () => {
  test('行の鍵は、空白をまとめた1つ目のセルの文字', () => {
    expect(rowKey('  Claude API で\n  `x` を指定している ')).toBe(
      'Claude API で `x` を指定している',
    );
  });

  test('保存した文字列と印の一覧を行き来できる。空や未保存なら印なし', () => {
    expect(parseMarks(serializeMarks(['a', 'b']))).toEqual(['a', 'b']);
    expect(parseMarks(null)).toEqual([]);
    expect(parseMarks('')).toEqual([]);
  });

  test('印を付けても外しても、元の一覧は変えない。同じ印は重ねない', () => {
    const marks = ['a'];
    expect(withMark(marks, 'b', true)).toEqual(['a', 'b']);
    expect(withMark(marks, 'a', true)).toEqual(['a']);
    expect(withMark(marks, 'a', false)).toEqual([]);
    expect(marks).toEqual(['a']);
  });

  test('進み具合は「全件中 何件」で、全部済んだらそう言う', () => {
    expect(progressText(0, 17)).toBe('17 件中 0 件を確認済み');
    expect(progressText(5, 17)).toBe('17 件中 5 件を確認済み');
    expect(progressText(17, 17)).toBe('17 件すべて確認済み');
  });
});
