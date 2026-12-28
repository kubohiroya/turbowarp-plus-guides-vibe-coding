# プラとモコのバイブコーディング講座

[英語版](https://kubohiroya.github.io/turbowarp-plus-guides-vibe-coding/en/)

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

公式Kamishibai App 4.0.124のnpm版・SB3ハッシュを固定。生成物は `docs/index.html`、`docs/talk-lessons/`、`docs/work/`（個別・通しSB3と編集可能な台本）、`docs/exercises/` に配置。CIのcourse-docs artifactから取得できる。生成物はコミットせず、Pages公開は別途設定・承認する。GitHubのSettings → PagesでSourceをGitHub Actionsに設定する。公開の明示承認後、レビュー済みPRをmainへ統合する際に**最終マージコミットのメッセージを `release(course): publish ` で開始**すると、mainのpushに対するCourse CIの全検査成功後に自動デプロイする。PRのタイトルやブランチ内のコミットだけでは公開しない。mainの通常pushでも公開しない。従来どおり、承認後にmain上でCourse CIを手動実行（workflow_dispatch）して公開することもできる。公開ジョブの権限はデプロイ時だけ付与する。

## 正本・進行

- `story/course.json`：15単元、安定したIDと順序。
- `story/lessons/*.k4.yml`：会話の正本。動機・機能・使い方・補足。発話にはanchor、styles、waitFor: advance。
- `*.presentation.json`：会話ガイドの配置・注釈・操作待ちだけ（台詞は持たない）。
- `exercises/units/*.json`：個別の到達目標・開始条件・固定対話指示・確認・代替・3場面の図解。
- `exercises/real-ai-guide.json`：Codex / Claude Codeの共通導入・連携ガイドの正本。単元の `realAi` 項目で開始コピー・実技・確認・代替を記録。
- `exercises/ds930-references.json`：DS-930の参照版、各単元の該当節・本文ページ・実習後の問いの正本。
- `exercises/environment-capabilities.json`：環境別能力表の正本。公開版の環境別能力表と検証範囲を生成する。
- `scripts/build-fixtures.mjs`：独立実習作品の生成。
- `npm run build:diagrams` で4分類×15単元のGIFと静止画を作成します。講座トップと会話目次、Plus Editorの「解説」で同じ図解を使います。詳しくは[図解の更新手順](story/diagrams.md)を参照してください。
- 実操作イベントが未提供のため、会話の進行と練習完了を分離。講座と実習は別タブにし、作品の再読込・復元で案内を消さない。

### 操作した後の図

操作の結果を言う台詞には、結果を写したSVGの図を付けます。操作する場所は、とびだすガイドで指します。図は手描きせず、下の道具で実際に操作して作ります。

- `npm run figures:screens -- 単元ID`：定義は `scripts/screen-figures.mjs`。配布ZIPの練習フォルダを実際の Plus Editor で開き、会話の順に操作して、画面を写します（先に `npm i --no-save playwright`）。
- `npm run figures:play -- 単元ID`：定義は `scripts/play-figures.mjs`。`docs/exercises/*.sb3` を開いてキーを押し、ステージと変数を写します（先に `npm run build:fixtures`）。
- `text`・`expect` に書いた結果が実際と違えば、図を作らずに止まります。
- 初回は台本に `figure` と `assets` も書き込みます。その後に `npm run build` をします。

## 学習環境
[実AI導入ガイド（公開版）](https://kubohiroya.github.io/turbowarp-plus-guides-vibe-coding/talk-lessons/real-ai.html) では、準備済み練習コピーまたはProject Folder Starterの既存形式を使って、EditorとCodex/Claude Codeを同じフォルダにつなぐ。各単元で実AI用の具体手順とアカウント不要の固定資料を選べる。AIには許可済みの変更と検査を委ね、学習者はEditorで差分・実行結果を確認する。

[環境別能力表（公開版）](https://kubohiroya.github.io/turbowarp-plus-guides-vibe-coding/talk-lessons/environment.html)（[正本JSON](exercises/environment-capabilities.json)）で、端末フォルダ／OPFS／Desktop／CLI／GitHub接続に応じた機能・権限と実測範囲を確認する。講座目次・各単元・練習作品一覧からも参照できる。

認証なし：固定対話・独立SB3・模擬差分・模擬PRで全単元を学習。実AIを利用していないことを明記。
実環境：許可済みフォルダを保存・停止してから外部AIに限定編集を依頼し、反映・差分・実行・検査を確認。展開ソースに同梱された AGENTS.md / CLAUDE.md と固定版 sb3-toolchain の検査手順を読み、認められた範囲だけを変更する。OPFSはブラウザの保存領域、AIを起動するだけではアクセス権は付与されない。実GitHubの操作・送信・公開・マージには個別承認が必要。利用年齢・学校の規則・料金・個人情報にも配慮する。

過去版復元は[Editorの現行機能ガイド](https://kubohiroya.github.io/turbowarp-plus-guides-editor/features/git/#local-git)に従い通常起動で既定ON、特別な有効化URLは使用しない。対応版を使う。履歴ZIPには架空のローカル記録者を設定済み。もし未設定の作業コピーで「記録者名とメールアドレス」が求められたら、練習用の名前と example.invalid のメールアドレスをリポジトリ内だけに設定する（GitHubログイン不要）。復元は別の練習作品でファイル範囲を確認し新しいローカルコミットを作る操作。閲覧・分岐とは別であり、非対応環境では観察のみ。詳細は[Git講座](https://github.com/kubohiroya/turbowarp-plus-guides-git)へ。

## 参考文献：デジタル庁 DS-930

デジタル庁『AI駆動開発実践ガイドブック』（DS-930、第1.0版、2026-12-17公開）：[公表ページ](https://www.digital.go.jp/press/f6c7d91a-85ac-48ce-b5d8-c6dbb2495c79)・[本文（PDF）](https://www.digital.go.jp/assets/contents/node/basic_page/field_ref_resources/e2a06143-ed29-4f1d-9c31-0f06fca67afc/d6556305/20261217_resources_standard_guidelines_guideline_01.pdf)。

- [全15単元の教員向け補足資料（Markdown）](docs/ds930-teacher-notes.md)（比較分析時点の記録、2026年12月21日。公開・検証状況の最新情報は[#34](https://github.com/kubohiroya/turbowarp-plus-guides-vibe-coding/issues/34)、[#24](https://github.com/kubohiroya/turbowarp-plus-guides-vibe-coding/issues/24)、[#22](https://github.com/kubohiroya/turbowarp-plus-guides-vibe-coding/issues/22)を参照）。
- [講座の参照資料と各単元の問い（公開版）](https://kubohiroya.github.io/turbowarp-plus-guides-vibe-coding/talk-lessons/#ds930-references)。各単元の実習・会話ガイドからも対応する箇所を開ける。固定資料でも取り組め、政府固有の手続きや特定のAI製品を必須としない。本講座の学習効果は未測定。
- 改定時は [参照正本JSON](exercises/ds930-references.json) の版・公開日・公表/本文URL・PDF通算ページ数・本文ページからのオフセット（初版は+5）と、全15単元の節・開始/終了ページ・問いを新しい原文と再照合し、教員向け補足資料・READMEも更新する。節へのリンクは本文の開始ページから生成し、本文ページ番号とPDF表示上のページ番号を混同しない。
- 生成HTML・会話ガイドを直接編集せず、`npm run build:fixtures` と `npm run build:talk` で再生成し、通常の `npm run build`・`npm test`・`npm run check:web` を実施する。切り戻す場合も参照資料と生成処理の差分を戻して再生成する。

## 評価
[学習記録・試用評価票](exercises/evaluation.md) を使用する。公開版の練習作品一覧からもダウンロードできる。
各単元の「予想、操作または観察、結果、説明、応用」を記録し、模擬/実施/未実施を分ける。AIの自己申告、講座を読み終えることだけで合格にしない。学習者の要望・プロンプト・変更差分・テスト・採否根拠を重視。

## 英語版

[英語版を開く](https://kubohiroya.github.io/turbowarp-plus-guides-vibe-coding/en/)

英語版は、日本語の正本に `story/locales/en/` の訳を当てて `npm run build:en` で作ります。`docs/en/` を直接編集しません。日本語版だけなら `npm run build:ja` です。

- `<単元ID>.yml`: 会話、説明図の中の文、要点の訳。`common.yml` は全単元で共通の訳、`course.yml` は講座名と追加ページの名前。
- `practice/<単元ID>.yml`: 図解目次の単元ページにある実習・課題・評価の文。`pages.yml` は共通のページ、`ds930.yml` は参考文献、`diagrams.yml` は図解、`fixtures.yml` は練習作品（スプライトと変数の名前を含む）、`figures.yml` は操作後の図。
- `practice/AGENTS.md`・`practice/evaluation.md`: 配布する作業ルールと評価票の英語版。
- `figures/results/`・`figures/blocks/`: 操作後の図とブロックの図。`npm run figures:blocks` などの図の生成に `--locale=en` を付けると、英語のエディターから作ります。コミットします。

日本語の原文を変えたのに訳を直していないとき、また使わない訳が残っているとき、ビルドが止まります。`npm run check:locales` は、会話作品のブロック構造の一致、残った日本語、リンクを検査します。`npm run check:english` は、練習作品が名前と文のほかは日本語版と同じこと、配布するZIPとページに日本語が残っていないことを検査します。教員向けの補足 `docs/ds930-teacher-notes.md` は日本語だけです。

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

### 用語索引の更新

各単元の会話を対象に、`story/terms.tsv` の各行を ID、見出し語、ひらがなの読み、定義の順にタブで区切ります。見出し語は台本の表記に合わせます。長い一致を優先し、Web版の最初の出現に説明を添えます。`npm run build` で再生成し、`npm run check:glossary` で全語・全単元・会話と台本のリンク先を検査します。

生成・検査の正本は [Git講座](https://github.com/kubohiroya/turbowarp-plus-guides-git) です。版は `glossary.lock.json` に固定しています。更新時のみ、レビュー済みの版を隣にチェックアウトし、`node scripts/sync-glossary.mjs ../turbowarp-plus-guides-git` で取り込み、再生成・検査します。

## 講座テンプレート

アプリの準備と上位目次などに [turbowarp-plus-guides-template](https://www.npmjs.com/package/@kubohiroya/turbowarp-plus-guides-template/v/0.3.1) を使用します。講座固有の教材・演習はこのリポジトリで管理します。テンプレートの更新時は package.json と lockfile の固定先を合わせ、再ビルドして作品とページの差分を確認してください。

操作を案内する台詞に `point` を指定し、共通テンプレートで対象を検証して `guideAutoPopout` を有効にします。とびだすガイドをオフにすると、同じタブでは次の単元でもその選択を保ちます。
