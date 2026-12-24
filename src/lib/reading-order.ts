// 学ぶ順（学びの路線の駅の順）。公開日の順では「MCP とは」が初級の 1 本目になり、はじめての人に難しいため、人が決めた順をここに書く。
// 製品を行き来しないよう「Claude アプリ → 共通の用語 → Claude Code」の順にまとめる。開発をしない人は、共通の用語までで区切りがつく。
// Claude アプリの9本は、公式の入門コース Claude 101 と同じ流れ（知る → 頼む → つなぐ → 仕上げる → 預ける → 教える → 返事を直す → 仕事のある場所で開く → 1つの仕事を仕上げる）。
// 同じレベルの中でだけ効く。ここにない記事は、この後に公開日の古い順で続く。
export const READING_ORDER: readonly string[] = [
  'claude-app/what-is-claude',
  'claude-app/claude-101-prompts',
  'claude-app/connectors',
  'claude-app/artifacts',
  'claude-app/projects',
  'claude-app/skills',
  'claude-app/better-results',
  'claude-app/where-to-use-claude',
  'claude-app/one-job-start-to-finish',
  'ai-basics/what-is-token',
  'ai-basics/what-is-context-window',
  'ai-basics/what-is-agent',
  'ai-basics/what-is-mcp',
  'claude-code/install-and-first-task',
  'claude-code/claude-md',
  'claude-code/hooks-format',
];

/** 記事を読むとできるようになること（学ぶ順の一覧に、題の下に出す）。1 行で言い切る */
export const GAINS: Readonly<Record<string, string>> = {
  'claude-app/what-is-claude': '自分の仕事から、最初に頼むものを1つ選べる',
  'claude-app/claude-101-prompts': '仕事の頼みごとを、3つの要素で書ける',
  'claude-app/connectors': '予定やファイルを貼らずに、安全な範囲で見てもらえる',
  'claude-app/artifacts': 'メモを、そのまま配れる1枚に仕上げられる',
  'claude-app/better-results': '返事がずれたとき、次の一言を選べる',
  'claude-app/one-job-start-to-finish': '学んだ道具をつないで、1つの仕事を仕上げられる',
  'claude-app/where-to-use-claude': '仕事の置き場所に合わせて、開く所を選べる',
  'ai-basics/what-is-token': '料金と上限が、何で決まるか分かる',
  'ai-basics/what-is-context-window': '長い会話で、前の話を忘れる理由が分かる',
  'ai-basics/what-is-agent': 'AI に任せる作業と、任せない作業を選べる',
  'ai-basics/what-is-mcp': 'AI に道具をつなぐ意味と、注意点が分かる',
  'claude-code/install-and-first-task': '自分の PC で、最初の作業を頼める',
  'claude-code/claude-md': '同じ説明を、毎回しなくて済む',
  'claude-app/projects': '毎回の前提を、書かずに済ませられる',
  'claude-app/skills': '決まった手順を、毎回教えずに済ませられる',
  'claude-code/hooks-format': '整形を、頼まずに済ませられる',
};

/** 学ぶ順のページの入口：いまの目的から、乗る駅を選ぶ */
export const ENTRIES = [
  { want: 'AI を使うのは、はじめて', icon: 'sparkles', id: 'claude-app/what-is-claude' },
  { want: '言葉の意味から知りたい', icon: 'search', id: 'ai-basics/what-is-token' },
  { want: 'Claude Code を入れたい', icon: 'terminal', id: 'claude-code/install-and-first-task' },
  { want: 'くり返しを自動にしたい', icon: 'repeat', id: 'claude-code/hooks-format' },
] as const;
