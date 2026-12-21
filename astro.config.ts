import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig, fontProviders } from 'astro/config';

// 記事の URL → 最後に変えた日（検証日と公開日の新しいほう。JSON-LD の dateModified と同じ決め方）。
// sitemap の lastmod に使う。設定ファイルからは astro:content を読めないので、frontmatter の日付だけを読む
const articleDir = 'src/content/articles';
const lastmod = new Map(
  readdirSync(articleDir, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.mdx'))
    .map((f) => {
      const text = readFileSync(`${articleDir}/${f}`, 'utf8');
      const dates = ['publishedAt', 'verifiedAt'].map(
        (k) => new RegExp(`^${k}: (\\d{4}-\\d{2}-\\d{2})`, 'm').exec(text)?.[1] ?? '',
      );
      const url = `https://semantictime.net/${f.replace(/\\/g, '/').replace(/\.mdx$/, '')}/`;
      return [url, dates.sort().at(-1) ?? ''] as const;
    })
    .filter(([, d]) => d),
);

// 本番のサイト設定。コンテンツ・CSP・統合は Task 2.2 以降で足していく。
// 書体は DESIGN.md の4書体。ビルド時に取得して自前で配信する（外部へのリクエストを出さない）。
export default defineConfig({
  site: 'https://semantictime.net',
  output: 'static',
  build: { inlineStylesheets: 'never' },
  // 404 は sitemap に入れない（T064）。下書きは本番では作らないので入らない（T051）
  integrations: [
    mdx(),
    sitemap({
      filter: (page) => !page.endsWith('/404/'),
      serialize: (item) => {
        const date = lastmod.get(item.url);
        return date ? { ...item, lastmod: date } : item;
      },
    }),
  ],
  // CSP は <meta> で出す（設計書 6.2）。frame-ancestors は <meta> で使えないので _headers の X-Frame-Options で代える
  security: {
    csp: {
      scriptDirective: {
        // Pagefind は WebAssembly を使う。計測は Cloudflare Web Analytics のビーコン
        resources: ["'self'", "'wasm-unsafe-eval'", 'https://static.cloudflareinsights.com'],
      },
      directives: [
        "default-src 'self'",
        "connect-src 'self' https://cloudflareinsights.com",
        "img-src 'self' data:",
        "font-src 'self'",
        "worker-src 'self' blob:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
    },
  },
  // コードの色付けは Prism（クラスで色を付ける。Shiki のインラインスタイルは CSP に合わないため。設計書 1.2）
  markdown: { syntaxHighlight: 'prism' },
  fonts: [
    {
      name: 'Anton',
      cssVariable: '--font-anton-face',
      provider: fontProviders.google(),
      weights: [400],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['Impact', 'sans-serif'],
    },
    {
      name: 'Zen Kaku Gothic New',
      cssVariable: '--font-zen-kaku-face',
      provider: fontProviders.google(),
      weights: [900],
      styles: ['normal'],
      subsets: ['japanese', 'latin'],
      fallbacks: ['sans-serif'],
      // 代替の書体を、日本語の字の幅に合わせて拡大しない。Astro は Arial を約2倍に広げて合わせるため、
      // 読み込み終わるまでの間、欧文だけが2倍ほどの大きさで出てしまう（日本語は OS の書体で出るので影響しない）
      optimizedFallbacks: false,
    },
    {
      // 本文はかなを等幅で組む Noto Sans JP（デジタル庁のデザインシステムと同じ）。
      // 読み込めないときは OS の日本語書体を使う（Windows の游ゴシックは Medium を名指しする。Regular は細く見えるため）
      name: 'Noto Sans JP',
      cssVariable: '--font-noto-sans-jp-face',
      provider: fontProviders.google(),
      weights: [400, 700],
      styles: ['normal'],
      subsets: ['japanese', 'latin'],
      fallbacks: ['Hiragino Sans', 'Yu Gothic Medium', 'Meiryo', 'sans-serif'],
      // 代替の書体を、日本語の字の幅に合わせて拡大しない。Astro は Arial を約2倍に広げて合わせるため、
      // 読み込み終わるまでの間、欧文だけが2倍ほどの大きさで出てしまう（日本語は OS の書体で出るので影響しない）
      optimizedFallbacks: false,
    },
    {
      name: 'IBM Plex Mono',
      cssVariable: '--font-plex-mono-face',
      provider: fontProviders.google(),
      weights: [400, 500],
      styles: ['normal'],
      subsets: ['latin'],
      // 等幅の欄（パンくず、記事の情報）に混じる日本語は、等幅の書体にないので代わりの書体で出る。
      // monospace に任せると Windows では MS ゴシックになるため、本文と同じ日本語の書体を先に置く
      fallbacks: [
        'Noto Sans JP',
        'Hiragino Sans',
        'Yu Gothic Medium',
        'Meiryo',
        'ui-monospace',
        'monospace',
      ],
    },
  ],
});
