import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
  evaluateGate,
  parseAgentReport,
  parseCodeOwners,
  uncheckVerification,
  type ChangedArticle,
} from '../../src/lib/verification-gate';
import { SITE } from '../../site.config';

const OWNER = 'semantictime';
const BOT = 'semantictime-bot';

type Mark = ' ' | 'x' | 'X';

const body = (mark: Mark, sourcesMark: Mark = ' '): string =>
  [
    '## 変更内容',
    '',
    '## 確認事項',
    '',
    '<!-- verification:start -->',
    `- [${mark}] 実機で検証した`,
    `- [${sourcesMark}] 一次情報の出典を確かめた`,
    '<!-- verification:end -->',
    '',
    '- [x] 雇用先の情報を含まない',
  ].join('\n');

const published = (id: string): ChangedArticle => ({
  id,
  headDraft: false,
  verification: 'hands-on',
});
const draft = (id: string): ChangedArticle => ({ id, headDraft: true, verification: 'hands-on' });
const news = (id: string): ChangedArticle => ({ id, headDraft: false, verification: 'sources' });

const gate = (changed: readonly ChangedArticle[], prBody: string, editorLogin: string | null) =>
  evaluateGate({
    changedArticles: changed,
    body: prBody,
    editorLogin,
    codeOwner: OWNER,
    agent: null,
  });

describe('正常系', () => {
  test('T011: 人が印を付けていれば合格', () => {
    const r = gate([published('claude-code/a')], body('x'), OWNER);
    expect(r).toMatchObject({ required: true, passed: true });
  });

  test('T012: 記事に関係のない PR は対象外', () => {
    const r = gate([], body(' '), null);
    expect(r).toMatchObject({ required: false, passed: true });
  });

  test('T013: 下書きだけの変更は対象外', () => {
    const r = gate([draft('claude-code/a'), draft('claude-code/b')], body(' '), null);
    expect(r).toMatchObject({ required: false, passed: true });
  });

  test('T014: 大文字の X でも合格', () => {
    expect(gate([published('claude-code/a')], body('X'), OWNER).passed).toBe(true);
  });
});

describe('異常系', () => {
  test('T111: 印がなければ不合格', () => {
    expect(gate([published('claude-code/a')], body(' '), OWNER).passed).toBe(false);
  });

  test('T112: 本文が一度も編集されていなければ（editor が null）不合格', () => {
    expect(gate([published('claude-code/a')], body('x'), null).passed).toBe(false);
  });

  test('T113: 印を付けたのがボットなら不合格', () => {
    expect(gate([published('claude-code/a')], body('x'), BOT).passed).toBe(false);
  });

  test('T115: 公開済みの記事の本文だけを直す PR も対象になる', () => {
    const r = gate([published('claude-code/a')], body(' '), OWNER);
    expect(r).toMatchObject({ required: true, passed: false });
  });

  test('T116: 下書きを公開に切り替えた PR で印がなければ不合格', () => {
    expect(gate([published('claude-code/a')], body(' '), null).passed).toBe(false);
  });

  test('T117: チェックボックスの行がなければ不合格', () => {
    const noLine = body('x').replace('- [x] 実機で検証した', '');
    expect(gate([published('claude-code/a')], noLine, OWNER).passed).toBe(false);
  });

  test('T118: 下書きの追加と公開記事の修正を含めば対象になる', () => {
    const r = gate([draft('claude-code/a'), published('claude-code/b')], body(' '), OWNER);
    expect(r).toMatchObject({ required: true, passed: false });
  });

  test('T119: 決まった節の外の印は数えない', () => {
    const outside = ['- [x] 実機で検証した', body(' ')].join('\n');
    expect(gate([published('claude-code/a')], outside, OWNER).passed).toBe(false);
  });

  test('節の終わりの目印がなければ不合格', () => {
    const unclosed = body('x').replace('<!-- verification:end -->', '');
    expect(gate([published('claude-code/a')], unclosed, OWNER).passed).toBe(false);
  });

  test('不合格のときは理由を返す', () => {
    const r = gate([published('claude-code/a')], body('x'), BOT);
    expect(r.reason).toContain(BOT);
  });
});

