import { describe, expect, test } from 'vitest';
import { iconSvg, parseIcons, withItemIcons } from '../../src/lib/icons';

describe('iconSvg', () => {
  test('Lucide の形を、読み上げから隠した SVG にする', () => {
    const svg = iconSvg('clock');
    expect(svg).toMatch(/^<svg /);
    expect(svg).toContain('aria-hidden="true"');
    expect(svg).toContain('stroke="currentColor"');
    expect(svg).toContain('<circle cx="12" cy="12" r="10"/>');
  });
});

describe('parseIcons', () => {
  test('カンマで区切った名前を、前後の空白を除いて順に返す', () => {
    expect(parseIcons('clock, package')).toEqual(['clock', 'package']);
  });

  test('空のときは空の配列を返す', () => {
    expect(parseIcons(undefined)).toEqual([]);
    expect(parseIcons('')).toEqual([]);
  });

  test('知らない名前があれば、名前を挙げてビルドを止める', () => {
    expect(() => parseIcons('clock, nope')).toThrow('nope');
  });
});

describe('withItemIcons', () => {
  const list = '<ol><li>頼む</li><li class="x">書き換える</li><li>整形</li></ol>';

  test('項目の先頭に、順にアイコンを入れる', () => {
    const html = withItemIcons(list, ['clock', 'package']);
    const items = html.split('<li').slice(1);
    expect(items[0]).toContain('<span class="item-icon"><svg ');
    expect(items[1]).toMatch(/^ class="x"><span class="item-icon">/);
    expect(items[2]).not.toContain('item-icon');
  });

  test('アイコンを1つだけ渡すと、すべての項目に同じアイコンを入れる', () => {
    const html = withItemIcons(list, ['check']);
    expect(html.match(/item-icon/g)).toHaveLength(3);
  });

  test('アイコンがなければ、そのまま返す', () => {
    expect(withItemIcons(list, [])).toBe(list);
  });
});
