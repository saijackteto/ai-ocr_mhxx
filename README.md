# MHXX 護石情報 OCR解析ツール

モンスターハンターXX（MHXX）の護石一覧画像をアップロードすると、画像内の護石情報をOCRで自動解析し、CSV形式でダウンロードできるWebアプリケーションです。

## 🎯 特徴

- **完全フロントエンド型**: サーバーなしで完全にブラウザ内で動作
- **日本語OCR**: Tesseract.js を使用した高精度な日本語テキスト認識
- **画像前処理**: グレースケール、コントラスト強調、二値化で OCR 精度を向上
- **スキル名補正**: レーベンシュタイン距離による誤認識の自動補正
- **手動修正UI**: ユーザーが OCR 結果を確認し、必要に応じて手動修正可能
- **複数護石対応**: 複数の護石データをまとめてCSVで出力
- **デバッグ機能**: OCR 認識テキストの表示で検証可能

## 📋 システム要件

- モダンブラウザ（Chrome, Firefox, Safari, Edge の最新版推奨）
- 8GB以上のRAM（OCR処理用）
- 150MB以上の空きディスク容量（Tesseract.js 言語データ）

## 🚀 セットアップと起動

### 1. 依存関係のインストール

```bash
npm install
```

### 2. 開発サーバーの起動

```bash
npm run dev
```

ブラウザが自動的に http://localhost:5173 で開きます。

### 3. ビルド (デプロイ用)

```bash
npm run build
```

`dist/` フォルダが生成され、静的ホスティングサービス（GitHub Pages, Netlify, Verve など）にデプロイ可能です。

## 📖 使い方

### ステップ1: 画像をアップロード

1. 「📸 護石画像をアップロード」セクションをクリック
2. MHXX の護石一覧スクリーンショット（PNG/JPG）を選択
3. またはドラッグ&ドロップで画像をアップロード

### ステップ2: OCR 解析を確認

- アップロード後、自動的に OCR 解析が実行されます
- 「OCR認識テキスト」で認識されたテキストを確認できます（デバッグ用）

### ステップ3: 結果を確認・修正

- テーブルに解析結果が表示されます
- 誤認識がある場合は「編集」ボタンから手動修正できます

### ステップ4: CSV をダウンロード

1. 結果を確認したら「📥 CSVでダウンロード」ボタンをクリック
2. `talisman_list.csv` がダウンロードされます

## 📊 出力 CSV フォーマット

```csv
スキル1,値1,スキル2,値2,スロット数
攻撃,5,達人,3,2
防御,3,火耐性,2,1
```

### フォーマット説明

- **スキル1**: 護石に付与された最初のスキル名
- **値1**: スキル1の値（整数）
- **スキル2**: 護石に付与された2番目のスキル名（ない場合は空欄）
- **値2**: スキル2の値（ない場合は空欄）
- **スロット数**: 護石のスロット数（0～3）

## 🏗️ プロジェクト構成

```
ai-ocr_mhxx/
├── src/
│   ├── components/
│   │   ├── ImageUploader.jsx         # 画像アップロード
│   │   ├── ImageUploader.css
│   │   ├── ResultsTable.jsx          # 結果表示・編集
│   │   └── ResultsTable.css
│   ├── utils/
│   │   ├── imagePreprocessor.js      # 画像前処理
│   │   ├── ocrProcessor.js           # OCR処理
│   │   ├── textParser.js             # テキスト解析
│   │   ├── csvGenerator.js           # CSV生成
│   │   ├── levenshtein.js            # 文字列類似度計算
│   │   └── skillDictionary.json      # スキル辞書
│   ├── App.jsx                       # メインコンポーネント
│   ├── App.css
│   └── main.jsx                      # エントリーポイント
├── index.html                         # HTMLテンプレート
├── vite.config.js                     # Vite設定
├── package.json                       # 依存関係定義
└── README.md                          # このファイル
```

## 🔧 主要機能の説明

### 1. 画像前処理（`src/utils/imagePreprocessor.js`）

OCR 精度を向上させるため、以下の処理を実行：

- **グレースケール変換**: 彩色画像を白黒に変換
- **コントラスト強調**: テキストと背景の差を強調
- **二値化**: 画像を白と黒のみに変換し、OCR に適した形に

### 2. OCR 処理（`src/utils/ocrProcessor.js`）

Tesseract.js を使用して日本語テキストを認識：

