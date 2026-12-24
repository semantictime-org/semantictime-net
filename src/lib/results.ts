// 記事の冒頭に並べる実物：渡したもの → できたもの。中身は、その記事の中で実際に動かした結果と同じにする。
// できたものは、画面の画像（image：src/assets/screens の名前）、表（table）、まとまり（groups）のどれか1つで見せる。
interface Made {
  readonly label: string;
  readonly image?: { readonly name: string; readonly alt: string };
  readonly table?: {
    readonly head: readonly string[];
    readonly rows: readonly (readonly string[])[];
  };
  readonly groups?: readonly { readonly name: string; readonly items: readonly string[] }[];
}

export interface Result {
  readonly given: { readonly label: string; readonly lines: readonly string[] };
  readonly by: string;
  readonly made: Made;
}

export const RESULTS: Readonly<Record<string, Result>> = {
  '/claude-app/what-is-claude/': {
    given: {
      label: '渡したもの：4行のメモ',
      lines: [
        '1月14日（木）15時から、3階の会議室',
        '前半は会社のしくみ、後半は質問の時間',
        '持ち物は筆記用具だけ',
        '申し込みは1月8日（金）までに総務へ',
      ],
    },
    by: 'Claude と仕上げる',
    made: {
      label: 'できたもの：配れる案内',
      image: {
        name: 'artifact-fixed-top',
        alt: 'できあがった「勉強会のご案内」。日時、場所、持ち物の表と、社員の皆さまへのあいさつが並ぶ。',
      },
    },
  },
  '/claude-app/claude-101-prompts/': {
    given: {
      label: '頼んだ文：3つの要素',
      lines: [
        '【状況】来週、新人向けに説明します',
        '【タスク】次の会議メモの決定事項をまとめてください',
        '【ルール】A4 1枚に収まる長さで、表形式にしてください',
      ],
    },
    by: 'メモを付けて送る',
    made: {
      label: '返ってきたもの：そのまま使える表',
      table: {
        head: ['項目', '決まったこと'],
        rows: [
          ['新しい問い合わせフォーム', '1月10日に公開します'],
          ['公開前の表示確認', 'スマホでの表示を、営業部の3人で確かめます'],
          ['問い合わせへの返信', '2営業日以内の返信を目標にします'],
        ],
      },
    },
  },
  '/claude-app/connectors/': {
    given: {
      label: '頼んだ文：1行だけ',
      lines: ['1月14日の予定と、それぞれの準備を、時刻の順に表にしてください。'],
    },
    by: '予定表を見に行く',
    made: {
      label: '返ってきたもの：その日の準備の表',
      table: {
        head: ['時刻', '予定', '準備'],
        rows: [
          ['10:00', '来客対応（A社、2名）', 'お茶の用意、受付への来訪者の連絡'],
          ['13:00', '総務の定例', '備品の在庫表を画面で共有'],
          ['15:00', '新人向けの勉強会', '案内の印刷、投影の確認'],
        ],
      },
    },
  },
  '/claude-app/artifacts/': {
    given: {
      label: '頼んだ文：直す所を3つ',
      lines: [
        '1. 日時と場所の表を、あいさつ文より上に移す',
        '2. 全員参加にする。申し込みの話は、全部なくす',
        '3. 終わりは16時30分と書く',
      ],
    },
    by: 'そこだけ直す',
    made: {
      label: 'できたもの：直した案内',
      image: {
        name: 'artifact-fixed-top',
        alt: '直した「勉強会のご案内」。日時、場所、持ち物の表が、社員の皆さまへのあいさつより上にある。',
      },
    },
  },
  '/claude-app/projects/': {
    given: {
      label: '一度だけ置いたもの',
      lines: [
        '指示：1行目に、いつ・どこで・何をするか',
        '指示：全体を150字以内にする',
        '資料：研修日程.txt',
      ],
    },
    by: '1行だけ頼む',
    made: {
      label: '「勉強会の案内を書いてください。」の返事',
      groups: [
        {
          name: 'いつ・どこで・何を',
          items: ['1月14日（木）15時から16時30分まで、3階の会議室で、新人向けの勉強会を行います。'],
        },
        {
          name: '持ち物と、資料にないこと',
          items: ['筆記用具をお持ちください。勉強会の内容と申し込み方法は、資料にありません。'],
        },
      ],
    },
  },
  '/claude-app/skills/': {
    given: {
      label: '渡したもの：1週間のメモ',
      lines: [
        '月 問い合わせ 28件（先週32件）',
        '水 棚卸し、終わった',
        '木 勉強会、14人参加',
        '金 足りない4箱の理由を、来週しらべる',
      ],
    },
    by: 'いつもの型で書く',
    made: {
      label: '返ってきたもの：同じ形の週報',
      groups: [
        {
          name: '結論',
          items: [
            '問い合わせは28件に減りましたが（先週比 -4件）、棚卸しでコピー用紙が帳簿より4箱少なく、来週理由を調べます。',
          ],
        },
        { name: '進んだこと', items: ['問い合わせ、棚卸し、勉強会'] },
        { name: '困っていること', items: ['コピー用紙の不足'] },
        { name: '来週', items: ['4箱足りない理由を調べます'] },
      ],
    },
  },
  '/claude-app/where-to-use-claude/': {
    given: {
      label: '散らかったフォルダー',
      lines: [
        '見積_最新.txt',
        '見積_最新2.txt',
        '新しいテキスト.txt',
        '案内（コピー）.txt',
        'scan0012.txt　ほか3つ',
      ],
    },
    by: '案を見て任せる',
    made: {
      label: '整理したあと',
      groups: [
        { name: 'A社', items: ['A社_見積書_2026-11.txt　ほか2つ'] },
        { name: '勉強会', items: ['勉強会_案内_2027-01-14.txt　ほか1つ'] },
        { name: '備品', items: ['備品_棚卸し_12月.txt　ほか1つ'] },
        { name: '要確認', items: ['scan0012.txt'] },
      ],
    },
  },
  '/claude-app/better-results/': {
    given: {
      label: '最初の返事：お願いが5つ',
      lines: [
        '資料の共有や確認は、できるだけ画面上で行う',
        '両面印刷や集約印刷を活用する',
        '印刷前にプレビューで確認する',
        '会議資料は必要な部数だけ用意する',
        '片面が未使用の用紙は、再利用する',
      ],
    },
    by: '4つを見直す',
    made: {
      label: '仕上がり：5秒で読める貼り紙',
      groups: [
        { name: 'お願い', items: ['印刷は両面で', '刷り損じは横の箱へ'] },
        { name: '添えた数字', items: ['11月に注文したA4用紙：60,000枚'] },
        { name: '名前', items: ['総務部'] },
      ],
    },
  },
  '/claude-app/one-job-start-to-finish/': {
    given: {
      label: '頼んだ文：2回だけ',
      lines: [
        '2月18日（2027年）の勉強会の案内を作ってください。',
        '持ち物は筆記用具。進め方は前回と同じ。全員参加。この3つを入れて、仕上げてください。',
      ],
    },
    by: '予定表と資料を見る',
    made: {
      label: 'できたもの：配れる案内',
      table: {
        head: ['項目', '内容'],
        rows: [
          ['日時', '2月18日（木）15時から16時30分'],
          ['場所', '2階の研修室'],
          ['持ち物', '筆記用具'],
          ['テーマ', '電話の受け方'],
        ],
      },
    },
  },
  '/ai-basics/what-is-context-window/': {
    given: { label: '送ったもの：2文字だけ', lines: ['はい'] },
    by: '送って、測る',
    made: {
      label: 'AI が見渡していた量（実測、およそ）',
      table: {
        head: ['中身', 'トークン'],
        rows: [
          ['製品側の指示や、道具の説明など', '19,900'],
          ['会話（「はい」と、その返事など）', '2,000'],
          ['合計', '21,900'],
        ],
      },
    },
  },
  '/claude-code/install-and-first-task/': {
    given: {
      label: '貼るもの：1行だけ',
      lines: ['irm https://claude.ai/install.ps1 | iex'],
    },
    by: '入れて、1つ頼む',
    made: {
      label: '最初の頼みに返ってきたもの',
      groups: [
        {
          name: '頼んだ文',
          items: ['このフォルダーに何があるか、ざっと説明して'],
        },
        {
          name: '返事の一部',
          items: [
            'ネットショップのカート計算を例にした小さな Node.js プロジェクトが入っています。',
            '今のままでは動かない可能性が高いです。',
          ],
        },
      ],
    },
  },
  '/ai-basics/what-is-token/': {
    given: {
      label: '数えた文：同じ内容の案内',
      lines: [
        '日本語：1月14日（木）の15時から16時30分まで、3階の会議室で…',
        '英語：We will hold a study session for new employees…',
      ],
    },
    by: '数えてみる',
    made: {
      label: '文字数は3倍違うのに、同じ数（実測）',
      table: {
        head: ['文', '文字数', 'トークン'],
        rows: [
          ['日本語', '113', '103'],
          ['英語', '354', '103'],
        ],
      },
    },
  },
  '/ai-basics/what-is-agent/': {
    given: { label: '頼んだ文：1行だけ', lines: ['テストが落ちているので直して'] },
    by: 'あとは任せる',
    made: {
      label: 'AI が自分で選んだ順',
      groups: [
        { name: '1. 調べる', items: ['テストを動かし、失敗の理由を見つける'] },
        { name: '2. 道を変える', items: ['書き換えを止められ、別の道具で直す'] },
        { name: '3. 確かめる', items: ['もう一度テストし、2件とも通ったと報告する'] },
      ],
    },
  },
  '/ai-basics/what-is-mcp/': {
    given: {
      label: '聞いたこと：同じ1文',
      lines: ['1月の勉強会は、どこで、何時からですか。'],
    },
    by: 'つないで聞く',
    made: {
      label: '返ってきた答え',
      groups: [
        { name: 'つなぐ前', items: ['手元の情報に記載がなく、お答えできません。'] },
        {
          name: 'メモのフォルダーをつないだあと',
          items: ['1月の勉強会（新人向け）は、1月14日（木）に2階の研修室で15時からです。'],
        },
      ],
    },
  },
  '/claude-code/claude-md/': {
    given: { label: '頼んだ文：1行だけ', lines: ['/init 日本語で書いて'] },
    by: '下書きができる',
    made: {
      label: 'できた CLAUDE.md（一部）',
      groups: [
        { name: 'コマンド', items: ['テスト全体: npm test', 'Lint: npm run lint'] },
        {
          name: '構成と規約',
          items: ['コードコメントとテスト名は日本語で書かれています。'],
        },
      ],
    },
  },
  '/claude-code/hooks-format/': {
    given: {
      label: 'Claude が書いた行',
      lines: ["export const farewell = 'さようなら';"],
    },
    by: '直後に整う',
    made: {
      label: 'ファイルに残った行',
      groups: [
        {
          name: '頼まなくても、クォートがそろう',
          items: ['export const farewell = "さようなら";'],
        },
      ],
    },
  },
};
