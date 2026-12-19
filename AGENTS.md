# プラとモコのバイブコーディング講座
- 正本は story/lessons/*.k4.yml。台詞や順序は他のファイルに重複記載しない。
- presentation.json は描画位置、参照、操作待ちのメタデータのみ。実在する操作イベント以外を待つ設定にしない。
- exercises/units/*.json は学習目標・独立開始条件・プロンプト・実技・確認条件・代替・図解原稿。
- 練習は必ず使い捨ての別作品。実AI/GitHubは許可された場合だけ利用。人の保存・停止確認なしで共有作業フォルダを変更しない。公開・push・mergeの指示は別承認。
- npm ci --ignore-scripts、npm run prepare:app、npm run build、npm test。生成成果物は CI artifact に保存する。
- 台本の実行・案内の共通実装は Kamishibai App / Editor Guide が担当する。本講座で重複実装しない。
- 実機確認・実AI利用をしていない場合はその旨を記録する。模擬演習の完了は実Git操作の完了ではない。
