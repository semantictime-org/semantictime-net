// 用語の一覧（連載「AI 用語の基礎知識」）に出す、言葉と一言の意味。純粋関数。

/** 動く場面（components/scene/Term）を描いた用語の記事。描いたら ID を足す */
const SCENES: readonly string[] = [
  'ai-basics/what-is-token',
  'ai-basics/what-is-context-window',
  'ai-basics/what-is-agent',
  'ai-basics/what-is-mcp',
];

export const hasTermScene = (id: string): boolean => SCENES.includes(id);

/** 「トークンとは：AI が文章を数える単位」を、言葉と意味に分ける */
export const termOf = (title: string): { readonly word: string; readonly meaning: string } => {
  const [word = title, ...rest] = title.split('：');
  return { word: word.replace(/\s*とは$/, ''), meaning: rest.join('：') };
};
