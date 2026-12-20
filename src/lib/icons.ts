// 記事の図と一覧に添えるアイコン（DESIGN.md「アイコン」）。Lucide の形を、ビルド時に SVG の文字列にする。
// 本文から使える名前は、ここに並べたものだけ。知らない名前はビルドを止める。
import {
  Bot,
  Brain,
  Check,
  CircleCheck,
  Clock,
  Cloud,
  Coins,
  Cpu,
  Database,
  FilePen,
  FileText,
  Folder,
  Gauge,
  Globe,
  Info,
  KeyRound,
  Laptop,
  Layers,
  Lightbulb,
  ListChecks,
  MessageSquare,
  Package,
  Plug,
  Puzzle,
  RefreshCw,
  Repeat,
  Search,
  Server,
  Settings,
  ShieldCheck,
  Sparkles,
  Terminal,
  TriangleAlert,
  User,
  X,
  Zap,
} from 'lucide';

type IconNode = typeof Clock;

const ICONS: Readonly<Record<string, IconNode>> = {
  bot: Bot,
  brain: Brain,
  check: Check,
  'circle-check': CircleCheck,
  clock: Clock,
  cloud: Cloud,
  coins: Coins,
  cpu: Cpu,
  database: Database,
  'file-pen': FilePen,
  'file-text': FileText,
  folder: Folder,
  gauge: Gauge,
  globe: Globe,
  info: Info,
  'key-round': KeyRound,
  laptop: Laptop,
  layers: Layers,
  lightbulb: Lightbulb,
  'list-checks': ListChecks,
  'message-square': MessageSquare,
  package: Package,
  plug: Plug,
  puzzle: Puzzle,
  'refresh-cw': RefreshCw,
  repeat: Repeat,
  search: Search,
  server: Server,
  settings: Settings,
  'shield-check': ShieldCheck,
  sparkles: Sparkles,
  terminal: Terminal,
  'triangle-alert': TriangleAlert,
  user: User,
  x: X,
  zap: Zap,
};

/** 使えるアイコンの名前（記事の frontmatter の icon の検査に使う） */
export const ICON_NAMES: readonly string[] = Object.keys(ICONS);

const attrs = (props: Readonly<Record<string, string | number | undefined>>): string =>
  Object.entries(props)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => ` ${k}="${String(v)}"`)
    .join('');

const iconNode = (name: string): IconNode => {
  const node = ICONS[name];
  if (!node) {
    throw new Error(`アイコン「${name}」はない（使える名前：${Object.keys(ICONS).join(', ')}）`);
  }
  return node;
};

/** 名前のアイコンを、読み上げから隠した SVG の文字列にする */
export const iconSvg = (name: string): string => {
  const inner = iconNode(name)
    .map(([tag, props]) => `<${tag}${attrs(props)}/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`;
};

/** icons="clock, package" の形の属性を、名前の配列にする。知らない名前があれば止める */
export const parseIcons = (value: string | undefined): readonly string[] => {
  const names = (value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  names.forEach(iconNode);
  return names;
};

const LI_OPEN = /<li\b[^>]*>/g;

/** 一覧の各項目の先頭にアイコンを入れる。1つだけなら全項目に同じものを入れる */
export const withItemIcons = (html: string, icons: readonly string[]): string => {
  if (icons.length === 0) return html;
  let index = 0;
  return html.replace(LI_OPEN, (open) => {
    const name = icons.length === 1 ? icons[0] : icons[index];
    index += 1;
    return name ? `${open}<span class="item-icon">${iconSvg(name)}</span>` : open;
  });
};
