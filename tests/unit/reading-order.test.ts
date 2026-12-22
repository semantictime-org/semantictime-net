import { describe, expect, it } from 'vitest';
import { LOST, lostAt } from '../../src/lib/hero-scenes';
import { keyPicture } from '../../src/lib/key-pictures';
import { ENTRIES, GAINS, READING_ORDER } from '../../src/lib/reading-order';

describe('学ぶ順の一覧', () => {
  it('順に並べた記事と入口の記事には、できるようになることがある', () => {
    for (const id of [...READING_ORDER, ...ENTRIES.map((e) => e.id)])
      expect(GAINS[id], id).toBeTruthy();
  });
});

describe('運営のページの絵', () => {
  it.each(['site-route', 'site-news', 'site-date', 'method-who', 'method-run'])(
    '%s の字は 17px 以上',
    (name) => {
      const sizes = [...keyPicture(name).matchAll(/font-size="([\d.]+)"/g)].map((m) =>
        Number(m[1]),
      );
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(17);
    },
  );
});

describe('lostAt（線路の終わり）', () => {
  it('列車は、車止めを越えない', () => {
    for (let t = 0; t < LOST.period; t += 0.05) expect(lostAt(t).x).toBeLessThanOrEqual(LOST.end);
    expect(lostAt(LOST.still)).toMatchObject({ x: LOST.end, light: 1 });
  });
});
