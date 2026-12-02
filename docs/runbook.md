# 運用の手順書

## 本番を前の版に戻す（ロールバック）

本番（semantictime.net）に問題のある版が出たときの手順。設計書 9.1。

1. デプロイを止める：GitHub の Settings → Secrets and variables → Actions → Variables で、リポジトリ変数 `DEPLOY_PAUSED` を `true` にする。
2. 直前の版を確かめて戻す（手元のターミナルで。トークンは `read -s` で入れ、画面と履歴に残さない）。

   ```bash
   read -s CLOUDFLARE_API_TOKEN && export CLOUDFLARE_API_TOKEN
   export CLOUDFLARE_ACCOUNT_ID=64684d90d0b53cacb8541b10884e14fa
   npx wrangler deployments list --config wrangler.jsonc
   npx wrangler rollback <version-id> --config wrangler.jsonc
   ```

3. 原因の commit を revert するブランチ（`fix/revert-…`）を push し、PR をマージする。
4. `DEPLOY_PAUSED` を `false` に戻す。次の main への push でデプロイが再開する。止めていた間にマージした記事もまとめて公開される（公開日の検査は行われる）。

## デプロイを一時的に止める

- `DEPLOY_PAUSED` を `true` にすると、main に push しても deploy.yml は何もしない。
- 毎朝の再ビルド（deploy.yml の schedule、06:00 JST）も、`DEPLOY_PAUSED` が `true` の間は止まる。検証の状態（期限切れなど）は、この再ビルドで更新される。

## 独自ドメイン

- `semantictime.net` と `www.semantictime.net` は、Cloudflare のダッシュボードで Worker `semantictime` に付ける（Domains → Add Domain）。
- `wrangler.jsonc` には `routes` を書かない。CI のトークンは Worker 専用でゾーンの権限がないため、wrangler からは設定できない。
- www からルートドメインへの転送は、ゾーンの Rules → Redirect Rules で設定する。

## 秘密情報の置き場所

| 値                             | 置き場所                                                                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `CLOUDFLARE_API_TOKEN_PREVIEW` | Environment `preview` の secret。Worker `semantictime-preview` だけをデプロイできるトークン（Individual Workers Editor） |
| `CLOUDFLARE_API_TOKEN_PROD`    | Environment `production` の secret（main からだけ使える）                                                                |
| `CLOUDFLARE_ACCOUNT_ID`        | 両方の Environment の variable（秘密ではない）                                                                           |
| `REAL_NAME_PATTERNS`           | リポジトリの secret（1行1パターン。実名と雇用先のアカウント名）                                                          |

トークンは、Worker の設定画面（Settings → Builds → API token for external CI/CD）で、その Worker 専用のものを作る。
同じ Cloudflare アカウントにほかのプロジェクトの Worker があるので、アカウント全体に効くトークンは使わない。
Worker 専用のトークンでは Worker を新しく作れないので、新しい Worker はダッシュボードで先に作っておく。

## 公式の変更（上流）の判定

- 本番とプレビューのビルドは、`vendors.yaml` の変更履歴を取得し、記事の機能（`features` の aliases）に当たる変更を拾う。毎朝 06:00 の再ビルドが「今朝の確認」になる。取得に失敗した変更履歴があっても、ビルドは止めない（トップに取得できた本数を出す）。
- 未判定の変更は `npm run upstream-report` で一覧にする（下書きも含む）。
- 判定は `src/data/upstream-judgments.yaml` に書く。`no-action`（対応不要）か `action`（要対応）。判定を決めるのは人。Claude は下書きまで。
- 未判定がある記事の札は「変更を確認中」、要対応がある記事は「要再検証」になる。確かめ直して `verifiedAt` を進めると、それより前の変更は対象から外れる。
