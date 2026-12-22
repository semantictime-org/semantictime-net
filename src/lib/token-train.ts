// 「トークンとは」の冒頭の場面：1 本の列車（文章）が門（トークナイザー）をくぐり、車両（トークン）に切り離される。
// 位置はすべて時刻 t（秒）だけで決まる。区切り方は、記事の模型の「モデルA」と同じ例。純粋関数。
import { smooth } from './iso.ts';

export const CARS = ['今日', 'の', '天気', 'を', '教え', 'て'] as const;
export const LETTERS = CARS.join('').length;
/** 1 文字の幅と、切り離したあとの間 */
export const LETTER = 42;
export const GAP = 17;
export const GATE = 512;
export const PERIOD = 11;

const starts = CARS.map((_, i) => CARS.slice(0, i).join('').length * LETTER);
const LENGTH = LETTERS * LETTER;
const FROM = GATE + 170;
const TO = GATE - LENGTH - 28;

export interface Car {
  /** 車両の左の端 */
  readonly x: number;
  /** 門をくぐった度合い（0：つながった列車、1：1 両のトークン） */
  readonly cut: number;
}

export const trainAt = (t: number) => {
  const head = FROM + (TO - FROM) * smooth(0, 6.4, t) - 900 * smooth(PERIOD - 1.6, PERIOD + 0.6, t);
  // 車両と車両の境目が門を過ぎると、そこから前がまとめて 1 つ分進む
  const parted = CARS.map((_, i) => smooth(4, -46, head + (starts[i + 1] ?? LENGTH) - GATE));
  const cars = CARS.map((_, i): Car => {
    const ahead = parted.slice(i, -1).reduce((a, b) => a + b, 0);
    const x = head + (starts[i] ?? 0);
    const middle = x + ((CARS[i] ?? '').length * LETTER) / 2;
    return { x: x - ahead * GAP, cut: smooth(12, -12, middle - GATE) };
  });
  return { cars, count: parted.filter((p) => p > 0.35).length };
};

/** 動きを出さないとき（JavaScript なし・動きを減らす設定）に見せる、切り離し終えた時刻 */
export const STILL = 7.6;
