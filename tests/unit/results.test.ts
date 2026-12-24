import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RESULTS } from '../../src/lib/results';

describe('読み進める記事の体裁', () => {
  it.each(Object.keys(RESULTS))('%s は、動く街を1つだけ、保存しておく3行を1つ置く', (path) => {
    const body = readFileSync(`src/content/articles${path.replace(/\/$/, '')}.mdx`, 'utf8');
    expect(body.match(/<Scene town=/g)).toHaveLength(1);
    expect(body.match(/^## 保存しておく3行$/gm)).toHaveLength(1);
    expect(body).toMatch(/<Story picture=/);
    expect(body).toMatch(/<Trouble>/);
  });
});

describe('記事の体裁は、種類ごとに1つ', () => {
  it('ニュース以外の公開記事は、どれも冒頭の実物を持つ', () => {
    const paths = globSync('src/content/articles/*/*.mdx')
      .map((file) => file.replaceAll('\\', '/'))
      .filter(
        (file) => !file.includes('/news/') && /^draft: false$/m.test(readFileSync(file, 'utf8')),
      )
      .map((file) => `${file.replace('src/content/articles', '').replace(/\.mdx$/, '')}/`);
    expect(paths.filter((path) => !(path in RESULTS))).toEqual([]);
  });

  it.each(globSync('src/content/articles/news/*.mdx'))(
    '%s は、今週の3つのどれにも、これまでとこれからを書く',
    (file) => {
      const count = (key: string) =>
        (readFileSync(file, 'utf8').match(new RegExp(`^    ${key}: `, 'gm')) ?? []).length;
      expect(count('pick')).toBeGreaterThan(0);
      expect([count('before'), count('after')]).toEqual([count('pick'), count('pick')]);
    },
  );
});
