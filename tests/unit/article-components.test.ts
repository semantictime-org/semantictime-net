import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, test } from 'vitest';
import DisclosureBox from '../../src/components/disclosure/DisclosureBox.astro';
import Callout from '../../src/components/mdx/Callout.astro';
import Flow from '../../src/components/mdx/Flow.astro';
import Nest from '../../src/components/mdx/Nest.astro';
import Points from '../../src/components/mdx/Points.astro';
import Side from '../../src/components/mdx/Side.astro';
import Stack from '../../src/components/mdx/Stack.astro';
import StatusBanner from '../../src/components/status/StatusBanner.astro';
import VerificationBadge from '../../src/components/verification/VerificationBadge.astro';
import { disclosureOf, verificationRecordOf } from '../../src/lib/article-meta';
import { iconSvg } from '../../src/lib/icons';

const container = await AstroContainer.create();
const NOW = new Date('2026-11-15T03:00:00+09:00');
const VERIFIED_AT = new Date('2026-11-01T00:00:00+09:00');

describe('VerificationBadge', () => {
  test('検証日・状態・版・次の見直し・履歴へのリンクを出す', async () => {
    const record = verificationRecordOf(
      { verification: 'hands-on', verifiedAt: VERIFIED_AT, type: 'how-to', categories: ['coding'] },
      NOW,
    );
    const html = await container.renderToString(VerificationBadge, {
      props: { record, versions: ['Claude Code 2.1.325', 'macOS'], historyHref: '#history' },
    });
    expect(html).toContain('2026.11.01');
    expect(html).toContain('検証済み');
    expect(html).toContain('Claude Code 2.1.325');
    expect(html).toContain('2026.12.31');
    expect(html).toContain('href="#history"');
  });

  test('出典で確かめた記事には見直し日を出さない', async () => {
    const record = verificationRecordOf(
      { verification: 'sources', verifiedAt: VERIFIED_AT, type: 'news', categories: [] },
      NOW,
    );
    const html = await container.renderToString(VerificationBadge, {
      props: { record, versions: [] },
    });
    expect(html).toContain('出典を確認');
    expect(html).not.toContain('次回の見直し');
  });
});

describe('StatusBanner（T077）', () => {
  test('状態と機能の名前を出す', async () => {
    const html = await container.renderToString(StatusBanner, {
      props: { status: 'removed', features: ['Remote Control'] },
    });
    expect(html).toContain('提供が終わった機能：Remote Control');
  });
});

describe('DisclosureBox（T079）', () => {
  test.each([
    ['draft-and-edit', '執筆支援：AI'],
    ['none', 'AI 不使用'],
  ] as const)(
    '%s では「%s」と、検証・編集者と検証日・バージョンを出す',
    async (aiAssisted, label) => {
      const disclosure = disclosureOf({
        aiAssisted,
        author: 'shizukukai',
        verifiedAt: VERIFIED_AT,
        versions: ['Claude Code 2.1.325'],
      });
      const html = await container.renderToString(DisclosureBox, { props: { disclosure } });
      expect(html).toContain(label);
      expect(html).toContain('検証・編集：shizukukai／検証日 2026-11-01・Claude Code 2.1.325');
    },
  );
});

describe('図と構造の部品', () => {
  const list =
    '<ol><li><strong>頼む</strong> 依頼を書く</li><li><strong>整形</strong> 自動で走る</li></ol>';

  test('Flow は一覧を図にし、項目ごとのアイコンと図の説明を付ける', async () => {
    const html = await container.renderToString(Flow, {
      props: { icons: 'message-square, zap', caption: '頼むと整形が走る' },
      slots: { default: list },
    });
    expect(html).toMatch(/<figure[^>]*class="flow/);
    expect(html.match(/class="item-icon"/g)).toHaveLength(2);
    expect(html).toContain('<figcaption');
    expect(html).toContain('頼むと整形が走る');
  });

  test('Stack は一覧を積み重ねた層にし、空きの帯と図の説明を付ける', async () => {
    const html = await container.renderToString(Stack, {
      props: { icons: 'file-text, message-square', caption: '机に積み上がる', rest: 'まだ空き' },
      slots: { default: '<ul><li>一</li><li>二</li></ul>' },
    });
    expect(html).toMatch(/<figure[^>]*class="stack/);
    expect(html.match(/class="item-icon"/g)).toHaveLength(2);
    expect(html).toContain('まだ空き');
    expect(html).toContain('机に積み上がる');
  });

  test('Nest は入れ子の一覧を、入れ子の枠の図にする', async () => {
    const html = await container.renderToString(Nest, {
      props: { caption: '外ほど広く効く' },
      slots: { default: '<ul><li>外<ul><li>内</li></ul></li></ul>' },
    });
    expect(html).toMatch(/<figure[^>]*class="nest/);
    expect(html).toContain('<li>外<ul><li>内</li></ul></li>');
    expect(html).toContain('外ほど広く効く');
  });

  test('Points はアイコンを指定しなければ、全項目にチェックを付ける', async () => {
    const html = await container.renderToString(Points, {
      slots: { default: '<ul><li>一</li><li>二</li></ul>' },
    });
    expect(html.match(/class="item-icon"/g)).toHaveLength(2);
  });

  test('Side は tone に合わせて × か ✓ を付け、題を出す', async () => {
    const bad = await container.renderToString(Side, {
      props: { title: '前', tone: 'bad' },
      slots: { default: '<ul><li>一</li></ul>' },
    });
    const good = await container.renderToString(Side, {
      props: { title: '後', tone: 'good' },
      slots: { default: '<ul><li>一</li></ul>' },
    });
    expect(bad).toContain('前');
    expect(bad).toContain(iconSvg('x'));
    expect(good).toContain('後');
    expect(good).toContain(iconSvg('check'));
  });

  test('Callout は種類のアイコンを、読み上げから隠して出す', async () => {
    const html = await container.renderToString(Callout, {
      props: { type: 'warning', title: '注意' },
      slots: { default: '<p>本文</p>' },
    });
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('注意');
  });
});
