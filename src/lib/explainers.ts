// 動かして分かる図（ContextSim・LoopSim）の状態を計算する。純粋関数。画面の組み立ては各部品のスクリプトで行う。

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

export interface LoopState {
  /** いまの手が輪のどこか（輪にない手、たとえば「報告する」なら -1） */
  readonly node: number;
  /** 何周目か（1 から） */
  readonly round: number;
  /** 輪を抜けて終わったか */
  readonly done: boolean;
}

/** 手の題（labels）を step 番目（0 から）まで進めたときの、輪の上の位置と周回 */
export const loopAt = (
  labels: readonly string[],
  nodes: readonly string[],
  step: number,
): LoopState => {
  let round = 0;
  for (let i = 0; i <= step && i < labels.length; i += 1) {
    if (labels[i] === nodes[0]) round += 1;
  }
  const node = nodes.indexOf(labels[step] ?? '');
  return { node, round: Math.max(round, 1), done: node === -1 };
};
