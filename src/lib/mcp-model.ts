// MCP の模型（McpModel）の数と置き場所を計算する。純粋関数。描くのは components/model/mcp.ts。
export const MAX = 3;
/** 横に並んだものの間隔 */
export const ROW = 3.3;

/** 勝手に進む場面の時間（ミリ秒）と、1つの場面で頼みごとを送る回数 */
export const SCENES = { settle: 2600, ask: 2300, asks: 3 } as const;

/** つなぎの数。共通規格がないと組み合わせの数だけ、あるとアプリと道具が1回ずつ */
export const joints = (apps: number, tools: number, shared: boolean): number =>
  shared ? apps + tools : apps * tools;

/** n 個を中央にそろえて並べたときの、i 番目の奥行きの位置 */
export const rowZ = (i: number, n: number): number => (i - (n - 1) / 2) * ROW;
