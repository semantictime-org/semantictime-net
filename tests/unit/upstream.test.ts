import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  formatOf,
  matchesAlias,
  parseChangelog,
  relatedItems,
  upstreamStateOf,
  type UpstreamItem,
} from '../../src/lib/upstream';
import { fetchChangelog } from '../../src/lib/upstream-fetch';

const SRC = 'https://example.com/changelog';

describe('formatOf', () => {
  test('content-type と URL から形式を決める', () => {
    expect(formatOf('https://a/rss.xml', 'application/rss+xml')).toBe('rss');
    expect(formatOf('https://a/releases.atom', 'application/atom+xml; charset=utf-8')).toBe('atom');
    expect(formatOf('https://a/changelog.md', 'text/markdown; charset=utf-8')).toBe('markdown');
    expect(formatOf('https://a/release-notes/', 'text/html; charset=utf-8')).toBe('html');
    expect(formatOf('https://a/notes.md', 'text/plain')).toBe('markdown');
  });
});

describe('parseChangelog: RSS', () => {
  const rss = `<rss><channel><title>x</title>
    <item>
      <title><![CDATA[2.1.334]]></title>
      <link>https://code.example.com/changelog#2-1-334</link>
      <pubDate>Tue, 01 Dec 2026 22:18:52 GMT</pubDate>
      <content:encoded><![CDATA[<p><strong>Added</strong></p><ul>
        <li>Added a search box to <code>/model</code></li>
        <li>Fixed <code>/loop</code> stopping &amp; restarting</li>
      </ul>]]></content:encoded>
    </item></channel></rss>`;
  const items = parseChangelog(rss, 'rss', SRC);

  test('li を1項目ずつに分け、日付は JST の暦日にする', () => {
    expect(items.map((i) => i.text)).toEqual([
      'Added a search box to /model',
      'Fixed /loop stopping & restarting',
    ]);
    expect(items[0]?.date).toBe('2026-12-02');
    expect(items[0]?.title).toBe('2.1.334');
    expect(items[0]?.url).toBe('https://code.example.com/changelog#2-1-334');
  });

  test('id は同じ入力なら同じ、本文が違えば違う', () => {
    const again = parseChangelog(rss, 'rss', SRC);
    expect(again[0]?.id).toBe(items[0]?.id);
    expect(items[0]?.id).not.toBe(items[1]?.id);
    expect(items[0]?.id).toMatch(/^[0-9a-f]{10}$/);
  });
});

describe('parseChangelog: Atom', () => {
  const atom = `<feed><title>Release notes from codex</title>
    <entry>
      <updated>2026-12-01T10:00:00Z</updated>
      <link rel="alternate" type="text/html" href="https://github.com/o/codex/releases/tag/v1"/>
      <title>rust-v0.173.0</title>
      <content type="html">&lt;ul&gt;&lt;li&gt;New &lt;code&gt;codex exec&lt;/code&gt; flag&lt;/li&gt;&lt;/ul&gt;</content>
    </entry>
    <entry>
      <updated>2026-11-30T10:00:00Z</updated>
      <link href="https://github.com/o/codex/releases/tag/v0"/>
      <title>rust-v0.172.0</title>
      <content type="html">&lt;p&gt;Bug fixes and performance improvements.&lt;/p&gt;</content>
    </entry>
  </feed>`;
  const items = parseChangelog(atom, 'atom', SRC);

  test('エスケープされた HTML を戻して項目に分ける', () => {
    expect(items[0]).toMatchObject({
      date: '2026-12-01',
      title: 'rust-v0.173.0',
      url: 'https://github.com/o/codex/releases/tag/v1',
      text: 'New codex exec flag',
    });
  });

  test('箇条書きがなければ段落を項目にする', () => {
    expect(items[1]?.text).toBe('Bug fixes and performance improvements.');
  });
});

