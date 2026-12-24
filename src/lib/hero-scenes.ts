// 用語の記事の冒頭の場面（窓・道・口）の、時刻 t（秒）ごとの形。描くのは components/scene/。純粋関数。
import { isoView, smooth, type Pair } from './iso.ts';

/** 記事の冒頭の場面に共通の見え方 */
export const heroView = isoView([0.97, -0.2], [0.42, 0.34], [14, 226]);

// ---- コンテキストウィンドウ：窓の広さは同じまま、新しい紙が入るたびに、古い紙が窓の外へ出る ----
export const PAGES = ['表', '会話', '資料', '会話', '画像', '会話', '資料', '質問'] as const;
export const WINDOW = { left: 150, step: 84, holds: 4, period: 11.5, still: 9 } as const;

export interface Page {
  readonly x: number;
  readonly opacity: number;
  /** 窓の中にある度合い（1：見えている、0：窓の外） */
  readonly seen: number;
}

export const pagesAt = (t: number) => {
  const came = PAGES.map((_, i) => smooth(0.3 + i, 0.95 + i, t));
  const total = came.reduce((a, b) => a + b, 0);
  const end = 1 - smooth(WINDOW.period - 0.9, WINDOW.period - 0.2, t);
  const pages = PAGES.map((_, i): Page => {
    const slot = WINDOW.holds - total + i;
    return {
      x: WINDOW.left + slot * WINDOW.step,
      opacity: (came[i] ?? 0) * smooth(-2.4, -1.6, slot) * end,
      seen: smooth(-0.75, -0.25, slot),
    };
  });
  const passed = came.filter((c) => c > 0.5).length;
  return { pages, passed, seen: Math.min(passed, WINDOW.holds) };
};

// ---- エージェント：決まった道はない。角ごとに自分で選び、通れなければ戻って、着くまで進む ----
export const STREETS = { x: [40, 180, 320, 460, 590], y: [-130, -28, 74] } as const;
export const BLOCKED: Pair = [388, -28];
export const ROUTE: readonly Pair[] = [
  [40, 74],
  [180, 74],
  [180, -28],
  [320, -28],
  [348, -28],
  [320, -28],
  [320, 74],
  [460, 74],
  [460, -28],
  [590, -28],
];
const DEAD_END = 4;
/** 道を選んだ点（始めと終わり、行き止まりは数えない） */
const CHOICES = ROUTE.map((_, i) => i).filter(
  (i) => i > 0 && i !== DEAD_END - 1 && i !== DEAD_END && i < ROUTE.length - 1,
);
const lengths = ROUTE.map((p, i) => {
  const from = ROUTE[i - 1] ?? p;
  return Math.abs(p[0] - from[0]) + Math.abs(p[1] - from[1]);
});
const total = lengths.reduce((a, b) => a + b, 0);
// 点 i に着く時刻と、そこを出る時刻
const times = ROUTE.reduce<{ arrive: number; leave: number }[]>((all, _, i) => {
  const arrive = (all.at(-1)?.leave ?? 0) + (lengths[i] ?? 0) / 165;
  return [...all, { arrive, leave: arrive + (i === 0 ? 0.9 : i === DEAD_END ? 1 : 0.3) }];
}, []);
const ARRIVED = times.at(-1)?.arrive ?? 0;
export const ROAM = { period: ARRIVED + 3.2, still: ARRIVED + 1.2 } as const;

export const TALK = ['まず進もう', '通れない', '回り道だ', '着いた'] as const;

