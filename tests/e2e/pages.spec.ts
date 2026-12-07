import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// テスト方針の画面幅（スマートフォンから大きな画面まで）
const WIDTHS = [320, 768, 1024, 1440] as const;
const PAGES = ['/'] as const;

for (const path of PAGES) {
  for (const width of WIDTHS) {
    test(`${path} は幅 ${width}px で横にはみ出さず、アクセシビリティの違反がない`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await expect(page.locator('h1')).toBeVisible();
      // 書体の読み込み中は文字の幅が定まらず、狭い幅で一時的にはみ出すことがあるので待つ
      await page.evaluate(() => document.fonts.ready);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);

      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    });
  }
}

test('書体は外部の /fonts.css から読み込み、見出しと本文に DESIGN.md の書体を使う', async ({
  page,
}) => {
  await page.goto('/');
  const families = await page.evaluate(() => ({
    heading: getComputedStyle(document.querySelector('h1') ?? document.body).fontFamily,
    body: getComputedStyle(document.body).fontFamily,
    inlineFontFaces: [...document.querySelectorAll('style')].filter((s) =>
      s.textContent.includes('@font-face'),
    ).length,
  }));
  expect(families.heading).toContain('Zen Kaku Gothic New');
  expect(families.body).toContain('Noto Sans JP');
  expect(families.inlineFontFaces).toBe(0);
});

test('共通のレイアウト：ヘッダー・本文・フッターがあり、本文へ移動できる', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('banner')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'メイン' })).toBeVisible();
  await expect(page.getByRole('contentinfo')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: '本文へ移動' })).toBeFocused();
});

test('test 環境のビルドは canonical と JSON-LD を持ち、noindex も計測も出さない', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://semantictime.net/',
  );
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await expect(page.locator('script[data-cf-beacon]')).toHaveCount(0);
});

test('書体を読み込む前も、欧文が大きく崩れない（代替の書体を日本語の書体の幅で拡大しない）', async ({
  browser,
}) => {
  const measure = async (blockFonts: boolean) => {
    const page = await browser.newPage();
    if (blockFonts) await page.route('**/_astro/fonts/**', (route) => route.abort());
    await page.goto('/');
    const widths = await page.evaluate(async () => {
      const width = async (font: string, text: string) => {
        // 読み込めるときは読み込みを待つ（読み込めないときは失敗して代替の書体のまま測る）
        await document.fonts.load(font, text).catch(() => []);
        const span = document.createElement('span');
        span.style.cssText = `position:absolute;white-space:nowrap;font:${font}`;
        span.textContent = text;
        document.body.append(span);
        const w = span.getBoundingClientRect().width;
        span.remove();
        return w;
      };
      const body = getComputedStyle(document.body).fontFamily;
      const heading = getComputedStyle(document.querySelector('h1') ?? document.body).fontFamily;
      return {
        body: await width(`16px ${body}`, 'PowerShell Claude Code'),
        heading: await width(`900 32px ${heading}`, 'Claude Code'),
      };
    });
    await page.close();
    return widths;
  };
  const loaded = await measure(false);
  const blocked = await measure(true);
  expect(blocked.body / loaded.body).toBeLessThan(1.3);
  expect(blocked.heading / loaded.heading).toBeLessThan(1.3);
});

test('日本語のラベル（パンくず・記事の情報）は本文の書体で、等幅を使わない', async ({ page }) => {
  await page.goto('/claude-code/hooks-format/');
  await expect(page.locator('.breadcrumbs ol')).toBeVisible();
  const crumbs = await page
    .locator('.breadcrumbs ol')
    .evaluate((el) => getComputedStyle(el).fontFamily);
  expect(crumbs).toContain('Noto Sans JP');
  expect(crumbs).not.toContain('Plex Mono');
});
