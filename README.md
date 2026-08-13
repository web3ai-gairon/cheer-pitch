# 🍓 Cheer Pitch — ピッチイベント用リアルタイム応援カウンター

**Real-time cheer counter for pitch contests.** Fixed presenter lineup, two audience roles (e.g. students vs. investors) counted separately, a flashy 3D stage, and TSV/CSV export of the final numbers. Built with Vite + React + Supabase. *(English quickstart below.)*

ピッチコンテスト・デモデーで、観客がスマホから発表者に「いいね」を送るアプリです。**固定の発表者ラインナップ(デフォルト 8 名)× 観客 2 ロール(受講生/企業など)** を別カウントで集計し、ステージ大画面に内訳つきでリアルタイム表示します。

千葉工業大学「web3・AI概論 2026」の最終発表 CHIBATECH PROTOTYPE で本番運用済み。**400 同時 RPC の負荷実測で成功率 100%**(Supabase Free tier)。

## 特徴

- **バックエンド不要で試せる** — env 未設定なら自動でローカルモックモード(同一ブラウザのタブ間同期)で動作
- **観客 2 ロール別カウント** — 配布 URL でロールを固定(`/s` = 受講生、`/c` = 企業)。誤選択が起きない
- **アクティブ発表者制** — 管理画面で「いま発表中」を切り替え。タップは live 中のアクティブ発表者にだけ入る
- **ステージ大画面** — 巨大 TOTAL + ロール別内訳 + 8 人ミニボード + 3D 苺バスケット演出
- **結果エクスポート** — 確定値を TSV コピー(スプレッドシートに直貼り)/ CSV ダウンロード

## URL 構成

| URL | 用途 |
|-----|------|
| `/admin` | 管理画面(発表者名編集 / アクティブ切替 / status / エクスポート) |
| `/s` | **受講生用タップ画面**(QR コードにして配布) |
| `/c` | **企業担当者用タップ画面**(QR コードにして配布) |
| `/tap` | ロール選択式タップ(admin テスト用。本番配布はしない) |
| `/stage` | **ステージ大画面**(プロジェクター表示) |
| `/stage?fake=N&rate=R` | 仮想プレビュー(Supabase 不要・演出確認用) |

## クイックスタート(バックエンド不要)

```bash
git clone https://github.com/web3ai-gairon/cheer-pitch.git
cd cheer-pitch
npm install
npm run dev
```

1. `http://localhost:5173/admin` で発表者名を設定し、1 人をアクティブにして「▶ live」
2. 別タブで `http://localhost:5173/s`(タップ)と `/stage`(ステージ)を開く
3. タップすると全タブに同期されます(モックモード = BroadcastChannel)

演出だけ見たい場合は `http://localhost:5173/stage?fake=30000&rate=120` へ。

## 本番セットアップ(Supabase)

1. [Supabase](https://supabase.com) でプロジェクトを作成(Free tier で可)
2. SQL Editor に `sql/pitch_schema.sql` の中身を貼り付けて実行(冪等・P1〜P8 を seed)
3. `.env.example` を `.env.local` にコピーし、`VITE_SUPABASE_URL` と `VITE_SUPABASE_ANON_KEY` を設定
4. `npm run dev` で接続確認 → デプロイへ

### デプロイ(Vercel)

リポジトリを Vercel にインポートし、環境変数に `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` を設定するだけです(SPA リライトは `vercel.json` 設定済み)。他の静的ホスティングでも動きます。

## カスタマイズ

- **発表者数**: `sql/pitch_schema.sql` の seed(P1..P8)と `src/lib/pitchStore.ts` の `DEFAULT_PRESENTER_IDS` を揃えて増減
- **ロール名**: 「受講生/企業」のラベルは `src/routes/` 内の文言を検索置換(`UserType` は `student` / `company`)
- **ロゴ**: `public/ichigo.png` を差し替えるだけ(デフォルトは本講義のトークン ICHIGO のロゴ。再配布時は自分のロゴへの差し替えを推奨)
- **3D 演出の密度**: `VITE_MAX_TAPS`(バスケットが「満杯」に見えるタップ数)
- **配色・フォント**: `src/index.css`(Tailwind v4)と `index.html` の Google Fonts

当日の運用手順は [`docs/operations.md`](docs/operations.md) を参照してください。

## セキュリティモデル(重要)

このアプリは「**会場イベントを 1〜数時間走らせる**」ことに最適化した、意図的に軽量な設計です:

- `VITE_SUPABASE_ANON_KEY` はクライアントバンドルに含まれる**公開情報**です(Supabase の設計どおり)。防御線はテーブルの RLS(read-only)と RPC です
- タップは `pitch_tap` RPC(atomic increment)経由のみ。`status = live` かつアクティブ発表者一致のときしかカウントされません
- **管理系 RPC(名前変更・アクティブ切替・リセット)も anon で実行可能**です。管理画面の保護は「URL を知られないこと」のみ。数時間のイベント運用では実用上十分ですが、荒らされたくない場合は:
  - イベント終了後に status を `ended` にする(タップ無効化)
  - RPC に管理パスコード引数を追加する
  - Supabase Auth を導入して管理系 RPC を `authenticated` のみに絞る

## 負荷実績

- 本番 Supabase(Free tier)に **400 並列 `pitch_tap` RPC を一斉投入 → 400/400 成功(drop ゼロ)**、カウンタ完全一致(atomic increment)
- クライアントは 500ms バッチ送信なので、観客 200 名 × 連打でもピーク ~400 RPC/s に収まる設計

---

## English Quickstart

**Cheer Pitch** is a real-time cheer counter for pitch contests / demo days. A fixed lineup of presenters (8 by default), two audience roles counted separately (distribute `/s` to students, `/c` to corporate guests as QR codes), an admin page to switch the active presenter, and a projector stage (`/stage`) with a 3D strawberry basket. Final numbers export as TSV/CSV.

```bash
npm install && npm run dev   # runs in local mock mode, no backend needed
```

For production: create a Supabase project, run `sql/pitch_schema.sql` in the SQL Editor, then set `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`. Replace `public/ichigo.png` with your own logo. Load-tested at 400 concurrent RPCs with a 100% success rate on the Supabase free tier.

Note: admin RPCs are executable with the public anon key by design (URL obscurity) — fine for a few-hour event; see the security section above for hardening options.

## License

[MIT](LICENSE) — built for the "web3 & AI" course at Chiba Institute of Technology (千葉工業大学「web3・AI概論 2026」). The sibling app for booths & multi-session events lives at [web3ai-gairon/cheer-booth](https://github.com/web3ai-gairon/cheer-booth).
