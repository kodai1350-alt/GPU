# GPU PRICE × BENCH

日本主要11ショップ（Amazon / パソコン工房 / ドスパラ / PCワンズ / Joshin / ビックカメラ / ソフマップ / エディオン / ツクモ / アプライド / ヨドバシカメラ）の新品・在庫ありGPU最安値（セール・ポイント実質価格対応）と 3DMark ベンチマーク・VRAM・帯域を比較する完全無料Webアプリです。

## ローカルPCでの起動方法
- `起動.bat` をダブルクリック（または `node server.js`）
- ブラウザで `http://localhost:3456` が自動で開きます。

## Cloudflare Pages で完全無料公開する手順（初回のみ）

### 1. GitHub にリポジトリを作成してアップロード
1. GitHub で新しいリポジトリを作成します（**Private（非公開）でも完全無料**です）。
2. このフォルダ（`e:\WEBサイト`）でターミナルを開き、以下を実行します：
   ```powershell
   git init -b main
   git add .
   git commit -m "Initial commit: GPU Price & Benchmark Tracker"
   git remote add origin https://github.com/<あなたのユーザー名>/<リポジトリ名>.git
   git push -u origin main
   ```

### 2. Cloudflare Pages と連携
1. [Cloudflare ダッシュボード](https://dash.cloudflare.com/) に無料ログイン。
2. 左メニュー **「Workers & Pages」** → **「作成」** → **「Pages」** タブ → **「Git に接続」**。
3. さきほど作成した GitHub リポジトリを選択し、以下の設定だけ入力して **「保存してデプロイ」**：
   - **フレームワーク プリセット**：`なし`（None）
   - **ビルド コマンド**：*空欄のまま*
   - **ビルド出力ディレクトリ**：`public`
4. 数十秒で `https://<プロジェクト名>.pages.dev` で公開完了！

### 3. 毎日の自動価格更新を有効化
- GitHub リポジトリの **「Actions」** タブを開き、`Daily GPU Price Update` ワークフローが有効になっていればOKです。
- 毎日 **日本時間 09:00 と 19:00** に自動更新され、更新のたびに Cloudflare Pages へ約20秒で自動反映されます。
- 「Actions」タブ → `Daily GPU Price Update` → **「Run workflow」** からいつでも手動テスト実行もできます。

## 公開後にサイトを修正・更新する手順
手元のファイルを編集して動作確認したあと、以下を実行するだけで約30秒後に公開サイトへ反映されます：
```powershell
git pull --rebase
git add .
git commit -m "UIや機能を改善"
git push
```
