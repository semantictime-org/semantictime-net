import { describe, expect, test } from 'vitest';
import {
  changeKind,
  parsePicks,
  serializePicks,
  splitCode,
  togglePick,
} from '../../src/lib/news-cards';

describe('ニュースのカード', () => {
  test('終わった・破壊的な変更は注意の三角、新機能はきらめき', () => {
    expect(changeKind('removal', true)).toEqual({ label: '終わった', icon: 'triangle-alert' });
    expect(changeKind('deprecation', false)).toEqual({ label: '終わる', icon: 'triangle-alert' });
    expect(changeKind('change', true).icon).toBe('triangle-alert');
    expect(changeKind('feature', false)).toEqual({ label: '新しく', icon: 'sparkles' });
    expect(changeKind('change', false)).toEqual({ label: '変わった', icon: 'refresh-cw' });
  });

  test('保存した製品を読み戻す。壊れた値は何も選んでいないとみなす', () => {
    expect(parsePicks(serializePicks(['claude-code', 'codex']))).toEqual(['claude-code', 'codex']);
    expect(parsePicks(null)).toEqual([]);
    expect(parsePicks('')).toEqual([]);
    expect(parsePicks('codex <b> Claude')).toEqual(['codex']);
  });

  test('製品を選ぶ・外す', () => {
    expect(togglePick([], 'codex')).toEqual(['codex']);
    expect(togglePick(['codex', 'claude-code'], 'codex')).toEqual(['claude-code']);
  });

  test('action の `…` をコードの切れにする', () => {
    expect(splitCode('`speed` を外します')).toEqual([
      { text: 'speed', code: true },
      { text: ' を外します', code: false },
    ]);
    expect(splitCode('そのまま')).toEqual([{ text: 'そのまま', code: false }]);
  });
});
