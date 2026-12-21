// 学びの路線の「読んだ駅」：開いた記事のパスをブラウザの localStorage にだけ残す（サーバーには送らない）。
export const VISITED_KEY = 'semantictime:visited';
/** 残すパスの上限（古いものから消す） */
export const VISITED_MAX = 500;

// サイト内のパスだけを残す（空白で区切って保存する。パスに空白は入らない）
const PATH = /^\/[\w\-./]*$/;

/** 保存された値を読む。知らない形の値は捨てる */
export const parseVisited = (raw: string | null): readonly string[] =>
  (raw ?? '').split(' ').filter((p) => PATH.test(p));

export const serializeVisited = (list: readonly string[]): string => list.join(' ');

/** 読んだ駅を足す。同じパスは 1 つにまとめ、最後に読んだものを末尾に置く */
export const addVisited = (list: readonly string[], path: string): readonly string[] =>
  [...list.filter((p) => p !== path), path].slice(-VISITED_MAX);

/** 印を付ける要素（data-stop-href を持つ）のうち、読んだものに visited を付け、読んだ数を返す */
export const markVisited = (root: ParentNode, visited: readonly string[]): number => {
  const set = new Set(visited);
  let count = 0;
  for (const el of root.querySelectorAll<HTMLElement>('[data-stop-href]')) {
    const done = set.has(el.dataset['stopHref'] ?? '');
    el.classList.toggle('visited', done);
    if (done) count += 1;
  }
  return count;
};