export const roamAt = (t: number) => {
  const next = times.findIndex((p) => t < p.arrive);
  const i = next === -1 ? ROUTE.length - 1 : Math.max(1, next);
  const [from, to] = [ROUTE[i - 1] ?? [0, 0], ROUTE[i] ?? [0, 0]];
  const k = smooth(times[i - 1]?.leave ?? 0, times[i]?.arrive ?? 0, t);
  const walked = lengths.slice(0, i).reduce((a, b) => a + b, 0) + (lengths[i] ?? 0) * k;
  const at = (n: number) => times[n]?.arrive ?? 0;
  const says =
    t < 1.5 ? 0 : t < at(DEAD_END) - 0.1 ? -1 : t < at(DEAD_END) + 1 ? 1 : t < at(6) ? 2 : -1;
  return {
    x: from[0] + (to[0] - from[0]) * k,
    y: from[1] + (to[1] - from[1]) * k,
    /** 通った道の割合 */
    walked: walked / total,
    choices: CHOICES.filter((n) => t >= at(n)).length,
    talk: t >= ARRIVED ? 3 : says,
    arrived: smooth(ARRIVED - 0.1, ARRIVED + 0.4, t),
    opacity: 1 - smooth(ROAM.period - 0.8, ROAM.period - 0.2, t),
  };
};

// ---- MCP：形の違う道具が、同じ形の口に次々につながり、AI の窓に灯りがともる ----
export const TOOLS = ['予定', '資料', '表', '検索'] as const;
export const PORT = { first: 212, step: 102, away: 80, period: 10, still: 7.5 } as const;

export const portsAt = (t: number) => {
  const back = smooth(PORT.period - 1.2, PORT.period - 0.3, t);
  const tools = TOOLS.map((_, i) => {
    const start = 0.4 + i * 1.3;
    const docked = smooth(start, start + 0.8, t) * (1 - back);
    const pulse = smooth(start + 0.8, start + 1.5, t);
    return {
      /** つながった度合い */
      docked,
      /** 口から AI へ走る光の位置（0：口、1：AI。走っていないときは光らない） */
      pulse,
      running: pulse > 0 && pulse < 1,
      /** AI の側の窓の灯り */
      lit: smooth(start + 1.3, start + 1.6, t) * (1 - back),
    };
  });
  return { tools, count: tools.filter((d) => d.docked > 0.95).length };
};

// ---- プロジェクト：指示と資料は一度置くだけ。新しいチャットが立つたびに、同じ前提が届く ----
/** チャットの札の横の位置 */
export const CHATS = [286, 364, 442, 520] as const;
export const KEEP = { period: 10, still: 7.6 } as const;

export const keepAt = (t: number) => {
  const back = smooth(KEEP.period - 1, KEEP.period - 0.2, t);
  const chats = CHATS.map((_, i) => {
    const start = 0.5 + i * 1.5;
    const pulse = smooth(start + 0.5, start + 1.2, t);
    return {
      placed: smooth(start, start + 0.5, t) * (1 - back),
      /** 置き場所からチャットへ走る光の位置（0：置き場所、1：チャット） */
      pulse,
      running: pulse > 0 && pulse < 1,
      /** 前提が届いた度合い */
      filled: smooth(start + 1.2, start + 1.5, t) * (1 - back),
    };
  });
  return { chats, count: chats.filter((c) => c.filled > 0.5).length };
};

// ---- Skill：棚の手順は、合う頼みが来たときだけ1つ持ち上がる。合わない頼みでは、どれも読まれない ----
export const REQUESTS = [
  { text: '週報を作って', book: 0 },
  { text: '今日の天気は', book: -1 },
  { text: '議事録にして', book: 1 },
] as const;
export const SHELF = {
  names: ['週報', '議事録', '案内文'],
  each: 4,
  period: 12,
  still: 2.8,
  lift: 34,
} as const;

export const shelfAt = (t: number) => {
  const index = Math.min(REQUESTS.length - 1, Math.floor(t / SHELF.each));
  const u = t - index * SHELF.each;
  const book = REQUESTS[index]?.book ?? -1;
  const hit = book >= 0 ? 1 : 0;
  const up = hit * smooth(0.8, 1.3, u) * (1 - smooth(3.3, 3.8, u));
  return {
    index,
    shown: smooth(0, 0.4, u) * (1 - smooth(3.5, 3.9, u)),
    books: SHELF.names.map((_, i) => (i === book ? up : 0)),
    /** 棚から頼みへ走る光の位置（0：棚、1：頼み） */
    pulse: hit * smooth(1.3, 2, u),
    /** 手順が頼みに届いた度合い */
    filled: hit * smooth(2, 2.4, u),
    count: up > 0.5 ? 1 : 0,
  };
};