- 日本語言語データ（jpn）を自動ロード
- ブラウザ内で完全に処理（データはサーバーに送信されない）
- 認識進度をコンソールに表示

### 3. テキスト解析（`src/utils/textParser.js`）

OCR 結果から護石情報を抽出：

- **スキル抽出**: 正規表現で「スキル名 +数値」パターンを検出
- **スロット抽出**: ○○○ や --- 形式のスロット表記を検出
- **スキル名補正**: レーベンシュタイン距離で誤認識を補正

例：
- 「達入」→「達人」
- 「攻擊」→「攻撃」

### 4. スキル名補正（`src/utils/levenshtein.js`）

レーベンシュタイン距離アルゴリズムで、OCR の誤認識を自動補正：

```javascript
levenshteinDistance("達入", "達人"); // 返却値: 1（距離）
findClosestSkill("達入", skillDictionary); // 返却値: "達人"
```

### 5. CSV 生成（`src/utils/csvGenerator.js`）

護石データを CSV 形式に変換し、ダウンロード：

- BOM付きUTF-8（Excel で正しく日本語表示）
- Blob オブジェクトを使用したブラウザダウンロード

## 🎨 UI 概要

### 画像アップローダー
- ドラッグ&ドロップ対応
- 複数ファイル選択未対応（1画像ずつ処理）

### 画像プレビュー
- 元の画像と前処理後の画像を並べて表示
- デバッグに便利

### 結果テーブル
- OCR 結果を表行に表示
- 各行の「編集」ボタンで個別修正可能
- 「削除」ボタンで不要な行を削除
- 「保存」で修正内容を確定

### OCR テキスト表示
- 「OCR認識テキスト」のコラプシブルセクションで確認
- スキル抽出の検証に利用

## 🐛 トラブルシューティング

### OCR が遅い
- 初回起動時は Tesseract.js の言語データ（約30MB）をダウンロード中
- ブラウザのコンソールで進行状況を確認

### テキスト認識がうまくいかない
1. 画像を前処理済み画像で確認（明るさ、コントラストなど）
2. 「OCR認識テキスト」で実際の認識結果を確認
3. 必要に応じて手動修正

### ダウンロードできない
- ブラウザのポップアップブロック設定を確認
- 別のブラウザで試す

## 🔐 プライバシーについて

このアプリケーションはすべての処理がブラウザ内で完結します：

- 画像データはサーバーに送信されません
- OCR 処理もすべてローカルで実行
- インターネット接続は Tesseract.js の初回ダウンロード時のみ

## 📦 デプロイ

### GitHub Pages にデプロイ

```bash
npm run build
# dist/ フォルダを GitHub Pages にプッシュ
```

### Netlify にデプロイ

```bash
npm run build
# dist/ フォルダをドラッグ&ドロップ
```

### 他のホスティングサービス

- Vercel
- AWS Amplify
- Firebase Hosting

すべてのサービスで `dist/` フォルダを静的ファイルとしてデプロイするだけで動作します。

## 🛠️ 開発とカスタマイズ

### スキル辞書の追加

`src/utils/skillDictionary.json` を編集：

```json
{
  "skills": [
    "既存スキル1",
    "既存スキル2",
    "新規スキル1",
    "新規スキル2"
  ]
}
```

### 画像前処理の調整

`src/utils/imagePreprocessor.js` の `preprocessImageForOCR` 関数を編集：

```javascript
export function preprocessImageForOCR(image) {
  let canvas = drawImageToCanvas(image);
  canvas = toGrayscale(canvas);
  canvas = enhanceContrast(canvas, 1.8); // コントラスト値を調整
  canvas = binarize(canvas, 120); // 二値化の閾値を調整
  return canvas;
}
```

### OCR 言語の追加

`src/utils/ocrProcessor.js` で言語を追加：

```javascript
await ocrWorker.loadLanguage('jpn+eng'); // 日本語 + 英語
await ocrWorker.initialize('jpn+eng');
```

Tesseract.js がサポートする言語: https://github.com/naptha/tesseract.js

## 📝 ライセンス

MIT License

## 📚 参考資料

- [Tesseract.js](https://tesseract.projectnaptha.com/)
- [Canvas API](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)
- [React Documentation](https://react.dev/)
- [Vite](https://vitejs.dev/)

## 🤝 貢献

機能提案やバグ報告は GitHub Issues でお願いします。

---

**作成日**: 2024年
**バージョン**: 1.0.0
