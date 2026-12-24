import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { keyPicture } from '../../src/lib/key-pictures';

const names = globSync('src/content/articles/**/*.mdx').flatMap((file) =>
  [...readFileSync(file, 'utf8').matchAll(/<(?:Keys pictures|Story picture)="([^"]+)"/g)].flatMap((m) =>
    (m[1] ?? '').split(',').map((name) => name.trim()),
  ),
);

describe('keyPicture（要点の絵）', () => {
  it('記事が使う絵は、どれも描けて、字は 17px 以上', () => {
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) {
      const sizes = [...keyPicture(name).matchAll(/font-size="([\d.]+)"/g)].map((m) =>
        Number(m[1]),
      );
      expect(Math.min(...sizes), name).toBeGreaterThanOrEqual(17);
    }
  });

  it('知らない名前はビルドを止める', () => {
    expect(() => keyPicture('no-such-picture')).toThrow('要点の絵');
  });
});
