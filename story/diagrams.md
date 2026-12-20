# バイブコーディング講座の図解を直す

各単元の図解は `exercises/units/<単元ID>.json` で編集します。「機能」「用語」「Plus Editor」「FAQ」の順で、それぞれの見出しと3場面の字幕を確認します。各図の `visuals` に、字幕と同じ順で3組の「絵の名前=短いラベル」を指定します。絵は字幕の単語から自動選択しません。第9単元の星の比較は `layout` に `delta`、第13単元の共通の基準からの分岐は `fork` を指定します。値を変更するときは `scripts/build-diagrams.mjs` の専用図も合わせて確認してください。

1. `npm run build:diagrams` で字幕付きGIFと静止画を生成します。
2. `npm run build:talk` で図解を講座トップ、会話目次、単元ごとの教材JSONへ反映します。配布用の `docs/` は直接編集しません。
3. `npm run check:talk` と `npm run check:web` で画像とリンク、表示、キーボード操作を確かめます。通常は図解が自動で動きます。端末の「動きを減らす」が有効なら静止画と字幕で読めます。

会話版は単元の教材JSONをそのまま使います。SB3版はプラとモコの会話画面で、対応するGuideが場面の単元IDから同じ教材JSONを取得します。例えば `vibe-intro` はこの講座の `talk-lessons/intro.json` に対応します。通し版では現在の単元が対象です。両方の「解説」で目次と同じ4つの図解を確認します。

## 共通部品の同期

目次のテンプレート、CSS、JavaScriptを更新する場合は、隣にある入門講座のルートで `npm run sync:diagrams -- ../turbowarp-plus-guides-vibe-coding` を実行します。この講座の `scripts/` にコピーした後、上記の手順で再生成・確認します。通常のビルドはこのリポジトリだけで実行できます。
