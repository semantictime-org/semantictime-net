// 記事の .md 版（エージェントが読むための版）を作る（T053）。純粋関数。
// import の行を消し、Callout を blockquote にする。図と構造の部品（Flow など）は包んでいる一覧だけを残し、
// 図の説明（caption）は「図：」の1行に、Side の題は太字の1行にする。
// Terminal と Talk は「実際の出力（返事）」の1行と、頼んだ文の引用と、返事にする。File は太字の名前の1行と中身にする。
// Screen（画面の画像）は「実際の画面」の1行に、画面の中身を書いた alt を続ける。
// それ以外の JSX は content-lint（scripts/lint-content.ts）がビルドの前に止める。

const IMPORT_LINE = /^import\s.+$\n?/gm;
const CALLOUT = /<Callout\b([^>]*)>([\s\S]*?)<\/Callout>/g;
const TITLE_ATTR = /\btitle="([^"]*)"/;
const CAPTION_ATTR = /\bcaption="([^"]*)"/;
const PROMPT_ATTR = /\bprompt="([^"]*)"/;
const NAME_ATTR = /\bname="([^"]*)"/;
const LABEL_ATTR = /\blabel="([^"]*)"/;
const TERMINAL = /^[ \t]*<(Terminal|Talk)\b([^>]*)>([\s\S]*?)^[ \t]*<\/\1>/gm;
const SCREEN = /^[ \t]*<Screen\b([^>]*?)\/>/gm;
const ALT_ATTR = /\balt="([^"]*)"/;
const FILE = /^[ \t]*<File\b([^>]*)>([\s\S]*?)^[ \t]*<\/File>/gm;
const SIDE = /^[ \t]*<Side\b([^>]*)>([\s\S]*?)^[ \t]*<\/Side>/gm;
const WRAPPER =
  /^[ \t]*<(Flow|Points|Facts|Compare|Stack|Nest|Files|Model|Keys|Share|Decode|Quiz)\b([^>]*)>([\s\S]*?)^[ \t]*<\/\1>/gm;
// 読み進める記事の枠。中身はふつうの本文なので、囲みの行だけを外す。図（Scene）は一言だけを残す
const STORY_LINE = /^[ \t]*<\/?(?:Story|Trouble)\b[^>]*>[ \t]*$/gm;
const SCENE = /^[ \t]*<Scene\b([^>]*)\/>/gm;
const SAY_ATTR = /\bsay="([^"]*)"/;
const TROUBLE_OPEN = /^[ \t]*<Trouble>[ \t]*$/gm;
const ASK = /^[ \t]*<Ask\b([^>]*)>([\s\S]*?)^[ \t]*<\/Ask>/gm;
const QUESTION_ATTR = /\bq="([^"]*)"/;
const LEADING_SPACE = /^[ \t]*/;
const EXTRA_BLANK_LINES = /\n{3,}/g;

const quote = (lines: readonly string[]): string =>
  lines.map((l) => (l ? `> ${l}` : '>')).join('\n');

const calloutToQuote = (_: string, attrs: string, inner: string): string => {
  const title = TITLE_ATTR.exec(attrs)?.[1];
  const lines = inner
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  return quote(title ? [`**${title}**`, '', ...lines] : lines);
};

// 部品の中の字下げを外す（一覧の入れ子の字下げは残す）
const dedent = (text: string): string => {
  const lines = text.split('\n');
  const indents = lines.filter((l) => l.trim()).map((l) => LEADING_SPACE.exec(l)?.[0].length ?? 0);
  const min = Math.min(...indents);
  return lines
    .map((l) => l.slice(min))
    .join('\n')
    .trim();
};

const block = (head: string | undefined, inner: string): string =>
  `\n\n${head ? `${head}\n\n` : ''}${dedent(inner)}\n\n`;

const sideToMarkdown = (_: string, attrs: string, inner: string): string => {
  const title = TITLE_ATTR.exec(attrs)?.[1];
  return block(title ? `**${title}**` : undefined, inner);
};

const wrapperToMarkdown = (_: string, _name: string, attrs: string, inner: string): string => {
  const caption = CAPTION_ATTR.exec(attrs)?.[1];
  return block(caption ? `図：${caption}` : undefined, inner);
};

const terminalToMarkdown = (_: string, name: string, attrs: string, inner: string): string => {
  const caption = CAPTION_ATTR.exec(attrs)?.[1];
  const prompt = PROMPT_ATTR.exec(attrs)?.[1];
  const kind = name === 'Talk' ? '実際の返事' : '実際の出力';
  return block(
    `${kind}${caption ? `（${caption}）` : ''}：${prompt ? `\n\n${quote([prompt])}` : ''}`,
    inner,
  );
};

const fileToMarkdown = (_: string, attrs: string, inner: string): string => {
  const name = NAME_ATTR.exec(attrs)?.[1] ?? '';
  const label = LABEL_ATTR.exec(attrs)?.[1];
  return block(label ? `**${label}**（${name}）` : `**${name}**`, inner);
};

const askToMarkdown = (_: string, attrs: string, inner: string): string =>
  block(`**${QUESTION_ATTR.exec(attrs)?.[1] ?? ''}**`, inner);

const sceneToMarkdown = (_: string, attrs: string): string =>
  `図：${SAY_ATTR.exec(attrs)?.[1] ?? ''}`;

const screenToMarkdown = (_: string, attrs: string): string => {
  const caption = CAPTION_ATTR.exec(attrs)?.[1];
  const alt = ALT_ATTR.exec(attrs)?.[1] ?? '';
  return `\n\n実際の画面${caption ? `（${caption}）` : ''}：${alt}\n\n`;
};

export interface MarkdownExportInput {
  readonly title: string;
  readonly description: string;
  readonly url: string;
  /** 検証の記録（例: 2026-11-01（Claude Code 2.1.325）） */
  readonly verified: string;
  readonly sources: readonly string[];
  /** MDX の本文（frontmatter を除いたもの） */
  readonly body: string;
}

export const toMarkdownExport = (input: MarkdownExportInput): string => {
  const body = input.body
    .replace(IMPORT_LINE, '')
    .replace(CALLOUT, calloutToQuote)
    .replace(TERMINAL, terminalToMarkdown)
    .replace(FILE, fileToMarkdown)
    .replace(SCREEN, screenToMarkdown)
    .replace(SIDE, sideToMarkdown)
    .replace(ASK, askToMarkdown)
    .replace(WRAPPER, wrapperToMarkdown)
    .replace(TROUBLE_OPEN, '\n## 気になったときに開く\n')
    .replace(SCENE, sceneToMarkdown)
    .replace(STORY_LINE, '')
    .replace(EXTRA_BLANK_LINES, '\n\n')
    .trim();
  return [
    `# ${input.title}`,
    '',
    `> ${input.description}`,
    '',
    `- URL: ${input.url}`,
    `- 検証: ${input.verified}`,
    ...input.sources.map((s) => `- 出典: ${s}`),
    '',
    body,
    '',
  ].join('\n');
};
