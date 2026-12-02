// 公式の変更履歴（上流）を項目に分け、記事に関係しそうな変更を拾う（純粋関数）。
// 取得は src/queries/upstream.ts、判定は src/data/upstream-judgments.yaml（人が付ける）。
import { createHash } from 'node:crypto';
import { toJstDate } from './dates.ts';

export type ChangelogFormat = 'rss' | 'atom' | 'markdown' | 'html';

/** 変更履歴の1項目（箇条書きの1行、なければ段落の1つ） */
export interface UpstreamItem {
  /** 変更履歴の URL・日付・本文から作る短い ID（判定の記録に使う） */
  readonly id: string;
  /** 変更履歴の URL（vendors.yaml の changelogs） */
  readonly source: string;
  /** JST の 'YYYY-MM-DD' */
  readonly date: string;
  /** 版や見出し */
  readonly title: string;
  readonly url: string;
  readonly text: string;
}

export const formatOf = (url: string, contentType: string): ChangelogFormat => {
  if (contentType.includes('rss')) return 'rss';
  if (contentType.includes('atom')) return 'atom';
  if (contentType.includes('html') && !url.endsWith('.md')) return 'html';
  return 'markdown';
};

const itemId = (source: string, date: string, text: string): string =>
  createHash('sha1').update(`${source}\n${date}\n${text}`).digest('hex').slice(0, 10);

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

const decodeEntities = (s: string): string =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code.startsWith('#x') || code.startsWith('#X')) {
      return String.fromCodePoint(Number.parseInt(code.slice(2), 16));
    }
    if (code.startsWith('#')) return String.fromCodePoint(Number.parseInt(code.slice(1), 10));
    return ENTITIES[code.toLowerCase()] ?? whole;
  });

const stripCdata = (s: string): string => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');

/** HTML を「行」にする。li は箇条書き（* ）、ブロックの終わりは改行 */
const htmlToLines = (html: string): string =>
  decodeEntities(
    html
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
      .replace(/<li[^>]*>/gi, '\n* ')
      .replace(/<\/(p|li|h[1-6]|div|tr|section|article)>|<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  );

const BULLET = /^\s*[*-]\s+(.*)$/;
const MIN_PARAGRAPH = 20;

const tidy = (s: string): string =>
  s
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const isBoldOnly = (line: string): boolean => /^\s*\*\*[^*]+\*\*\s*$/.test(line);
const isHeading = (line: string): boolean => /^\s*#{1,6}\s/.test(line);

/**
 * 区切りの中の行から項目の本文を取り出す（文書の順）。箇条書きは1行ずつ、段落は空行までを1つにする。
 * 折り返された行は前の項目に続ける。見出しと太字だけの行、短すぎる段落は項目にしない。
 */
const bodyTexts = (lines: readonly string[]): readonly string[] => {
  const out: string[] = [];
  let kind: 'bullet' | 'paragraph' | undefined;
  let buffer = '';
  const flush = (): void => {
    const text = tidy(buffer);
    if (kind === 'bullet' ? text !== '' : text.length >= MIN_PARAGRAPH) out.push(text);
    kind = undefined;
    buffer = '';
  };
  for (const line of lines) {
    const bullet = BULLET.exec(line);
    if (bullet) {
      flush();
      kind = 'bullet';
      buffer = bullet[1] ?? '';
    } else if (line.trim() === '' || isHeading(line) || isBoldOnly(line)) {
      flush();
    } else if (kind) {
      buffer += ` ${line.trim()}`;
    } else {
      kind = 'paragraph';
      buffer = line.trim();
    }
  }
  flush();
  return out;
};

// --- フィード（RSS・Atom） ---

const tag = (block: string, name: string): string | undefined => {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i').exec(block);
  return m?.[1] === undefined ? undefined : stripCdata(m[1]).trim();
};

const linkOf = (block: string): string | undefined =>
  /<link[^>]*\shref="([^"]+)"/i.exec(block)?.[1] ?? tag(block, 'link');

