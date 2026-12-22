// 触れる模型（コンテキスト・エージェント・トークン・Hooks）の状態を計算する。純粋関数。描くのは components/model/。

export interface DeskState {
  /** 机に載っている項目の番号（古い順） */
  readonly onDesk: readonly number[];
  /** 机から落ちた項目の番号（落ちた順） */
  readonly fallen: readonly number[];
  /** 載っている量の合計 */
  readonly used: number;
}

/**
 * 項目を先頭から count 個まで載せたときの机（コンテキストウィンドウ）。
 * 先頭の pinned 個（指示など）は落とさない。広さを超えたら、残りの古いものから落とす。
 */
export const deskAt = (
  sizes: readonly number[],
  capacity: number,
  pinned: number,
  count: number,
): DeskState => {
  const onDesk: number[] = [];
  const fallen: number[] = [];
  const sum = (): number => onDesk.reduce((total, i) => total + (sizes[i] ?? 0), 0);
  for (let i = 0; i < Math.min(count, sizes.length); i += 1) {
    onDesk.push(i);
    while (sum() > capacity) {
      const oldest = onDesk.findIndex((j) => j >= pinned && j !== i);
      if (oldest === -1) break;
      fallen.push(...onDesk.splice(oldest, 1));
    }
  }
  return { onDesk, fallen, used: sum() };
};

/** 輪を progress 周した電車の位置と向き。0 が左奥、1/3 が右奥、2/3 が手前（エージェント） */
export const ringAt = (
  progress: number,
  radius: number,
): { x: number; z: number; turn: number } => {
  const angle = ((150 - 360 * progress) * Math.PI) / 180;
  return {
    x: radius * Math.cos(angle),
    z: -radius * Math.sin(angle),
    turn: Math.atan2(-Math.cos(angle), Math.sin(angle)),
  };
};

/** i 文字目が、区切ったうちの何番目に入るか（トークン） */
export const tokenOf = (split: readonly string[], i: number): number => {
  let end = 0;
  return split.findIndex((part) => (end += [...part].length) > i);
};

/** 流れてきた index 番目のファイルが整形されるか。場面は 0：指示だけ、1・2：Hooks あり（Hooks） */
export const tidied = (scene: number, index: number, tool: string): boolean =>
  scene === 0 ? index % 2 === 0 : tool === 'Edit' || tool === 'Write';
