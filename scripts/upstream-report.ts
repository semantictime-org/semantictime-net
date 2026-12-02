// 公式の変更（上流）のうち、記事に関係しそうで、まだ判定していないものを一覧にする（下書きも含む）。
// 使い方: npm run upstream-report。出力を見て src/data/upstream-judgments.yaml に判定を足す（判定は人が決める）。
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'astro/zod';
import { parse } from 'yaml';
import { toJstDate } from '../src/lib/dates.ts';
import { relatedItems } from '../src/lib/upstream.ts';
import { fetchChangelog } from '../src/lib/upstream-fetch.ts';
import { readProducts } from './lib/products.ts';

const ARTICLES_DIR = 'src/content/articles';
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---/;

const vendors = z
  .array(z.object({ id: z.string(), changelogs: z.array(z.string()).default([]) }))
  .parse(parse(readFileSync('src/data/vendors.yaml', 'utf8')));
const features = z
  .array(
    z.object({ id: z.string(), product: z.string(), aliases: z.array(z.string()).default([]) }),
  )
  .parse(parse(readFileSync('src/data/features.yaml', 'utf8')));
const judged = new Set(
  z
    .array(z.object({ id: z.string() }))
    .parse(parse(readFileSync('src/data/upstream-judgments.yaml', 'utf8')))
    .map((j) => j.id),
);
const vendorOf = new Map(readProducts().map((p) => [p.id, p.vendor]));

const articles = readdirSync(ARTICLES_DIR, { recursive: true, encoding: 'utf8' })
  .filter((path) => /\.(md|mdx)$/.test(path))
  .map((path) => {
    const match = FRONTMATTER.exec(readFileSync(join(ARTICLES_DIR, path), 'utf8'));
    const meta = z
      .object({
        title: z.string(),
        verifiedAt: z.coerce.date(),
        features: z.array(z.string()).default([]),
        draft: z.boolean().default(false),
      })
      .parse(parse(match?.[1] ?? ''));
    return { path: path.replaceAll('\\', '/'), ...meta };
  });

const fetched = await Promise.all(vendors.flatMap((v) => v.changelogs).map(fetchChangelog));
const items = fetched.flatMap((f) => f.items);

const lines: string[] = [`# 未判定の公式の変更（${new Date().toISOString()} に取得）`, ''];
for (const f of fetched.filter((x) => !x.ok)) lines.push(`- 取得できなかった: ${f.url}`);

let total = 0;
for (const a of articles) {
  const used = features.filter((f) => a.features.includes(f.id));
  const vendorIds = new Set(used.map((f) => vendorOf.get(f.product)));
  const related = relatedItems(items, {
    aliases: used.flatMap((f) => f.aliases),
    sources: vendors.filter((v) => vendorIds.has(v.id)).flatMap((v) => v.changelogs),
    since: toJstDate(a.verifiedAt),
  }).filter((i) => !judged.has(i.id));
  if (related.length === 0) continue;
  total += related.length;
  lines.push(
    '',
    `## ${a.path}${a.draft ? '（下書き）' : ''}`,
    `${a.title}／検証日 ${toJstDate(a.verifiedAt)}`,
    '',
  );
  for (const i of related) {
    lines.push(`- id: ${i.id}  # ${i.date} ${i.title}`, `  ${i.text}`, `  ${i.url}`);
  }
}
lines.push('', `未判定: ${String(total)} 件`);
console.log(lines.join('\n'));