describe('parseChangelog: Markdown', () => {
  test('見出しの日付（Month D, YYYY）で区切る', () => {
    const md = `# Release notes

## December 1, 2026  {% id="12-01-2026" %}

* Added the \`--resume\` flag to [Gemini CLI](https://x)
* Fixed a crash

## November 19, 2026

- Deprecated the old models
`;
    const items = parseChangelog(md, 'markdown', SRC);
    expect(items.map((i) => [i.date, i.text])).toEqual([
      ['2026-12-01', 'Added the `--resume` flag to Gemini CLI'],
      ['2026-12-01', 'Fixed a crash'],
      ['2026-11-19', 'Deprecated the old models'],
    ]);
  });

  test('年月の見出しのあとの「Nov 24」は、その年として読む', () => {
    const md = `# Changelog

## November, 2026

### Nov 24

* Added Responses API streaming

### Nov 19

* Removed the legacy endpoint
`;
    expect(parseChangelog(md, 'markdown', SRC).map((i) => i.date)).toEqual([
      '2026-11-24',
      '2026-11-19',
    ]);
  });

  test('日付の範囲（November 9–13, 2026）は始まりの日、見出しのリンクは url に使う', () => {
    const md = `## [November 17, 2026](https://learn.example.com/a)

### Set custom instructions

Custom instructions are now available on every plan for everyone.

## November 9–13, 2026

* Projects can be shared
`;
    const items = parseChangelog(md, 'markdown', SRC);
    expect(items[0]).toMatchObject({
      date: '2026-11-17',
      url: 'https://learn.example.com/a',
      title: 'Set custom instructions',
    });
    expect(items[1]).toMatchObject({ date: '2026-11-09', url: SRC });
  });

  test('太字の版の直後の YYYY-MM-DD を日付に、版を題にする', () => {
    const md = `# Changelog

**v18.19841.1**

2026-12-01

**General**

* Added installing an artifact as an app

**v18.19840.0**

2026-11-28

* Fixed approval cards
`;
    const items = parseChangelog(md, 'markdown', SRC);
    expect(items.map((i) => [i.date, i.title, i.text])).toEqual([
      ['2026-12-01', 'v18.19841.1', 'Added installing an artifact as an app'],
      ['2026-11-28', 'v18.19840.0', 'Fixed approval cards'],
    ]);
  });

  test('本文の中の日付では区切らない', () => {
    const md = `## December 1, 2026

* The old model retires on January 5, 2027, so move to the new one before then
`;
    const items = parseChangelog(md, 'markdown', SRC);
    expect(items).toHaveLength(1);
    expect(items[0]?.date).toBe('2026-12-01');
  });

  test('折り返した段落と箇条書きは1項目にまとめ、太字の記号は外す', () => {
    const md = `## December 1, 2026

GPT-6.2 launches in ChatGPT. Use it
for your hardest projects.

* **Gemini 2.5 Pro deprecation**: requests
  route to the new model
`;
    expect(parseChangelog(md, 'markdown', SRC).map((i) => i.text)).toEqual([
      'GPT-6.2 launches in ChatGPT. Use it for your hardest projects.',
      'Gemini 2.5 Pro deprecation: requests route to the new model',
    ]);
  });

  test('最初の日付より前の行は項目にしない', () => {
    expect(parseChangelog('# Title\n\n* intro bullet\n', 'markdown', SRC)).toEqual([]);
  });
});

describe('parseChangelog: HTML', () => {
  test('タグを外し、YYYY.MM.DD の行で区切る', () => {
    const html = `<html><head><style>.a{}</style><script>var x = "2026.01.01";</script></head>
      <body><h2>2026.11.17</h2><ul><li>Gemini can now schedule actions</li></ul>
      <h2>2026.10.13</h2><p>A new model is rolling out to all users today.</p></body></html>`;
    expect(parseChangelog(html, 'html', SRC).map((i) => [i.date, i.text])).toEqual([
      ['2026-11-17', 'Gemini can now schedule actions'],
      ['2026-10-13', 'A new model is rolling out to all users today.'],
    ]);
  });
});