const parseFeed = (body: string, source: string): readonly UpstreamItem[] =>
  body
    .split(/<(?:item|entry)[\s>]/i)
    .slice(1)
    .flatMap((block) => {
      const rawDate = tag(block, 'pubDate') ?? tag(block, 'updated') ?? tag(block, 'published');
      const parsed = rawDate === undefined ? Number.NaN : Date.parse(rawDate);
      if (Number.isNaN(parsed)) return [];
      const date = toJstDate(new Date(parsed));
      const title = decodeEntities(tag(block, 'title') ?? '');
      const url = linkOf(block) ?? source;
      const content =
        tag(block, 'content:encoded') ?? tag(block, 'content') ?? tag(block, 'description') ?? '';
      // Atom の content はエスケープされた HTML。先に戻してから行にする
      const lines = htmlToLines(content.includes('&lt;') ? decodeEntities(content) : content).split(
        '\n',
      );
      return bodyTexts(lines).map((text) => ({
        id: itemId(source, date, text),
        source,
        date,
        title,
        url,
        text,
      }));
    });

// --- 文書（Markdown・HTML） ---

const MONTHS = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
] as const;
const MONTH = '(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?';
const FULL_DATE = new RegExp(`^${MONTH}\\s+(\\d{1,2})(?:\\s*[–-]\\s*\\d{1,2})?,\\s*(\\d{4})$`, 'i');
const MONTH_YEAR = new RegExp(`^${MONTH},?\\s+(\\d{4})$`, 'i');
const MONTH_DAY = new RegExp(`^${MONTH}\\s+(\\d{1,2})$`, 'i');
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DOT_DATE = /^(\d{4})\.(\d{1,2})\.(\d{1,2})$/;

const monthNumber = (name: string): number =>
  MONTHS.indexOf(name.slice(0, 3).toLowerCase() as (typeof MONTHS)[number]) + 1;