// ---- 404：線路の終わりまで来た列車が、車止めの前で止まり、明かりで先を照らしてから引き返す ----
export const LOST = { end: 344, period: 10, still: 4 } as const;

export const lostAt = (t: number) => ({
  /** 列車の先頭の位置 */
  x: LOST.end * smooth(0, 2.6, t) - (LOST.end + 260) * smooth(6.6, 9.6, t),
  light: smooth(2.7, 3.1, t) * (1 - smooth(6, 6.4, t)),
});

// ---- Hooks：書き換えたファイルが門を通るたび、頼まなくても行がそろう ----
export const FILES = ['Edit', 'Write', 'Edit', 'Edit'] as const;
export const TIDY = { gate: 330, step: 128, width: 78, period: 10.4, still: 7.2 } as const;

export const tidyAt = (t: number) => {
  const files = FILES.map((_, i) => {
    const x = 640 + i * TIDY.step - t * 118;
    return { x, tidy: smooth(8, -8, x + TIDY.width / 2 - TIDY.gate) };
  });
  return { files, count: files.filter((f) => f.tidy > 0.5).length };
};

// ---- Claude 101：伝えることが 1 つ増えるたび、できあがる資料の、推測だった所が決まっていく ----
export const PARTS = ['状況', 'タスク', 'ルール'] as const;
export const ASK = { period: 9.5, still: 6.5 } as const;

export const askAt = (t: number) => {
  const back = smooth(ASK.period - 1, ASK.period - 0.2, t);
  const parts = PARTS.map((_, i) => {
    const start = 0.7 + i * 1.6;
    return {
      /** 載った度合い（0：上に浮いている、1：積み重なった） */
      placed: smooth(start, start + 0.6, t) * (1 - back),
      /** 資料の側が決まった度合い */
      clear: smooth(start + 0.7, start + 1.2, t) * (1 - back),
    };
  });
  const told = parts.filter((k) => k.clear > 0.5).length;
  return { parts, told, guessed: PARTS.length - told };
};

// ---- インストール：入っただけでは道が切れていて届かない。PATH をつなぐと、claude に灯りがともる ----
export const PATHWAY = { from: 196, gap: [286, 372], to: 456, period: 10, still: 7.6 } as const;

export const pathAt = (t: number) => {
  const back = smooth(PATHWAY.period - 0.9, PATHWAY.period - 0.2, t);
  const [edge] = PATHWAY.gap;
  const first = smooth(0.6, 1.9, t);
  const second = smooth(4.4, 5.8, t);
  const joined = smooth(3, 3.7, t) * (1 - back);
  return {
    /** 道を走る光。1 回めは切れ目の手前で消え、つないだあとの 2 回めは届く */
    x:
      t < 4
        ? PATHWAY.from + (edge - 14 - PATHWAY.from) * first
        : PATHWAY.from + (PATHWAY.to - PATHWAY.from) * second,
    glow:
      t < 4
        ? smooth(0.4, 0.7, t) * (1 - smooth(2.1, 2.5, t))
        : smooth(4.1, 4.4, t) * (1 - smooth(5.7, 5.9, t)),
    /** 切れ目が埋まった度合い */
    joined,
    lit: smooth(5.7, 6.2, t) * (1 - back),
  };
};

// ---- CLAUDE.md：新しい作業を始めるたびに、同じ立て札を読んでから動き出す ----
export const READ = { board: 336, each: 3.1, runs: 3, period: 11.6, still: 8.5 } as const;

