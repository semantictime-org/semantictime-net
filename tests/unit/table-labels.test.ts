import { describe, expect, test } from 'vitest';
import { labelTableCells } from '../../src/lib/table-labels';

const table = (head: readonly string[], rows: readonly (readonly string[])[]): string =>
  `<thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>` +
  `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>`;

const labelsOf = (html: string): readonly (string | undefined)[] =>
  [...html.matchAll(/<td(?:\s+data-label="([^"]*)")?[^>]*>/g)].map((m) => m[1]);

describe('表のセルに列の見出しを付ける（狭い画面で行ごとのカードに組み替えるため）', () => {
  test('各セルに、同じ列の見出しの文字を付ける', () => {
    const html = labelTableCells(
      table(
        ['症状', '見るところ'],
        [
          ['a', 'b'],
          ['c', 'd'],
        ],
      ),
    );
    expect(labelsOf(html)).toEqual(['症状', '見るところ', '症状', '見るところ']);
  });

  test('見出しの中のタグは外して文字だけにする', () => {
    const html = labelTableCells(
      table(['<code>matcher</code>', '<strong>意味</strong>'], [['a', 'b']]),
    );
    expect(labelsOf(html)).toEqual(['matcher', '意味']);
  });

  test('前後の空白は落とす', () => {
    expect(labelsOf(labelTableCells(table(['  日付 \n'], [['a']])))).toEqual(['日付']);
  });

  test('見出しの " は属性の中で壊れないようにする', () => {
    const html = labelTableCells(table(['"引用"'], [['a']]));
    expect(html).toContain('<td data-label="&quot;引用&quot;">');
  });

  test('見出しが空の列には付けない', () => {
    expect(labelsOf(labelTableCells(table(['', 'MCP'], [['a', 'b']])))).toEqual([undefined, 'MCP']);
  });

  test('見出しより多いセルには付けない', () => {
    expect(labelsOf(labelTableCells(table(['一'], [['a', 'b']])))).toEqual(['一', undefined]);
  });

  test('セルの属性（揃えなど）は残す', () => {
    const html = labelTableCells(
      '<thead><tr><th>数</th></tr></thead><tbody><tr><td style="text-align:right">1</td></tr></tbody>',
    );
    expect(html).toContain('<td data-label="数" style="text-align:right">');
  });

  test('見出しのない表はそのまま返す', () => {
    const html = '<tbody><tr><td>a</td></tr></tbody>';
    expect(labelTableCells(html)).toBe(html);
  });
});
