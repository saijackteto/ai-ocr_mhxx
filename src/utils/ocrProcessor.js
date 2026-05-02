import Tesseract from 'tesseract.js';

/**
 * OCR処理モジュール
 * Tesseract.js を使用して日本語テキストを認識
 */

let ocrWorker = null;
let isInitializing = false;

/**
 * OCRワーカーを初期化
 */
export async function initializeOCRWorker() {
  if (ocrWorker) return ocrWorker;
  if (isInitializing) {
    // すでに初期化中なら、完了するまで待機して既存のワーカーを返す
    while (isInitializing) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return ocrWorker;
  }

  isInitializing = true;
  try {
    // OEMを3(DEFAULT)に設定することで、学習データ(jpn.traineddata)に含まれるレガシーパラメータによる警告を回避します。
    // Tesseract 5のLSTMエンジンは、OEM 1(LSTM_ONLY)だと古いパラメータに対して「Parameter not found」という警告を出しますが、
    // 3(DEFAULT)を指定することでこれらを許容し、コンソールログをクリーンに保つことができます。
    ocrWorker = await Tesseract.createWorker('jpn', 3, {
      logger: (m) => {
        if (m.status === 'recognizing') {
          console.log(`OCR進行状況: ${Math.round(m.progress * 100)}%`);
        }
      },
    });
    // 解析モードを「単一の均一なテキストブロック（PSM 6）」に設定
    await ocrWorker.setParameters({
      tessedit_pageseg_mode: '6',
      user_defined_dpi: '300', // スケーリング後の解像度をエンジンに明示
    });
    return ocrWorker;
  } finally {
    isInitializing = false;
  }
}

/**
 * 画像からテキストを認識
 */
export async function recognizeText(imageSource) {
  try {
    if (!ocrWorker) {
      await initializeOCRWorker();
    }

    const result = await ocrWorker.recognize(imageSource);
    return result.data.text;
  } catch (error) {
    console.error('OCR処理エラー:', error);
    throw new Error('OCR処理に失敗しました: ' + error.message);
  }
}

/**
 * OCRワーカーを終了
 */
export async function terminateOCRWorker() {
  if (ocrWorker) {
    await ocrWorker.terminate();
    ocrWorker = null;
  }
}

/**
 * キャンバスからOCRで認識
 */
export async function ocrFromCanvas(canvas) {
  return recognizeText(canvas);
}

/**
 * Blobからのキャンバスを使用したOCR
 */
export async function ocrFromBlob(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (event) => {
      const img = new Image();
      img.onload = async () => {
        try {
          const text = await recognizeText(img);
          resolve(text);
        } catch (error) {
          reject(error);
        }
      };
      img.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
      img.src = event.target.result;
    };
    reader.onerror = () => reject(new Error('ファイル読み込みエラー'));
    reader.readAsDataURL(blob);
  });
}
