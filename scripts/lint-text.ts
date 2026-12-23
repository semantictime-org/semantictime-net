// 記事の文章の検査（textlint）。Windows の npm は cmd でスクリプトを動かすので、find や sh を使わず Node で探す。
// 使い方: node scripts/lint-text.ts。違反があれば内容を出力して exit 1。
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createLinter, loadLinterFormatter, loadTextlintrc } from 'textlint';

const ARTICLES_DIR = 'src/content/articles';
const ARTICLE_FILE = /\.mdx?$/;
// MDX の import の行は文ではないので、空行に置き換えてから検査する（行番号は変えない）。
// 並んだ import が1つの段落とみなされ、一文が長すぎると判定されるのを防ぐ
const IMPORT_LINE = /^import\s.+$/gm;
// Terminal と Talk の中は実際の出力をそのまま写したもの。直せないので、同じく空行にして検査から外す
const TERMINAL = /^[ \t]*<(Terminal|Talk)\b[\s\S]*?^[ \t]*<\/\1>/gm;
const blankLines = (block: string): string => block.replace(/[^\n]/g, '');

const files = readdirSync(ARTICLES_DIR, { recursive: true, encoding: 'utf8' })
  .filter((path) => ARTICLE_FILE.test(path))
  .map((path) => join(ARTICLES_DIR, path));

if (files.length === 0) {
  console.log('文章の検査: 対象の記事なし');
} else {
  const linter = createLinter({ descriptor: await loadTextlintrc() });
  const results = await Promise.all(
    files.map((file) =>
      linter.lintText(
        readFileSync(file, 'utf8').replace(IMPORT_LINE, '').replace(TERMINAL, blankLines),
        file,
      ),
    ),
  );
  const formatter = await loadLinterFormatter({ formatterName: 'stylish' });
  const output = formatter.format(results);
  if (output) console.log(output);
  if (results.some((r) => r.messages.length > 0)) process.exitCode = 1;
}
