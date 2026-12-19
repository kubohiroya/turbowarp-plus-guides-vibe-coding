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
- enemy.sb3: 敵を追加した案。sound.sb3: 取得時に加点、短い合成音、星の拡大演出（入力を妨げない）。sound-blocking.sb3: 演出中は移動を止め、得点を約1秒遅らせる誤例。
- timer.sb3: 20秒、0で終了、再開始で初期状態。timer-bad-end.sb3: 終了後の入力・得点が続く誤例。timer-bad-reset.sb3: 得点初期化忘れ。double-score.sb3: 20秒版の星取得で二重加点。
- difficulty-stars.sb3: 星6個20秒。difficulty-time.sb3: 星5個15秒。両案を同じ条件で試す。
- end-screen.sb3: 時間制限版に終了表示を追加。end-screen-overchange.sb3: 右速度8も変更する誤例。asset-change.sb3: 星の素材色だけ変更。
- [模擬PR/CI](../docs/exercises/mock-pr.json): 実際に送信されたPR・CIではなく、固定した比較のための模擬結果。CI成功が受入条件すべての合格を意味しない。

各単元の指示、期待結果、実技、代替経路、図解は `exercises/units/` の対応JSONを参照。全18作品の検査用期待値・SHA-256は `docs/exercises/manifest.json` に収録。

## 展開ソースと履歴

- `source-folders.zip`: 全作品の作品フォルダ形式 v1。対応環境で展開した個別作品名のフォルダを開く。
- `history-intro.zip`: main=A(5個)→B(6個)。
- `history-restore.zip`: main=A(基準)→B(正常20秒)→C(二重加点）。
- `history-alternatives.zip`: main=A(正常20秒) を起点に stars=B(星6・20秒), time=C(星5・15秒)。mainを開始状態とする。

後三者のZIPには独立した隠しディレクトリ `.git` と作業ファイルを含む。展開して練習専用ディレクトリとして開く。架空の作者名、固定日時、GitHubへ接続するremoteなし。復元は対象を確認し、対応するEditor版でのみ明示的に実施する。対応しない環境では対応SB3の観察に留め、実操作を未実施と記録する。

外部変更の演習は練習フォルダの保存・停止を確認した後、別の練習フォルダにある差分（対象となる `project.source.json` および素材ファイル）を比較する。現在の未保存編集を失わせる操作は行わない。提示ファイルの一括上書きではなく、差分、対応環境、変更範囲と検査方法を確認する。

## 検証済み・未検証

生成時にZIP、ブロックグラフの参照・親子関係と素材MD5を検査する。2026-12-19時点の実行で全22 SB3/ZIP成果物の2回生成でSHA-256が一致。3履歴ZIPを展開し、`git status --porcelain` が空、`git fsck --full` が成功し、期待されたコミット・分岐を確認した。固定版 `@kubohiroya/sb3-toolchain@0.35.3` の `check` が全18ソースフォルダと3履歴フォルダで成功した。構造検査と実ブラウザー上の動作確認・EditorにおけるGit操作は別であり、後者は未検証。
