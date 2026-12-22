import { expect, test } from '@playwright/test';

// 冒頭の帯が1画面目を占めないこと（2026-12-20：帯を低くした）。本文の頭の位置を、画面の上からの px で見る
// 目安：トップは画面の上半分、記事と一覧は 1 画面目のうちに本文の頭（記事は「要点」）が入る。
// テスト用の記事では、帯に「公式の変更を確認した時刻」の行が入る（本番と同じ）ので、その分を含めた値にする。
// トップの本文の頭は「レベルの順に学ぶ」（2026-12-21 から。それまでは「目的から探す」のカード）。
// 変える前（2026-12-20）は、トップ 614px／991px、記事 513px／710px、一覧 581px／493px だった
const CASES = [
  // トップは 2026-12-22 から、冒頭に立体の街を置く（画面の高さから少し引いた大きさ。描けない環境では低く戻る）
  { path: '/', target: 'main .body', desktop: 690, mobile: 790 },
  // 記事は 2026-12-22 から、冒頭に題材の場面を置く。その高さの分だけ下がる（要点の頭は 1 画面目に残す）
  { path: '/claude-code/hooks-format/', target: '.prose', desktop: 510, mobile: 770 },
  { path: '/claude-code/', target: 'main .body', desktop: 460, mobile: 520 },
  { path: '/news/', target: 'main .body', desktop: 420, mobile: 420 },
] as const;

for (const { path, target, desktop, mobile } of CASES) {
  for (const [label, size, limit] of [
    ['1280×720', { width: 1280, height: 720 }, desktop],
    ['390×844', { width: 390, height: 844 }, mobile],
  ] as const) {
    test(`${path} は ${label} で、本文の頭が上から ${limit}px 以内に来る`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto(path);
      const top = await page
        .locator(target)
        .first()
        .evaluate((el) => el.getBoundingClientRect().top);
      expect(top).toBeLessThanOrEqual(limit);
    });
  }
}
