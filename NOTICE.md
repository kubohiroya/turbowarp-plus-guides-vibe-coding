# 素材とライセンス

Copyright 2026 Hiroya Kubo

台本、練習、生成スクリプトと素材は [紙芝居Samples](https://github.com/kubohiroya/turbowarp-kamishibai-samples) で制作したプラとモコの教材を基にしており、既存の [MPL-2.0](LICENSE.MPL-2.0) の条件を引き継ぎます。プラとモコの原画と台本・制作支援コードにはAI支援を使用しています。原画の生成記録は [story/asset-generation.json](story/asset-generation.json) にあります。

SB3は公式の [Kamishibai App 4.0.113](https://github.com/kubohiroya/turbowarp-kamishibai-app/releases/tag/v4.0.113) を基に生成します。Appの同梱物の告知とライセンスは元の配布物に従います。Guideの実装はPlus Editorが読み込む [独立パッケージ](https://github.com/kubohiroya/turbowarp-plus-editor-guide) が持ちます。

図解目次の共通テンプレート、スタイルと表示処理（`scripts/diagram-index-view.mjs`、`scripts/diagram-index.css`、`scripts/diagram-index.js`）は [入門講座](https://github.com/kubohiroya/turbowarp-plus-guides-editor) のMPL-2.0のコードを使います。

会話版の練習スプライトと星のSVGは、このリポジトリの生成スクリプトから生成します。プラ・モコは既存の同梱画像を使用し、各素材の出典記録を保持します。会話版の画面・状態管理・案内は独立したEditor Guideパッケージが担当し、AppベースSB3は従来の紙芝居版と指定されたスターターに使用します。

本講座は [Git講座](https://github.com/kubohiroya/turbowarp-plus-guides-git) のDSL・会話成果物のビルドを基にしています。採用した原画3枚は元の制作記録を全体として保存し、他の表情等は本講座では配布しません。練習作品の新規SVG・ゲームコードは本リポジトリの生成スクリプトに含まれます。

教材で使うプラとモコの絵は、原画のPNGをパスだけのSVGに変換したものです（AI支援を使用）。原画と同じ条件で利用できます。
