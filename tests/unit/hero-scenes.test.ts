import { describe, expect, it } from 'vitest';
import {
  CHECKS,
  JOIN,
  JOINED,
  joinAt,
  STEER,
  steerAt,
  ANSWER,
  answerAt,
  SOURCES,
  ASK,
  askAt,
  CHATS,
  KEEP,
  keepAt,
  PAGES,
  pagesAt,
  ERRANDS,
  GATE,
  gateAt,
  FIX,
  fixAt,
  FIXES,
  PLACES,
  WHERE,
  whereAt,
  PORT,
  portsAt,
  REQUESTS,
  SHELF,
  shelfAt,
  ROAM,
  roamAt,
  ROUTE,
  PARTS,
  TIDY,
  tidyAt,
  TOOLS,
  WINDOW,
  PATHWAY,
  pathAt,
  READ,
  readAt,
} from '../../src/lib/hero-scenes';

const times = (period: number) => Array.from({ length: 200 }, (_, k) => (k / 200) * period);

describe('pagesAt（窓に入る紙）', () => {
  it('窓の中に見える紙は、いつでも決まった枚数まで', () => {
    for (const t of times(WINDOW.period)) {
      const { pages, seen } = pagesAt(t);
      expect(pages.filter((p) => p.seen * p.opacity > 0.9).length).toBeLessThanOrEqual(seen);
      expect(seen).toBeLessThanOrEqual(WINDOW.holds);
    }
  });

  it('止めた絵では、新しい4枚だけが見え、最初の表は外れている', () => {
    const { pages, passed } = pagesAt(WINDOW.still);
    expect(passed).toBe(PAGES.length);
    expect(pages.map((p) => p.seen)).toEqual([0, 0, 0, 0, 1, 1, 1, 1]);
  });
});

describe('keepAt（一度の説明が届くチャット）', () => {
  it('前提は、チャットが立ってから届き、最後には全部に届く', () => {
    for (const t of times(KEEP.period - 1))
      for (const c of keepAt(t).chats) if (c.filled > 0) expect(c.placed).toBe(1);
    expect(keepAt(KEEP.still).count).toBe(CHATS.length);
    expect(keepAt(0).count).toBe(0);
  });
});

describe('shelfAt（合う頼みのときだけ読まれる手順）', () => {
  it('合う手順だけが持ち上がり、合わない頼みでは1つも読まれない', () => {
    for (const t of times(SHELF.period)) {
      const now = shelfAt(t);
      const book: number = REQUESTS[now.index]?.book ?? -1;
      now.books.forEach((up, i) => {
        if (i !== book) expect(up).toBe(0);
      });
      if (book < 0) expect([now.count, now.filled]).toEqual([0, 0]);
    }
    expect(shelfAt(SHELF.still)).toMatchObject({ count: 1, filled: 1, shown: 1 });
  });
});

describe('gateAt（書き換えだけ、先に聞く門）', () => {
  it('読む頼みは止まらず、書く頼みは門が閉じているあいだ通らない', () => {
    for (const t of times(GATE.period)) {
      const now = gateAt(t);
      now.errands.forEach((e, i) => {
        if (!ERRANDS[i]?.asks) expect(e.waiting).toBe(false);
        else if (now.bar < 0.5) expect(e.x).toBeLessThanOrEqual(GATE.stop);
      });
    }
    expect(gateAt(GATE.still)).toMatchObject({ read: 2, asked: 1, asking: true });
  });
});

describe('fixAt（頼んだ所だけが直る1枚）', () => {
  it('頼むまでは動かず、3つとも直り、表はあいさつより上に来る', () => {
    expect(fixAt(1)).toMatchObject({ done: 0, no: 0, applyOpacity: 1 });
    const end = fixAt(9.5);
    expect(end).toMatchObject({ done: FIXES.length, applyOpacity: 0, time: 1 });
    expect(end.table).toBeLessThan(end.greeting);
  });
  it('始めと終わりがつながる', () => {
    const [from, to] = [fixAt(0), fixAt(FIX.period)];
    expect([to.table, to.greeting, to.apply, to.done]).toEqual([
      from.table,
      from.greeting,
      from.apply,
      from.done,
    ]);
  });
});

describe('whereAt（仕事のある場所へ行く）', () => {
  it('灯りのついた場所に、次の灯りが移る前に着く', () => {
    PLACES.forEach((_, i) => {
      const now = whereAt((i + 0.9) * WHERE.each);
      expect(now).toMatchObject({ lit: i, there: true });
      expect(now.x).toBeCloseTo(WHERE.left + i * WHERE.step);
    });
  });
  it('終わりと始めで、場所が飛ばない', () => {
    expect(whereAt(WHERE.period).x).toBeCloseTo(whereAt(WHERE.period - 0.01).x);
  });
});