describe('2 種類の印と、ニュースの扱い（T307〜T310）', () => {
  test('T307: 実機で検証した記事だけなら、実機の印で合格', () => {
    expect(gate([published('claude-code/a')], body('x'), OWNER).passed).toBe(true);
  });

  test('T308: ニュースだけなら、印がなくても合格（対象外）', () => {
    const r = gate([news('news/a')], body(' '), null);
    expect(r).toMatchObject({ required: false, passed: true });
  });

  test('T308b: ニュース以外で出典で確かめた記事は、出典の印が要る', () => {
    const r = gate([news('ai-basics/a')], body('x'), OWNER);
    expect(r.passed).toBe(false);
    expect(r.reason).toContain('一次情報の出典を確かめた');
  });

  test('T309: ニュースと手順の記事を含む PR は、実機の印だけで合格', () => {
    const r = gate([published('claude-code/a'), news('news/a')], body('x'), OWNER);
    expect(r.passed).toBe(true);
  });

  test('T309b: ニュースと手順の記事を含む PR は、印がなければ不合格（実機の印を求める）', () => {
    const r = gate([published('claude-code/a'), news('news/a')], body(' '), OWNER);
    expect(r.passed).toBe(false);
    expect(r.reason).toContain('実機で検証した');
    expect(r.reason).not.toContain('一次情報の出典を確かめた');
  });

  test('T310: 印があっても、付けたのがボットなら不合格', () => {
    const r = gate([published('claude-code/a'), news('news/a')], body('x', 'x'), BOT);
    expect(r.passed).toBe(false);
  });
});

describe('parseAgentReport（コミットの末尾に書いたエージェントの確認の結果）', () => {
  test('Agent-Verified に、確かめた種類をカンマ区切りで書く', () => {
    const message =
      'content: x\n\nbody\n\nAgent-Verified: hands-on, sources\nCo-Authored-By: a <b>';
    expect(parseAgentReport(message)).toEqual({
      verified: ['hands-on', 'sources'],
      needsHuman: null,
    });
  });

  test('Needs-Human に、人に見てほしい理由を書く', () => {
    const message = 'content: x\n\nAgent-Verified: sources\nNeeds-Human: 公式のページが開けない';
    expect(parseAgentReport(message)).toEqual({
      verified: ['sources'],
      needsHuman: '公式のページが開けない',
    });
  });

  test('書いていなければ何も確かめていない。知らない種類は数えない', () => {
    expect(parseAgentReport('content: x')).toEqual({ verified: [], needsHuman: null });
    expect(parseAgentReport('x\n\nAgent-Verified: guess').verified).toEqual([]);
  });
});

describe('エージェントの確認（公開前の期間）', () => {
  const withAgent = (
    changed: readonly ChangedArticle[],
    agent: { verified: readonly ('hands-on' | 'sources')[]; needsHuman: string | null },
    prBody = body(' '),
    editorLogin: string | null = null,
  ) =>
    evaluateGate({ changedArticles: changed, body: prBody, editorLogin, codeOwner: OWNER, agent });

  test('要る種類をすべてエージェントが確かめていれば、印なしで合格', () => {
    const r = withAgent([published('claude-code/a'), news('ai-basics/a')], {
      verified: ['hands-on', 'sources'],
      needsHuman: null,
    });
    expect(r.passed).toBe(true);
    expect(r.reason).toContain('エージェントが確認済み');
  });

  test('確かめていない種類があれば、人の印を求める', () => {
    const r = withAgent([published('claude-code/a')], { verified: ['sources'], needsHuman: null });
    expect(r.passed).toBe(false);
    expect(r.reason).toContain('実機で検証した');
  });

  test('人に見てほしい理由があれば、確かめた種類があっても人の印を求め、理由を示す', () => {
    const r = withAgent([news('ai-basics/a')], {
      verified: ['sources'],
      needsHuman: '公式のページが開けない',
    });
    expect(r.passed).toBe(false);
    expect(r.reason).toContain('公式のページが開けない');
  });

  test('人に見てほしい理由があっても、コードオーナーが印を付ければ合格', () => {
    const r = withAgent(
      [news('ai-basics/a')],
      { verified: [], needsHuman: '公式のページが開けない' },
      body(' ', 'x'),
      OWNER,
    );
    expect(r.passed).toBe(true);
  });
});

describe('uncheckVerification（push があったら印を外す）', () => {
  test('T120: 節の中の印だけを外し、ほかのチェックは残す', () => {
    const result = uncheckVerification(body('x'));
    expect(result).toBe(body(' '));
    expect(result).toContain('- [x] 雇用先の情報を含まない');
  });

  test('T311: 2 種類の印を両方外す', () => {
    expect(uncheckVerification(body('x', 'X'))).toBe(body(' ', ' '));
  });

  test('印がなければ本文を変えない', () => {
    expect(uncheckVerification(body(' '))).toBe(body(' '));
  });
});

describe('コードオーナー', () => {
  test('CODEOWNERS から全体のコードオーナーを読む', () => {
    expect(parseCodeOwners('# comment\n* @alice\n/docs/ @bob\n')).toEqual(['alice']);
  });

  test('T015: site.config.ts の codeOwner と .github/CODEOWNERS が一致する', () => {
    const codeowners = readFileSync('.github/CODEOWNERS', 'utf8');
    expect(parseCodeOwners(codeowners)).toEqual([SITE.codeOwner]);
  });
});
