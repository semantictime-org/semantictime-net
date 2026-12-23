import { describe, expect, test } from 'vitest';
import { addNoindexHeader } from '../../src/lib/headers';
import { buildLlmsTxt } from '../../src/lib/llms';
import { toMarkdownExport } from '../../src/lib/markdown-export';
import { parseRedirects } from '../../src/lib/redirects';
import { AI_BOTS, buildRobotsTxt } from '../../src/lib/robots';

describe('toMarkdownExport（T053 .md 版）', () => {
  const body = [
    "import Callout from '../../../src/components/mdx/Callout.astro';",
    '',
    '## 設定を書く',
    '',
    '<Callout type="warning" title="注意">',
    '  保存のたびに動く。',
    '  二行目。',
    '</Callout>',
    '',
    '<Callout>題のない注記</Callout>',
  ].join('\n');
  const md = toMarkdownExport({
    title: 'Hooks で保存のたびに整形する',
    description: '説明',
    url: 'https://semantictime.net/claude-code/hooks-format/',
    verified: '2026-11-01（Claude Code 2.1.325）',
    sources: ['https://code.claude.com/docs/en/hooks'],
    body,
  });

  test('import の行を消す', () => {
    expect(md).not.toContain('import ');
  });

  test('Callout は blockquote になる（題は太字）', () => {
    expect(md).toContain('> **注意**\n>\n> 保存のたびに動く。\n> 二行目。');
    expect(md).toContain('> 題のない注記');
    expect(md).not.toContain('<Callout');
  });

  test('図と構造の部品は、包んでいる一覧だけを残す（題と図の説明は1行にする）', () => {
    const out = toMarkdownExport({
      title: 't',
      description: 'd',
      url: 'u',
      verified: 'v',
      sources: [],
      body: [
        '<Flow icons="message-square, zap" caption="頼むと、書き換えのあとに整形が走る">',
        '',
        '1. 頼む',
        '2. 整形する',
        '',
        '</Flow>',
        '',
        '<Compare>',
        '  <Side title="共通規格がないとき" tone="bad">',
        '',
        '  - アプリごとに作る',
        '',
        '  </Side>',
        '</Compare>',
      ].join('\n'),
    });
    expect(out).toContain('図：頼むと、書き換えのあとに整形が走る\n\n1. 頼む\n2. 整形する');
    expect(out).toContain('**共通規格がないとき**\n\n- アプリごとに作る');
    expect(out).not.toMatch(/<\/?(Flow|Compare|Side)/);
  });

  test('実際の出力（Terminal）とファイル（Files・File）は、見出しの1行と中身に戻す', () => {
    const out = toMarkdownExport({
      title: 't',
      description: 'd',
      url: 'u',
      verified: 'v',
      sources: [],
      body: [
        '<Terminal prompt="フォルダーを説明して" caption="2026-12-21 に実行">',
        '小さなプロジェクトです。',
        '</Terminal>',
        '',
        '<Files>',
        '<File name="src/a.js" label="頼む前">',
        '```js',
        'const a = 1;',
        '```',
        '</File>',
        '</Files>',
      ].join('\n'),
    });
    expect(out).toContain(
      '実際の出力（2026-12-21 に実行）：\n\n> フォルダーを説明して\n\n小さなプロジェクトです。',
    );
    expect(out).toContain('**頼む前**（src/a.js）\n\n```js\nconst a = 1;\n```');
    expect(out).not.toMatch(/<\/?(Terminal|Files|File)\b/);
  });

  test('実際のやり取り（Talk）は、頼んだ文と返事に戻す', () => {
    const out = toMarkdownExport({
      title: 't',
      description: 'd',
      url: 'u',
      verified: 'v',
      sources: [],
      body: '<Talk prompt="表にして" caption="2026-12-23 に実行">\n\n| 時刻 |\n| --- |\n\n</Talk>',
    });
    expect(out).toContain('実際の返事（2026-12-23 に実行）：\n\n> 表にして\n\n| 時刻 |');
    expect(out).not.toMatch(/<\/?Talk\b/);
  });

  test('実際の画面（Screen）は、撮った日の1行と、画面の中身を書いた alt に戻す', () => {
    const out = toMarkdownExport({
      title: 't',
      description: 'd',
      url: 'u',
      verified: 'v',
      sources: [],
      body: '前の文。\n\n<Screen name="x" caption="2026-12-22 に撮影" alt="質問が6つ返ってきた画面。" />\n\n後の文。',
    });
    expect(out).toContain(
      '前の文。\n\n実際の画面（2026-12-22 に撮影）：質問が6つ返ってきた画面。\n\n後の文。',
    );
    expect(out).not.toMatch(/<Screen\b/);
  });

  test('積み重ね（Stack）と入れ子（Nest）の図も、図の説明の1行と一覧に戻す', () => {
    const out = toMarkdownExport({
      title: 't',
      description: 'd',
      url: 'u',
      verified: 'v',
      sources: [],
      body: [
        '<Stack icons="file-text" caption="机の上に積み上がる" rest="空き">',
        '',
        '- **指示** システムプロンプト',
        '',
        '</Stack>',
        '',
        '<Nest caption="外ほど広く効く">',
        '',
        '- **全体** 全部',
        '  - **一部** 一部だけ',
        '',
        '</Nest>',
      ].join('\n'),
    });
    expect(out).toContain('図：机の上に積み上がる\n\n- **指示** システムプロンプト');
    expect(out).toContain('図：外ほど広く効く\n\n- **全体** 全部\n  - **一部** 一部だけ');
    expect(out).not.toMatch(/<\/?(Stack|Nest)/);
  });

  test('読み進める記事（Story）は本文と図（Scene）の一言だけにし、Trouble は見出しと、問いの太字に戻す', () => {
    const out = toMarkdownExport({
      title: 't',
      description: 'd',
      url: 'u',
      verified: 'v',
      sources: [],
      body: [
        '<Story picture="claude-together">',
        '## 聞く',
        '',
        '<Scene town="ask-gate" say="渡した" />',
        '',
        '## 渡す',
        '',
        '</Story>',
        '',
        '<Trouble>',
        '<Ask q="無料ですか">',
        '',
        'はい。',
        '',
        '</Ask>',
        '</Trouble>',
      ].join('\n'),
    });
    expect(out).toContain(
      '## 聞く\n\n図：渡した\n\n## 渡す\n\n## 気になったときに開く\n\n**無料ですか**\n\nはい。',
    );
    expect(out).not.toMatch(/<\/?[A-Z]/);
  });

  test('題・URL・検証・出典を先頭に置く', () => {
    expect(md.startsWith('# Hooks で保存のたびに整形する\n')).toBe(true);
    expect(md).toContain('- URL: https://semantictime.net/claude-code/hooks-format/');
    expect(md).toContain('- 検証: 2026-11-01（Claude Code 2.1.325）');
    expect(md).toContain('- 出典: https://code.claude.com/docs/en/hooks');
  });
});

