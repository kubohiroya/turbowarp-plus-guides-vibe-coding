# プラとモコのバイブコーディング講座

AIと話してつくる。自分で確かめ、育てていく。

星集めゲームを共通題材とした15単元の教材。短い試作から要求仕様・Git・テスト・レビューへ発展する。 [Epic #1](https://github.com/kubohiroya/turbowarp-plus-guides-vibe-coding/issues/1)・[基盤 #2](https://github.com/kubohiroya/turbowarp-plus-guides-vibe-coding/issues/2)・[Git講座 #29](https://github.com/kubohiroya/turbowarp-plus-guides-git/issues/29)。

## 利用とビルド

Node.js 24以上、Chromium、Python 3とPillow、fontconfig、日本語フォント（Noto Sans CJK）を準備。別のフォントを使う場合は `VIBE_DIAGRAM_FONT` と `VIBE_DIAGRAM_BOLD_FONT` に標準・太字のファイルを指定します。

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run prepare:app
npm run build
npm test # 構造・教材整合・実Scratch VMによる回帰検査
npm run check:web # トップと会話目次の表示・キーボード操作・動きの軽減
```

公式Kamishibai App 4.0.113のnpm版・SB3ハッシュを固定。生成物は `docs/index.html`、`docs/talk-lessons/`、`docs/work/`（個別・通しSB3と編集可能な台本）、`docs/exercises/` に配置。CIのcourse-docs artifactから取得できる。生成物はコミットせず、Pages公開は別途設定・承認する。GitHubのSettings → PagesでSourceをGitHub Actionsに設定する。公開の明示承認後、レビュー済みPRをmainへ統合する際に**最終マージコミットのメッセージを `release(course): publish ` で開始**すると、mainのpushに対するCourse CIの全検査成功後に自動デプロイする。PRのタイトルやブランチ内のコミットだけでは公開しない。mainの通常pushでも公開しない。従来どおり、承認後にmain上でCourse CIを手動実行（workflow_dispatch）して公開することもできる。公開ジョブの権限はデプロイ時だけ付与する。

## 正本・進行

- `story/course.json`：15単元、安定したIDと順序。
- `story/lessons/*.k4.yml`：会話の正本。動機・機能・使い方・補足。発話にはstableId、styles、waitFor: advance。
- `*.presentation.json`：会話ガイドの配置・注釈・操作待ちだけ（台詞は持たない）。
- `exercises/units/*.json`：個別の到達目標・開始条件・固定対話指示・確認・代替・3場面の図解。
- `exercises/real-ai-guide.json`：Codex / Claude Codeの共通導入・連携ガイドの正本。単元の `realAi` 項目で開始コピー・実技・確認・代替を記録。
- `exercises/environment-capabilities.json`：環境別能力表の正本。公開版の環境別能力表と検証範囲を生成する。
- `scripts/build-fixtures.mjs`：独立実習作品の生成。
- `npm run build:diagrams` で4分類×15単元のGIFと静止画を作成します。講座トップと会話目次、Plus Editorの「解説」で同じ図解を使います。詳しくは[図解の更新手順](story/diagrams.md)を参照してください。
- 実操作イベントが未提供のため、会話の進行と練習完了を分離。講座と実習は別タブにし、作品の再読込・復元で案内を消さない。

## 学習環境
[実AI導入ガイド（公開版）](https://kubohiroya.github.io/turbowarp-plus-guides-vibe-coding/talk-lessons/real-ai.html) では、準備済み練習コピーまたはProject Folder Starterの既存形式を使って、EditorとCodex/Claude Codeを同じフォルダにつなぐ。各単元で実AI用の具体手順とアカウント不要の固定資料を選べる。AIには許可済みの変更と検査を委ね、学習者はEditorで差分・実行結果を確認する。

[環境別能力表（公開版）](https://kubohiroya.github.io/turbowarp-plus-guides-vibe-coding/talk-lessons/environment.html)（[正本JSON](exercises/environment-capabilities.json)）で、端末フォルダ／OPFS／Desktop／CLI／GitHub接続に応じた機能・権限と実測範囲を確認する。講座目次・各単元・練習作品一覧からも参照できる。

認証なし：固定対話・独立SB3・模擬差分・模擬PRで全単元を学習。実AIを利用していないことを明記。
実環境：許可済みフォルダを保存・停止してから外部AIに限定編集を依頼し、反映・差分・実行・検査を確認。展開ソースに同梱された AGENTS.md / CLAUDE.md と固定版 sb3-toolchain の検査手順を読み、認められた範囲だけを変更する。OPFSはブラウザの保存領域、AIを起動するだけではアクセス権は付与されない。実GitHubの操作・送信・公開・マージには個別承認が必要。利用年齢・学校の規則・料金・個人情報にも配慮する。

過去版復元は[Editorの現行機能ガイド](https://kubohiroya.github.io/turbowarp-plus-editor/features/git/#local-git)に従い通常起動で既定ON、特別な有効化URLは使用しない。対応版を使う。履歴ZIPには架空のローカル記録者を設定済み。もし未設定の作業コピーで「記録者名とメールアドレス」が求められたら、練習用の名前と example.invalid のメールアドレスをリポジトリ内だけに設定する（GitHubログイン不要）。復元は別の練習作品でファイル範囲を確認し新しいローカルコミットを作る操作。閲覧・分岐とは別であり、非対応環境では観察のみ。詳細は[Git講座](https://github.com/kubohiroya/turbowarp-plus-guides-git)へ。

## 評価
[学習記録・試用評価票](exercises/evaluation.md) を使用する。公開版の練習作品一覧からもダウンロードできる。
各単元の「予想、操作または観察、結果、説明、応用」を記録し、模擬/実施/未実施を分ける。AIの自己申告、講座を読み終えることだけで合格にしない。学習者の要望・プロンプト・変更差分・テスト・採否根拠を重視。

## 検証の範囲
- `npm test` は生成物の構造・整合性、専用コピーのGit操作、ヘッドレスScratch VMによる実行・回帰を確認する。VM内の接触・仮想時計等を用いる試験はブラウザーの物理操作・実音声検査ではない。
- CIのEditor smokeは教材起動と次発話を確認する。全場面完走・全実習操作とは区別する。
- 外部AI利用時のサービス認証・許可設定、実PRの送信、初学者による試用は別途確認する。

認証不要のライブ検証は通常CIとは分け、公開Editor・公開練習資料への接続を許可された環境で任意実行する（公開API制限や通信不調により失敗／保留となる場合がある）。作品は使い捨てコピーのみ。ログイン・GitHubへの送信・公開は行わない。

```sh
npm run build:fixtures
node test/check-opfs-live.mjs
node test/check-public-pr-live.mjs
```

OPFSの検証で `VIBE_TEST_SB3_DOWNLOAD_FALLBACK=1` を指定すると、保存先選択APIがないブラウザー向けの実SB3ダウンロード経路も検査する（物理端末の保存ダイアログ検査ではない）。固定版をインストール済みの場合は `VIBE_SB3_TOOLCHAIN` に sb3-toolchain 0.35.3 の実行ファイルを指定し、ZIP・SB3出力のCLI検査も行える。

## ライセンス・参考
[NOTICE.md](NOTICE.md)を参照。プラとモコ、App、DSLビルダーの共通実装は既存Git講座由来。外部AIガイドの原文転載なし。
