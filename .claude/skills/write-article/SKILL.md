---
name: write-article
description: semantictime.net の記事を下書きするときの手順と決まり。記事を書く、下書きを作る、記事を直す、新しいページを追加する、といった依頼のときに使う。置き場所、frontmatter、書き方、検証との分担、push までを扱う。
---

# 記事を書く（semantictime.net）

記事は「人が実機で確かめたこと」を載せる場所。Claude は下書きと整理を担い、検証と公開の判断は人（shizukukai）が行う。

## 1. 始める前に

- ブランチは `content/<slug>` を main から作る。PR は push すると GitHub App が作るので、自分では作らない。
- 1日1本は目標で、上限ではない。急がせない。
- 扱う機能が `src/data/features.yaml` にあるか確かめる。なければ、記事より先に機能を追加する（別の `fix/` ブランチ）。

## 2. 置き場所

`src/content/articles/<product>/<slug>.mdx`（ニュースは `src/content/articles/news/<slug>.mdx`）

- `<product>` は frontmatter の `products` の先頭と同じにする。値は `src/data/products.yaml` の `id`（例 `claude-code` `claude-api` `chatgpt` `codex` `gemini` `midjourney`）。
- 新しい製品を扱うときは、先に `products.yaml` に製品（`id`・`name`・`vendor`・2 文字の `code`・`categories`）を足す。
- `<slug>` は英小文字・数字・ハイフンだけ（例 `hooks-format-on-save`）。

## 3. frontmatter

```yaml
---
title: Hooks で、保存のたびに整形を走らせる # 80 字まで
description: ファイルを書き換えたあとに… # 50〜160 字。検索結果に出る文
type: how-to # tutorial / how-to / reference / explanation / troubleshooting / comparison / news / landing
products: [claude-code] # 先頭がその記事の路線（置き場所）。ニュースは [] でもよい
stationNo: 7 # 記事番号（CC07 の 07）。その製品の最大の番号 + 1 を一度だけ付け、以後変えない。ニュースは書かない
verification: hands-on # hands-on（手元で検証）か sources（一次情報の出典で確認。ニュースは必ずこれ）
roles: [developer] # developer / business
level: intermediate # beginner / intermediate / advanced
features: [hooks] # features.yaml の id
draft: true # 人が実機で確かめるまでは true のまま
publishedAt: 2026-11-15 # 公開する日（JST）。未来の日付や、既存の記事より前の日付は CI で失敗する
verifiedAt: 2026-11-15 # 人が実機で確かめた日。公開前に確かめたなら publishedAt より前でよい
verifiedWith: # hands-on のときは必須
  claudeCode: 2.1.325 # 確かめた版。model・apiVersion・version（ほかの製品の版）でもよい（最低1つ）
sources:
  - https://code.claude.com/docs/en/hooks
owner: shizukukai
aiAssisted: draft # Claude が下書きしたら draft。人が大きく書き直したら draft-and-edit
---
```

- `changes` は `type: news` のときだけ書く。各項目の `product` は products.yaml の `id`。
- ニュースの「対応が必要な人」の表は書かない。読者がすることは、変更ごとの `action` に1文で書く（例は `src/content/articles/news/2026-w49.mdx` の `changes`）。当てはまる使い方は「〜なら、」で文の頭に入れる。`breaking: true` の変更には `action` が必須（ないとビルドで失敗する）。`action` の中でバッククォートで囲んだ語はコードとして出る（`title` は囲まずに書く）。
- 冒頭の「今週はこの3つ」に出す変更に `pick: true` を付ける（3件まで）。読む人の多いものを選ぶ。提供が終わる・終わったモデルを先に、次に目立つ新機能。
- 読む順は記事ではなく `products.yaml` の `route` に slug を足して決める。入れ替えても `stationNo` と URL は変えない（入れ替えた日を `routeUpdated` に書く）。
- 公開のあとに確かめ直したら、`history` に1行足す（`- { date: 2026-12-20, note: 手元で再検証した。手順 3 を v2.2 に合わせて直した。 }`）。いちばん新しい `date` は `verifiedAt` と同じにする（違うとビルドで失敗する）。
- `verifiedAt` と `verifiedWith` は、確かめた結果を書く欄。公開前の期間は、Claude が CLAUDE.md の「エージェントの確認」の手順で確かめた結果も書いてよい。Claude が自分で動かしていない内容を「検証した」と書かない。分からないときは人に聞く。

## 4. 書き方

