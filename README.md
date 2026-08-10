# MHXX 護石情報 OCR解析ツール

モンスターハンターXX（MHXX）の護石一覧画面のスクリーンショットをアップロードすると、
1枚の画面に表示されている護石（最大9件）をまとめてOCRで自動解析し、CSV形式でダウンロードできる
Webアプリケーションです。React + TypeScript + Vite で実装されています。

## 🎯 特徴

- **完全フロントエンド型**: サーバーなしで完全にブラウザ内で動作
- **日本語OCR**: Tesseract.js を使用した日本語テキスト認識
- **画像前処理**: リサイズ・グレースケール・コントラスト強調でOCR精度を向上
- **一括OCR**: 護石一覧画面の固定座標から1画面9行分のセルを自動で切り出し、まとめてOCR解析してリストに追加
- **複数画面対応**: 複数の一覧画面（ページ）をまとめて選択して一括処理可能
- **スキル名補正**: レーベンシュタイン距離による辞書照合でOCR誤読を自動補正
- **その場編集**: リストの各項目はデフォルトで編集可能な入力欄になっており、クリックしてすぐに修正可能。削除も可能
- **スキル名オートコンプリート**: スキル名の入力欄では、入力中の文字列を含む辞書内のスキル名候補が一覧表示され、クリックまたは矢印キー+Enterで選択可能
- **エラー表示**: OCRに失敗した護石は行単位でエラー表示し、他の行の処理は継続
- **OCR元画像の確認**: アップロードした護石一覧画像をページ単位で切り替えて表示。護石一覧はデフォルトで表示中のページの護石だけに絞り込まれ、OCR結果と元画像を見比べて確認しやすい（「すべてのページを表示」でページを跨いだ全件表示にも切り替え可能）

## 📋 システム要件

- モダンブラウザ（Chrome, Firefox, Safari, Edge の最新版推奨）
- Tesseract.js の言語データダウンロードのためのネットワーク接続（初回解析時）

## 🚀 セットアップと起動

```bash
npm install
npm run dev
```

ブラウザが自動的に http://localhost:5173 で開きます。

### ビルド (デプロイ用)

```bash
npm run build
```

`dist/` フォルダが生成され、静的ホスティングサービスにデプロイ可能です。

### GitHub Pages への公開

`main` ブランチに push すると [.github/workflows/deploy.yml](.github/workflows/deploy.yml) が自動でビルドし、GitHub Pages に公開します。初回のみ、リポジトリの Settings → Pages で Source を「GitHub Actions」に設定してください。

独自ドメイン `talismanocr-mhxx.saijack.com` のルートで配信するため、`vite.config.ts` の `base` は `/` に設定しています（`public/CNAME` にドメインを記載済み）。サブパス無しの GitHub Pages プロジェクトページとしてのみ公開する場合は `base` を `/ai-ocr_mhxx/` に戻してください。

### テスト

```bash
npm run test       # 一回実行
npm run test:watch # ウォッチモード
npm run typecheck  # 型チェックのみ
```

## 📖 使い方

1. **護石一覧画面をアップロード**: 護石一覧画面のスクリーンショット（PNG/JPG）を選択、またはドラッグ&ドロップ。複数枚まとめて選択可能
2. 選択すると自動で 前処理 → 9行分のセル切り出し → OCR → スキル名補正 が実行され、認識できた護石が順次リストに追加されます
3. OCRに失敗した行があればエラーメッセージに表示されます（他の行の処理は継続）
4. 護石一覧の右側にアップロードした元画像が表示され、「◀ 前のページ / 次のページ ▶」でページを切り替えられます。護石一覧はデフォルトで表示中のページの護石に絞り込まれるので、元画像と見比べてOCR結果を確認できます（「すべてのページを表示」で全ページ分をまとめて表示することも可能）
5. リスト上の各項目は最初から編集可能な入力欄になっており、直接書き換えるとその場で反映されます。スキル名欄は入力中に辞書内の候補が一覧表示され、クリックまたは矢印キー+Enterで選択できます。「削除」で除外できます
6. 「📥 CSVでダウンロード (全ページ)」でページ絞り込みに関わらず登録済み全件を一括出力

## 📊 出力 CSV フォーマット

```csv
スキル1,値1,スキル2,値2,スロット数
攻撃,5,達人,3,2
防御,3,火耐性,2,1
```

## 🏗️ プロジェクト構成

```
ai-ocr_mhxx/
├── index.html
├── sample/list/                  # 護石一覧画面のサンプルスクリーンショット (手動検証用)
├── src/
│   ├── main.tsx / App.tsx / App.css / index.css
│   ├── constants.ts / types.ts
│   ├── store/
│   │   └── StoreContext.tsx      # 護石リスト・一括OCRの進捗/エラー状態管理 (Reducer)
│   ├── components/
│   │   ├── BatchImageUploader.tsx # 護石一覧画面のアップロード・一括OCR実行
│   │   ├── PagePreviewPanel.tsx  # アップロードしたOCR元画像をページ単位で表示・切り替え
│   │   ├── ResultsTable.tsx      # 護石一覧 (ページ絞り込み対応)・編集・CSV出力
│   │   └── SkillAutocompleteInput.tsx # スキル名入力欄のオートコンプリート (辞書照合・矢印キー選択)
│   ├── utils/
│   │   ├── imageProcessing.ts    # リサイズ/グレースケール/コントラスト/一覧画面の行・セル切り出し (純関数)
│   │   ├── ocrProcessor.ts       # Tesseract.js ラッパー
│   │   ├── batchProcessor.ts     # 一覧画面1枚→9行分のOCR→解析パイプライン
│   │   ├── textParser.ts         # OCRテキスト→護石データ変換、スキル名/値/スロット解析
│   │   ├── levenshtein.ts        # 編集距離によるスキル名補正
│   │   ├── csvGenerator.ts       # CSV生成・ダウンロード
│   │   └── skillDictionary.json  # スキル名辞書
│   └── test/setup.ts             # Vitest用 jsdom Canvas/Image モック
└── vite.config.ts / tsconfig*.json
```

## 🧪 テスト方針

- `src/utils/*.test.ts`: 画像処理の画素演算・スキル名補正・パース処理・CSV生成を純関数として検証
- `src/utils/ocrProcessor.test.ts`: Tesseract.js をモックし、ワーカーの初期化/再利用/エラーハンドリングを検証
- `src/utils/batchProcessor.test.ts`: 一覧画面1枚から9行分の護石データを抽出するパイプラインを、OCRエンジンのみモックして検証
- `src/store/StoreContext.test.tsx`: Reducerの状態遷移（一括OCR開始→行ごとの成功/失敗→完了、リスト編集）を検証
- `src/components/*.test.tsx` / `src/App.test.tsx`: 実際のReducer・パース処理を使い、OCRエンジンのみモックしたUI結合テスト