describe('roamAt（自分で道を選ぶロボット）', () => {
  it('通れない所に着いたら、戻って別の道から着く', () => {
    const talks = times(ROAM.period).map((t) => roamAt(t).talk);
    expect(talks.indexOf(1)).toBeLessThan(talks.indexOf(2));
    expect(talks.indexOf(2)).toBeLessThan(talks.indexOf(3));
    const end = roamAt(ROAM.still);
    expect([end.x, end.y]).toEqual(ROUTE.at(-1));
    expect(end.walked).toBeCloseTo(1);
    expect(end.choices).toBe(6);
  });

  it('道の上だけを、跳ばずに進む', () => {
    const steps = Array.from({ length: 1000 }, (_, k) => roamAt((k / 1000) * ROAM.period));
    steps.slice(1).forEach((s, i) => {
      const before = steps[i] ?? s;
      expect(Math.hypot(s.x - before.x, s.y - before.y)).toBeLessThan(6);
    });
  });
});

describe('portsAt（同じ口につながる道具）', () => {
  it('窓の灯りは、道具がつながったあとにともる', () => {
    for (const t of times(PORT.period - 1.2))
      for (const tool of portsAt(t).tools) if (tool.lit > 0) expect(tool.docked).toBe(1);
  });

  it('止めた絵では、全部つながって灯りがともっている', () => {
    const { tools, count } = portsAt(PORT.still);
    expect(count).toBe(TOOLS.length);
    expect(tools.every((d) => d.lit === 1)).toBe(true);
  });
});

describe('tidyAt（門を通ると整うファイル）', () => {
  it('門の手前では乱れたまま、通ったあとは必ず整う', () => {
    for (const t of times(TIDY.period))
      for (const f of tidyAt(t).files) {
        const middle = f.x + TIDY.width / 2;
        if (middle > TIDY.gate + 8) expect(f.tidy).toBe(0);
        if (middle < TIDY.gate - 8) expect(f.tidy).toBe(1);
      }
  });
});

describe('askAt（伝えるたびに、推測が減る）', () => {
  it('伝えたことと推測に任せる所は、合わせていつも3つ', () => {
    for (const t of times(ASK.period)) {
      const { told, guessed } = askAt(t);
      expect(told + guessed).toBe(PARTS.length);
    }
    expect(askAt(ASK.still).told).toBe(PARTS.length);
  });
});

describe('pathAt（つなぐまで届かない道）', () => {
  it('PATH をつなぐ前に、光は切れ目を越えず、灯りもともらない', () => {
    for (const t of times(PATHWAY.period)) {
      const { x, joined, lit, glow } = pathAt(t);
      if (joined < 1 && glow > 0) expect(x).toBeLessThan(PATHWAY.gap[0]);
      if (lit > 0 && t < PATHWAY.period - 1) expect(joined).toBe(1);
    }
    expect(pathAt(PATHWAY.still)).toMatchObject({ joined: 1, lit: 1 });
  });
});

describe('readAt（始めるたびに読む立て札）', () => {
  it('読み終えるまでは、立て札の前から先へ進まない', () => {
    for (const t of times(READ.period))
      for (const robot of readAt(t).robots) if (robot.x > READ.board) expect(robot.known).toBe(1);
  });
});

describe('answerAt（材料が届くたびに埋まる答え）', () => {
  it('答えは、その材料が灯ってから埋まり、最後には全部埋まる', () => {
    for (const t of times(ANSWER.period - 1))
      for (const p of answerAt(t).parts) if (p.told > 0) expect(p.given).toBe(true);
    expect(answerAt(0).count).toBe(0);
    expect(answerAt(ANSWER.still).count).toBe(SOURCES.length);
  });
});

describe('steerAt（見直すたびに寄る返事）', () => {
  it('見直すほどずれが減り、4つ見直してから行き先に着く', () => {
    const steps = times(STEER.period).map(steerAt);
    steps.slice(1).forEach((s, i) => {
      expect(s.y).toBeLessThanOrEqual(steps[i]?.y ?? 0);
      expect(s.x).toBeGreaterThanOrEqual(steps[i]?.x ?? 0);
      if (s.x > STEER.first + STEER.step * 3 + 1) expect(s.count).toBe(CHECKS.length);
    });
    const end = steerAt(STEER.still);
    expect(end.x).toBeCloseTo(STEER.goal);
    expect(end.y).toBeCloseTo(0);
  });
});

describe('joinAt（3つがつながる列車）', () => {
  it('全部つながるまで走らず、着いてから案内ができる', () => {
    for (const t of times(JOIN.period)) {
      const now = joinAt(t);
      if (now.x > 0) expect(now.count).toBe(JOINED.length);
      if (now.made > 0) expect(now.x).toBeCloseTo(JOIN.drive);
    }
    expect(joinAt(0).count).toBe(0);
  });
});