- **公式の文章を転載しない。** 自分の言葉で書き直す。引用は必要最小限にし、出典を `sources` と本文の両方に示す。
- 文体はですます調。箇条書きも、文になっていればですます調にする（名詞だけの項目は体言止めでよい）。一文は短く、読点は3つまで。`npm run lint:text`（textlint の技術文書向けの規則）を通す。
- 結論を先に書く。手順は番号つきの箇条書きにし、1つの手順で1つの操作にする。
- **つながりを書く**（DESIGN.md「書き方」）。短さより、読み手が行間を補わずに済むことを優先する。
  - 手順や注意には、必要なら理由を半文添える（「PATH を読み直させるため、PowerShell を開き直します」）。
  - 段落は3文・120字まで。超えると本文の検査（`long-paragraph`）で失敗する。超えたら、表や手順に分けられないか考える。
  - 節（`##`）は、その節で何が分かるかを1文で言ってから、箇条書き・表・コードに入ってよい。
  - 本文（コードを除く）は 800 字を目安にする。ハウツーで超えたら、記事を分ける。現行仕様の記事は表が主なので、目安から外してよい。
  - 冒頭は「## 要点」（3〜5行）と「## たとえば」（読者の作業に近い具体例を、文で1〜3文）から始める。要点は description の言い換えにしない。手順の記事は、そのあとに所要時間・用意するもの・前に読む記事を置く（手順の一覧は目次と重なるので書かない）。
  - **読ませる前に、見せる**（DESIGN.md「書き方」）。文を書く前に、次の部品にできないか考える。同じことを図と文の両方で書かない。
    - 仕組み・順序（3〜5段）→ `<Flow icons="…" caption="図の内容を一文で">` で番号つきの一覧を包む。各項目は `**題** 一言`。
    - 要点 → `<Points>` で箇条書きを包む。
    - 所要時間・用意するもの・前に読む記事 → `<Facts icons="clock, package, …">` で `**所要時間** 10分` の形の箇条書きを包む。
    - 前と後、ないときとあるとき → `<Compare>` の中に `<Side title="…" tone="bad">` と `<Side title="…" tone="good">`。
    - アイコンの名前は `src/lib/icons.ts` の一覧から選ぶ。知らない名前はビルドで失敗する。
    - 部品の中の一覧の前後には空行を入れる（入れないと Markdown として読まれない）。`<Compare>` と `<Side>` は字下げしない（字下げと一覧の位置がずれると、MDX が読み違えてビルドが止まる）。部品はファイルの先頭で `import` する（例は `tests/fixtures/articles/claude-code/hooks-format.mdx`）。
  - 矢印や全角の空白でそろえたコードブロックの図は使わない（Flow にする）。
  - 表は2〜3列にとどめ、1列目を「その行の題」にする（狭い画面では行ごとのカードになる）。
  - 用語は読者が検索する言葉で書く（インストール、権限、外部ツール）。言い換えるなら、最初の1回は元の言葉を添える。
  - 困ったときは「症状 → 見るところ」の形で並べる。
  - 図や画面写真には、内容を一文で書いた説明（代替テキスト）を付ける。
- 版や日付で変わる値（料金、上限、モデル名）は、本文に固定で書かず、出典にリンクする。
- 使えるコンポーネントは `<Callout>`・`<Flow>`・`<Points>`・`<Facts>`・`<Compare>`・`<Side>` だけ。それ以外の JSX や生の HTML（`<script>` など）は、本文の検査で失敗する。
- 内部リンクは `/claude-code/hooks/` の形で書く。存在しないページへのリンクは失敗する。
- 実名、雇用先の名前、社内の情報、顧客の事例は書かない。著者は shizukukai。

## 5. 人との分担

1. Claude：`draft: true` で下書きし、push する。
2. 人：手元で手順を動かして確かめる。結果（確かめた日、版、直すべき点）を Claude に伝える。
3. Claude：結果を反映し、`verifiedAt`・`verifiedWith` を更新し、公開するときは `draft: false` にして push する。
4. 人：PR 本文の検証の節で、記事の verification に合う印（hands-on は「実機で検証した」、sources は「一次情報の出典を確かめた」）を付け、Squash でマージする。push のたびに印は自動で外れる。公開前の期間は、Claude の確認（`Agent-Verified`）で通り、`Needs-Human` のときだけ人が印を付ける（CLAUDE.md）。

### まとめて公開するとき（サイトの公開前など）

- 下書き（`draft: true`）は、製品ごとにまとめて1つの PR にしてよい。記事番号と route の更新が1つの PR の中で決まるので、PR どうしでぶつからない。
- 下書きだけの PR と、ニュース（`news/`）だけの PR は検証ゲートの対象外なので、人の印なしでマージされる。
- 検証が済んだ記事は、`verifiedAt` に実際に確かめた日を書く。公開日より前でよい。
- 公開する日には「公開する PR」を1本作る。検証が済んだ記事だけを `draft: false` にし、`publishedAt` をその日にする。公開する記事の一覧と各記事の検証日をコミットのメッセージに書く（PR の本文は Claude からは編集できない）。人は、その PR で印を付ける。

## 6. 終える前に

```bash
npm run check   # lint → 本文の検査 → 文章の検査 → 型 → テスト → ビルド
```

失敗したら直してから push する。push したら、PR の番号と、人に確かめてほしい点を伝える。