export const readAt = (t: number) => {
  const robots = Array.from({ length: READ.runs }, (_, i) => {
    const s = t - i * READ.each;
    const x = -30 + (READ.board + 30) * smooth(0, 1.5, s) + 300 * smooth(2.4, 4.6, s);
    return {
      x,
      opacity: smooth(0, 0.3, s) * (1 - smooth(4.2, 4.6, s)),
      /** 立て札を読み終えた度合い */
      known: smooth(1.7, 2.3, s),
      /** 吹き出し。立て札の字に重ならないよう、通り過ぎてから出す */
      says: smooth(478, 506, x),
    };
  });
  return { robots, started: robots.filter((r) => r.known > 0.5).length };
};

// ---- コネクタ：読む頼みはそのまま通り、書き換える頼みは門で止まって、許してから通る ----
export const ERRANDS = [
  { text: '読む', asks: false },
  { text: '読む', asks: false },
  { text: '書く', asks: true },
] as const;
export const GATE = {
  from: 128,
  stop: 236,
  to: 424,
  starts: [0.5, 2.7, 4.9],
  period: 11,
  still: 6.7,
} as const;

export const gateAt = (t: number) => {
  const errands = ERRANDS.map(({ asks }, i) => {
    const u = t - (GATE.starts[i] ?? 0);
    // 書く頼みは門の前で止まり、許された（2.6 秒）あとに進む
    const go = asks ? 2.6 : 0.7;
    const k1 = smooth(0, 0.7, u);
    const k2 = smooth(go, go + 0.8, u);
    return {
      x: GATE.from + (GATE.stop - GATE.from) * k1 + (GATE.to - GATE.stop) * k2,
      opacity: smooth(-0.3, 0, u) * (1 - smooth(go + 0.8, go + 1.1, u)),
      done: u >= go + 0.8,
      waiting: asks && u >= 0.7 && u < go,
      approved: asks && u >= 1.9,
    };
  });
  return {
    errands,
    /** 門の棒の上がり具合（読む頼みでは、もともと開いている） */
    bar: Math.max(1 - smooth(4.6, 5.1, t), smooth(6.9, 7.3, t)),
    asking: errands.some((e) => e.waiting),
    read: errands.filter((e, i) => e.done && !ERRANDS[i]?.asks).length,
    asked: t >= (GATE.starts[2] ?? 0) + 0.7 ? 1 : 0,
  };
};

// ---- アーティファクト：1 枚の案内のうち、頼んだ 3 か所だけが直る ----
export const FIXES = ['表を上へ', '申込は消す', '終わりも書く'] as const;
export const FIX = { starts: [0.7, 3.5, 6.3], period: 11, still: 7.4 } as const;

export const fixAt = (t: number) => {
  const back = smooth(FIX.period - 0.8, FIX.period - 0.2, t);
  // 頼む（吹き出し）→ 1.1 秒後に、その場所だけが動く
  const [move = 0, drop = 0, time = 0] = FIX.starts.map(
    (s) => smooth(s + 1.1, s + 1.8, t) * (1 - back),
  );
  const no = FIX.starts.filter((s) => t >= s).length - 1;
  const since = t - (FIX.starts[Math.max(no, 0)] ?? 0);
  return {
    /** 用紙の中での、それぞれの上の端 */
    table: 82 - 48 * move,
    greeting: 34 + 60 * move,
    apply: 62 + 60 * move,
    applyOpacity: 1 - drop,
    time,
    no: Math.max(no, 0),
    asking: smooth(0, 0.3, since) * (1 - smooth(2.1, 2.4, since)),
    done: [move, drop, time].filter((k) => k > 0.5).length,
  };
};

// ---- 仕事のある場所：灯りのついた場所へ、Claude のほうが行く ----
export const PLACES = ['パソコン', 'ブラウザ', 'Excel', 'Slack'] as const;
export const WHERE = {
  left: 24,
  step: 150,
  width: 122,
  each: 2.6,
  period: 10.4,
  still: 3.9,
} as const;