describe('buildLlmsTxt（T054）', () => {
  test('サイトの説明と、節ごとに .md へのリンクを並べる', () => {
    const txt = buildLlmsTxt({
      name: 'semantictime.net',
      description: '説明',
      sections: [
        {
          name: 'Claude Code',
          links: [
            { title: 'Hooks', url: 'https://semantictime.net/claude-code/hooks.md', note: 'CC07' },
          ],
        },
        { name: '空の節', links: [] },
      ],
    });
    expect(txt.startsWith('# semantictime.net\n\n> 説明\n')).toBe(true);
    expect(txt).toContain(
      '## Claude Code\n\n- [Hooks](https://semantictime.net/claude-code/hooks.md): CC07',
    );
    expect(txt).not.toContain('空の節');
  });
});

describe('buildRobotsTxt（T060）', () => {
  const robots = buildRobotsTxt('https://semantictime.net');

  test.each(AI_BOTS)('%s を許可する', (bot) => {
    expect(robots).toContain(`User-agent: ${bot}\nAllow: /`);
  });

  test('sitemap の場所を示す', () => {
    expect(robots).toContain('Sitemap: https://semantictime.net/sitemap-index.xml');
  });

  test('決めたボットがそろっている', () => {
    expect(AI_BOTS).toEqual(
      expect.arrayContaining([
        'OAI-SearchBot',
        'Claude-SearchBot',
        'Claude-User',
        'PerplexityBot',
        'ClaudeBot',
        'GPTBot',
        'Google-Extended',
      ]),
    );
  });
});

describe('addNoindexHeader（T058 プレビュー）', () => {
  const base = '/*\n  X-Frame-Options: DENY\n';

  test('全ページに X-Robots-Tag: noindex を足す', () => {
    expect(addNoindexHeader(base)).toContain('/*\n  X-Robots-Tag: noindex');
  });

  test('コメントに同じ語があっても、ヘッダとして足す', () => {
    const withComment = `# プレビューでは X-Robots-Tag: noindex を足す\n${base}`;
    expect(addNoindexHeader(withComment)).toContain('/*\n  X-Robots-Tag: noindex');
  });

  test('二度かけても一度だけ', () => {
    const once = addNoindexHeader(base);
    expect(addNoindexHeader(once)).toBe(once);
  });
});

describe('parseRedirects（T063）', () => {
  test('コメントと空行を除いて、元・先・ステータスを読む', () => {
    expect(parseRedirects('# comment\n\n/old/ /new/ 301\n')).toEqual([
      { from: '/old/', to: '/new/', status: 301 },
    ]);
  });

  test('301 以外は誤り', () => {
    expect(() => parseRedirects('/old/ /new/ 302')).toThrow('301');
    expect(() => parseRedirects('/old/ /new/')).toThrow('301');
  });
});
