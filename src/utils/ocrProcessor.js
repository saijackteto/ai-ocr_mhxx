import Tesseract from 'tesseract.js';

/**
 * OCR処理モジュール
 * Tesseract.js を使用して日本語テキストを認識
 */

let ocrWorker = null;

/**
 * OCRワーカーを初期化
 */
export async function initializeOCRWorker() {
  if (ocrWorker) return ocrWorker;

  ocrWorker = await Tesseract.createWorker({
    logger: (m) => {
      // ログをコンソールに出力（デバッグ用）
      if (m.status === 'recognizing') {
        console.log(`OCR進行状況: ${Math.round(m.progress * 100)}%`);
      }
    },
  });

  // 日本語言語データをロード
  await ocrWorker.load();
  await ocrWorker.loadLanguage('jpn');
  await ocrWorker.initialize('jpn');

  return ocrWorker;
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