const iso = (year: number, month: number, day: number): string =>
  `${String(year)}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

/** 見出し・太字・リンク・{% %} を外した行の中身と、見出しのリンク先 */
const cleanLine = (line: string): { readonly text: string; readonly href: string | undefined } => {
  const href = /\]\((https?:[^)]+)\)/.exec(line)?.[1];
  const text = tidy(
    line
      .replace(/\{%[^%]*%\}/g, '')
      .replace(/^\s*#{1,6}\s+/, '')
      .replace(/\*\*/g, ''),
  );
  return { text, href };
};

type DateLine =
  | { readonly kind: 'date'; readonly date: string }
  | { readonly kind: 'context'; readonly year: number }
  | undefined;

/** 行が日付の区切りかを調べる。本文の中の日付では区切らない（行全体が日付のときだけ） */
const dateLineOf = (text: string, contextYear: number | undefined): DateLine => {
  const full = FULL_DATE.exec(text);
  if (full?.[1] && full[2] && full[3]) {
    return { kind: 'date', date: iso(Number(full[3]), monthNumber(full[1]), Number(full[2])) };
  }
  const monthYear = MONTH_YEAR.exec(text);
  if (monthYear?.[2]) return { kind: 'context', year: Number(monthYear[2]) };
  const monthDay = MONTH_DAY.exec(text);
  if (monthDay?.[1] && monthDay[2] && contextYear !== undefined) {
    return { kind: 'date', date: iso(contextYear, monthNumber(monthDay[1]), Number(monthDay[2])) };
  }
  const numeric = ISO_DATE.exec(text) ?? DOT_DATE.exec(text);
  if (numeric?.[1] && numeric[2] && numeric[3]) {
    return { kind: 'date', date: iso(Number(numeric[1]), Number(numeric[2]), Number(numeric[3])) };
  }
  return undefined;
};

interface Section {
  readonly date: string;
  readonly url: string;
  /** 日付の直前にあった太字の行（版の番号など） */
  readonly before: string | undefined;
  readonly lines: string[];
}

const titleOf = (section: Section): string => {
  if (section.before) return section.before;
  const first = section.lines.find((line) => isHeading(line) || isBoldOnly(line));
  return first ? cleanLine(first).text : section.date;
};

const parseDocument = (body: string, source: string): readonly UpstreamItem[] => {
  const lines = body.split(/\r?\n/);
  const sections: Section[] = [];
  let contextYear: number | undefined;
  let lastNonBlank: string | undefined;
  for (const line of lines) {
    const { text, href } = cleanLine(line);
    const found = BULLET.test(line) ? undefined : dateLineOf(text, contextYear);
    if (found?.kind === 'context') {
      contextYear = found.year;
    } else if (found?.kind === 'date') {
      const before =
        lastNonBlank !== undefined && isBoldOnly(lastNonBlank) ? lastNonBlank : undefined;
      // 直前の太字の行（版の番号）は、前の区切りではなくこの区切りの題にする
      const previous = sections.at(-1)?.lines;
      const index = before === undefined || !previous ? -1 : previous.lastIndexOf(before);
      if (previous && index >= 0) previous.splice(index, 1);
      sections.push({
        date: found.date,
        url: href ?? source,
        before: before === undefined ? undefined : cleanLine(before).text,
        lines: [],
      });
    } else {
      // 空行も残す（段落の区切りに使う）
      sections.at(-1)?.lines.push(line);
    }
    if (text !== '') lastNonBlank = line;
  }
  return sections.flatMap((section) =>
    bodyTexts(section.lines).map((text) => ({
      id: itemId(source, section.date, text),
      source,
      date: section.date,
      title: titleOf(section),
      url: section.url,
      text,
    })),
  );
};

export const parseChangelog = (
  body: string,
  format: ChangelogFormat,
  source: string,
): readonly UpstreamItem[] => {
  if (format === 'rss' || format === 'atom') return parseFeed(body, source);
  return parseDocument(format === 'html' ? htmlToLines(body) : body, source);
};

// --- 照合と判定 ---

const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 別名が本文に「語として」含まれるか（大文字小文字を区別しない。語の途中には当たらない） */
export const matchesAlias = (text: string, alias: string): boolean =>
  new RegExp(`(?<![A-Za-z0-9_/-])${escapeRegExp(alias)}(?![A-Za-z0-9_])`, 'i').test(text);

/** 記事に関係しそうな変更：対象の変更履歴の、検証日より後の、別名に当たる項目 */
export const relatedItems = (
  items: readonly UpstreamItem[],
  target: {
    readonly aliases: readonly string[];
    readonly sources: readonly string[];
    /** 検証日（JST の 'YYYY-MM-DD'）。この日より後の変更を拾う */
    readonly since: string;
  },
): readonly UpstreamItem[] =>
  items.filter(
    (i) =>
      i.date > target.since &&
      target.sources.includes(i.source) &&
      target.aliases.some((alias) => matchesAlias(i.text, alias)),
  );

export type UpstreamVerdict = 'no-action' | 'action';
export type UpstreamState = 'clear' | 'pending' | 'action';

export interface UpstreamStatus {
  readonly state: UpstreamState;
  /** 未判定の件数 */
  readonly pending: number;
  /** 要対応と判定された件数 */
  readonly action: number;
}

/** 関係しそうな変更と人の判定から、記事の上流の状態を決める（要対応 > 未判定 > なし） */
export const upstreamStateOf = (
  related: readonly UpstreamItem[],
  judgments: ReadonlyMap<string, UpstreamVerdict>,
): UpstreamStatus => {
  const pending = related.filter((i) => !judgments.has(i.id)).length;
  const action = related.filter((i) => judgments.get(i.id) === 'action').length;
  const state = action > 0 ? 'action' : pending > 0 ? 'pending' : 'clear';
  return { state, pending, action };
};
