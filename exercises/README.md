# バイブコーディング講座・使い捨て練習環境

会話教材とは別のエディタータブで、[練習作品一覧](../docs/exercises/index.html) のファイルを開く。自分の大切な作品・実リポジトリと分ける。実AIの接続、GitHubへの公開、マージ等は必須ではない。

## 再生成・安全性

```sh
node scripts/build-fixtures.mjs
```

Node.js 24以上とGitが必要。追加npm依存なし。SB3・ZIPのエントリ順、時刻、圧縮、架空のGit作者とコミット日時を固定する。練習フォルダを一時ディレクトリに新設してからのみGitを呼び出す。既存の作品を変更せず、リモートも作らず、認証情報も保存しない。
元となる画像と効果音はこの生成スクリプト内に独自作成している。音声は短い合成音。書込み対象は生成物 `docs/exercises/` のみ。

## 基本操作と固定例

- 緑の旗で開始。矢印キーを短く1回ずつ押して移動する。プレイヤー初期位置 (-210,0)。星に触れると加点。
- A (base.sb3): 星5個、x=-120,-60,0,60,120、間隔60、各方向5歩、時間制限なし。
- B (six-stars.sb3): 6個（x=180に追加）。speed-8.sb3: 右だけ8歩。spacing-50.sb3: 間隔50、5個。
- overchange.sb3: 星6・右左8にする過剰変更。review-overchange.sb3: 加えて間隔50。
- enemy.sb3: 敵を追加した案。sound.sb3: 取得時に加点、短い合成音、星の拡大演出（入力を妨げない）。sound-blocking.sb3: 演出中は移動を止め、得点を約1秒遅らせる誤例。単元03では速度8を維持した sound-speed-8.sb3 / sound-blocking-speed-8.sb3 を speed-8.sb3 と比較する。
- timer-only.sb3: 時間表示とカウントだけを追加した途中版。時間切れで入力を停止しないのは未実装の次タスクであり、最終版ではない。timer.sb3: 20秒、0で終了、再開始で初期状態。timer-bad-end.sb3: 終了後の入力・得点が続く誤例。timer-bad-reset.sb3: 得点初期化忘れ。double-score.sb3: 20秒版の星取得で二重加点。
- difficulty-stars.sb3: 星6個20秒。difficulty-time.sb3: 星5個15秒。両案を同じ条件で試す。
- end-screen.sb3: 時間制限版に終了表示スプライトを追加し、緑の旗で表示を隠して新しいプレイ開始を待つ。end-screen-overchange.sb3: 右速度8も変更する誤例。asset-change.sb3: 星の素材色だけ変更。
- [模擬PR/CI](../docs/exercises/mock-pr.json): 実際に送信されたPR・CIではなく、固定した比較のための模擬結果。CI成功が受入条件すべての合格を意味しない。

各単元の指示、期待結果、実技、代替経路、図解は `exercises/units/` の対応JSONを参照。全21作品の検査用期待値・SHA-256は `docs/exercises/manifest.json` に収録。

## 展開ソースと履歴

- `source-folders.zip`: 全作品の作品フォルダ形式 v1。対応環境で展開した個別作品名のフォルダを開く。
- `history-intro.zip`: main=A(5個)→B(6個)。
- `history-restore.zip`: main=A(基準)→B(正常20秒)→C(二重加点）。
- `history-alternatives.zip`: main=A(正常20秒) を起点に stars=B(星6・20秒), time=C(星5・15秒)。mainを開始状態とする。

後三者のZIPには独立した隠しディレクトリ `.git` と作業ファイルを含む。展開して練習専用ディレクトリとして開く。架空の作者名、固定日時、GitHubへ接続するremoteなし。各履歴ZIPはリポジトリ内の user.name / user.email を架空値で設定済み。もし記録者設定を失ったコピーでは GitHubへのログインではなく練習用のローカル記録者を設定する。復元は対象を確認し、対応するEditor版でのみ明示的に実施する。対応しない環境では対応SB3の観察に留め、実操作を未実施と記録する。

外部変更の演習は練習フォルダの保存・停止を確認した後、別の練習フォルダにある差分（対象となる `project.source.json` および素材ファイル）を比較する。現在の未保存編集を失わせる操作は行わない。提示ファイルの一括上書きではなく、差分、対応環境、変更範囲と検査方法を確認する。

## AI連携の準備

[共通の実AI導入ガイド](../docs/talk-lessons/real-ai.html)（[正本](real-ai-guide.json)）を参照し、各単元の `realAi` 手順で操作する。準備済みコピーを標準とし、既存SB3から始める場合はProject Folder Starterを利用する。外部AIの検査・Git作業は許可された範囲で委任し、Editorで結果を確認する。

先に[環境別能力表](https://kubohiroya.github.io/turbowarp-plus-guides-vibe-coding/talk-lessons/environment.html)（[正本JSON](environment-capabilities.json)）を確認し、使える経路を選ぶ。OPFSのブラウザー内保存と外部フォルダ共有、公開PRの読取とレビュー送信は別の操作。未対応の機能は固定資料で代替する。

展開した各作品フォルダにある AGENTS.md / CLAUDE.md を読み、保存・停止を確認してから書込範囲を明示し、固定版の構造検査と再生成を行う。AIサービスを起動しただけではフォルダへの書込権限は付かない。公開・送信・マージは別の明示承認が必要。

[学習記録・試用評価票](evaluation.md) を用いて予想・操作・観察・説明・応用を記録する。

## 検証の範囲

生成時にZIP、ブロックグラフの参照・親子関係と素材MD5を検査する。
構造・履歴ZIP・固定fixtureの回帰検査は `npm test` を参照。実Editorでの閲覧、競合保護、別タブ案内継続、記録者設定後の復元は2026-12-19に確認済み。外部AIサービスの認証・アクセス承認、初学者試用とは区別する。