export const whereAt = (t: number) => {
  const n = PLACES.length;
  const u = (((t % WHERE.period) + WHERE.period) % WHERE.period) / WHERE.each;
  const lit = Math.floor(u) % n;
  // 灯りが移ってから、少し遅れて追いかける。最後の場所からは、初めの場所へ戻る
  const k = smooth(0.2, 0.55, u - lit);
  const from = (lit + n - 1) % n;
  return { lit, x: WHERE.left + WHERE.step * (from + (lit - from) * k), there: k === 1 };
};

// ---- Claude とは：材料が 1 つ届くたびに、答えの空いていた所が 1 つ埋まる ----
export const SOURCES = ['知っている', 'メモ', '調べる'] as const;
export const ANSWER = { each: 2.4, period: 10.4, still: 8 } as const;

export const answerAt = (t: number) => {
  const back = smooth(ANSWER.period - 1, ANSWER.period - 0.2, t);
  const runs = SOURCES.map((_, i) => smooth(0.8, 1.9, t - i * ANSWER.each));
  const parts = SOURCES.map((_, i) => ({
    /** 材料を渡したか。渡す前は暗い */
    given: t - i * ANSWER.each >= 0.5 && back < 1,
    told: smooth(1.9, 2.3, t - i * ANSWER.each) * (1 - back),
  }));
  return {
    parts,
    /** 材料から答えへ走る光の位置（0：材料、1：答え） */
    pulse: runs.find((r) => r > 0 && r < 1) ?? 0,
    count: parts.filter((p) => p.told > 0.5).length,
  };
};

// ---- 思った返事と違うとき：4つを見直すたびに、返事が行き先の線へ寄っていく ----
export const CHECKS = ['決める', '伝える', '確かめる', '引き受ける'] as const;
export const STEER = {
  first: 34,
  step: 126,
  goal: 510,
  /** 始めのずれ（行き先の線から手前への距離） */
  off: 84,
  each: 1.9,
  period: 11.4,
  still: 9.3,
} as const;

export const steerAt = (t: number) => {
  const n = CHECKS.length;
  const arrive = (i: number) => smooth(i * STEER.each + 0.3, i * STEER.each + 1.1, t);
  const checks = CHECKS.map((_, i) => smooth(i * STEER.each + 1.1, i * STEER.each + 1.7, t));
  const seen = checks.reduce((a, b) => a + b, 0);
  const last = STEER.first + STEER.step * (n - 1);
  const x =
    STEER.first -
    60 * (1 - arrive(0)) +
    STEER.step * CHECKS.slice(1).reduce((a, _, i) => a + arrive(i + 1), 0) +
    (STEER.goal - last) * smooth(n * STEER.each + 0.3, n * STEER.each + 1.1, t);
  return {
    x,
    /** 行き先の線からのずれ */
    y: STEER.off * (1 - seen / n),
    checks,
    near: seen / n,
    count: checks.filter((c) => c > 0.5).length,
    opacity: smooth(0, 0.3, t) * (1 - smooth(STEER.period - 0.8, STEER.period - 0.2, t)),
  };
};

// ---- 1行の頼みで最後まで：予定表・資料・手順がつながってから走り、案内になって着く ----
export const JOINED = ['予定表', '資料', '手順'] as const;
export const JOIN = { away: -62, drive: 84, period: 10.4, still: 7.8 } as const;

export const joinAt = (t: number) => {
  const cars = JOINED.map((_, i) => smooth(0.8 + i * 1.4, 1.6 + i * 1.4, t));
  return {
    /** つながった度合い（0：脇で待つ、1：列車につながった） */
    cars,
    x: JOIN.drive * smooth(5, 6.3, t),
    /** 着いた先に、案内ができた度合い */
    made: smooth(6.3, 6.8, t),
    count: cars.filter((c) => c > 0.95).length,
    opacity: smooth(0, 0.3, t) * (1 - smooth(JOIN.period - 0.8, JOIN.period - 0.2, t)),
  };
};
