// MCP の模型の数と置き場所を計算する。純粋関数。描くのは components/model/mcp.ts。
export const MAX = 3;
/** 横に並んだものの間隔 */
export const ROW = 3.3;

/** つなぎの数。共通規格がないと組み合わせの数だけ、あるとアプリと道具が1回ずつ */
export const joints = (apps: number, tools: number, shared: boolean): number =>
  shared ? apps + tools : apps * tools;

/** n 個を中央にそろえて並べたときの、i 番目の奥行きの位置 */
export const rowZ = (i: number, n: number): number => (i - (n - 1) / 2) * ROW;
