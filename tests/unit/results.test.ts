import { readFileSync } from 'node:fs';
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