describe('matchesAlias', () => {
  test('大文字小文字を区別しない', () => {
    expect(matchesAlias('Added REMOTE control on Linux', 'Remote Control')).toBe(true);
  });
  test('語の途中には当たらない', () => {
    expect(matchesAlias('Improved subroutines', 'routines')).toBe(false);
    expect(matchesAlias('Routines can now run hourly', 'routines')).toBe(true);
  });
  test('記号で始まる語（/loop、--teleport）も当たる', () => {
    expect(matchesAlias('Fixed /loop stopping', '/loop')).toBe(true);
    expect(matchesAlias('Fixed /looping', '/loop')).toBe(false);
    expect(matchesAlias('New `--teleport` flag', '--teleport')).toBe(true);
  });
});

const item = (over: Partial<UpstreamItem>): UpstreamItem => ({
  id: 'id',
  source: SRC,
  date: '2026-12-01',
  title: 't',
  url: SRC,
  text: 'Fixed /loop stopping',
  ...over,
});

describe('relatedItems', () => {
  const items = [
    item({ id: 'a', date: '2026-11-15', text: 'Fixed /loop on the verified day' }),
    item({ id: 'b', date: '2026-11-17', text: 'Fixed /loop stopping' }),
    item({ id: 'c', date: '2026-11-18', text: 'Unrelated change' }),
    item({ id: 'd', date: '2026-11-20', source: 'https://other', text: '/loop elsewhere' }),
  ];

  test('検証日より後で、別名に当たり、対象の変更履歴の項目だけ', () => {
    const got = relatedItems(items, {
      aliases: ['/loop'],
      sources: [SRC],
      since: '2026-11-15',
    });
    expect(got.map((i) => i.id)).toEqual(['b']);
  });

  test('別名がなければ何も拾わない', () => {
    expect(relatedItems(items, { aliases: [], sources: [SRC], since: '2026-01-01' })).toEqual([]);
  });
});

describe('upstreamStateOf', () => {
  const related = [item({ id: 'a' }), item({ id: 'b' }), item({ id: 'c' })];

  test('関係する変更がなければ clear', () => {
    expect(upstreamStateOf([], new Map())).toEqual({ state: 'clear', pending: 0, action: 0 });
  });
  test('すべて対応不要なら clear', () => {
    const j = new Map([
      ['a', 'no-action'],
      ['b', 'no-action'],
      ['c', 'no-action'],
    ] as const);
    expect(upstreamStateOf(related, j)).toEqual({ state: 'clear', pending: 0, action: 0 });
  });
  test('未判定があれば pending', () => {
    const j = new Map([['a', 'no-action']] as const);
    expect(upstreamStateOf(related, j)).toEqual({ state: 'pending', pending: 2, action: 0 });
  });
  test('要対応が1件でもあれば、未判定より優先して action', () => {
    const j = new Map([['a', 'action']] as const);
    expect(upstreamStateOf(related, j)).toEqual({ state: 'action', pending: 2, action: 1 });
  });
});

describe('fetchChangelog', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('取得した本文を形式に合わせて分ける', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Promise.resolve(
          new Response('## December 1, 2026\n\n* Added /loop\n', {
            headers: { 'content-type': 'text/markdown' },
          }),
        ),
      ),
    );
    const got = await fetchChangelog(SRC);
    expect(got.ok).toBe(true);
    expect(got.items.map((i) => i.text)).toEqual(['Added /loop']);
  });

  test('HTTP エラーと例外は ok: false（投げない）', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.resolve(new Response('', { status: 503 }))),
    );
    expect(await fetchChangelog(SRC)).toEqual({ url: SRC, ok: false, items: [] });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new Error('timeout'))),
    );
    expect(await fetchChangelog(SRC)).toEqual({ url: SRC, ok: false, items: [] });
  });
});
