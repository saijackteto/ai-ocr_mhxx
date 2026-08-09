# MHXX 護石情報 OCR解析ツール

モンスターハンターXX（MHXX）のお守り詳細画面のスクリーンショットをアップロードすると、
画像内の護石情報（スキル1・スキル2・スロット数）をOCRで自動解析し、CSV形式でダウンロードできる
Webアプリケーションです。React + TypeScript + Vite で実装されています。

## 🎯 特徴

- **完全フロントエンド型**: サーバーなしで完全にブラウザ内で動作
- **日本語OCR**: Tesseract.js を使用した日本語テキスト認識
- **画像前処理**: リサイズ・グレースケール・コントラスト強調でOCR精度を向上
- **固定ROI分割**: お守り詳細画面の固定座標からスキル名/値/スロットのセルを個別に切り出してOCR
- **スキル名補正**: レーベンシュタイン距離による辞書照合でOCR誤読を自動補正
- **手動修正UI**: 解析結果を確認し、必要に応じて手動修正してからリストに追加
- **複数護石対応**: スキャンを繰り返してリストに蓄積し、まとめてCSV出力
- **デバッグ機能**: セルごとのOCR認識テキストを表示して検証可能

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

### テスト

```bash
npm run test       # 一回実行
npm run test:watch # ウォッチモード
npm run typecheck  # 型チェックのみ
```

## 📖 使い方

1. **画像をアップロード**: お守り詳細画面のスクリーンショット（PNG/JPG）を選択、またはドラッグ&ドロップ
2. **前処理を実行**: リサイズ・グレースケール・コントラスト強調
3. **セル分割を実行**: 固定座標に基づき、スキル1名/値・スキル2名/値・スロットの各セルを切り出し
4. **OCR解析を実行**: 各セルをTesseract.jsで認識し、辞書照合でスキル名を補正
5. **結果を確認・修正**: 解析結果をその場で編集し、「リストに追加」で確定
6. 1〜5を繰り返して護石を蓄積し、「📥 CSVでダウンロード」で一括出力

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
├── src/
│   ├── main.tsx / App.tsx / App.css / index.css
│   ├── constants.ts / types.ts
│   ├── store/
│   │   └── StoreContext.tsx      # 5ステップのパイプライン状態管理 (Reducer)
│   ├── components/
│   │   ├── ImageUploader.tsx     # 画像アップロード
│   │   ├── ScanResultForm.tsx    # 解析結果のレビュー・編集 (ステップ5)
│   │   └── ResultsTable.tsx      # 蓄積した護石一覧・編集・CSV出力
│   ├── utils/
│   │   ├── imageProcessing.ts    # リサイズ/グレースケール/コントラスト/ROI切り出し (純関数)
│   │   ├── ocrProcessor.ts       # Tesseract.js ラッパー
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
- `src/store/StoreContext.test.tsx`: Reducerの状態遷移（アップロード→前処理→分割→OCR→登録）を検証
- `src/components/*.test.tsx` / `src/App.test.tsx`: 実際のReducer・パース処理を使い、OCRエンジンのみモックしたUI結合テスト
