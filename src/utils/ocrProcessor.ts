import { createWorker, type Worker } from 'tesseract.js';
import type { CellTexts } from '../types';

/**
 * OCR処理モジュール
 * Tesseract.js を使用して日本語テキストを認識する
 */

let ocrWorker: Worker | null = null;
let initializingPromise: Promise<Worker> | null = null;

/**
 * OCRワーカーを初期化する (多重初期化を防ぐため、進行中の初期化を共有する)
 */
export async function initializeOCRWorker(): Promise<Worker> {
  if (ocrWorker) return ocrWorker;

  if (!initializingPromise) {
    initializingPromise = (async () => {
      // OEMを3(DEFAULT)にすることで、jpn.traineddataのレガシーパラメータに対する
      // 「Parameter not found」警告を避けつつLSTMエンジンを使用する
      const worker = await createWorker('jpn', 3, {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            console.log(`OCR進行状況: ${Math.round(m.progress * 100)}%`);
          }
        },
      });
      // 短い単一行フィールド(スキル名・数値・スロット)向けの解析モード
      await worker.setParameters({
        tessedit_pageseg_mode: '7',
      } as Parameters<Worker['setParameters']>[0]);
      ocrWorker = worker;
      return worker;
    })();
  }

  try {
    return await initializingPromise;
  } finally {
    initializingPromise = null;
  }
}

/**
 * 画像ソースからテキストを認識する
 */
export async function recognizeText(imageSource: Parameters<Worker['recognize']>[0]): Promise<string> {
  const worker = await initializeOCRWorker();
  try {
    const result = await worker.recognize(imageSource);
    return result.data.text.trim();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`OCR処理に失敗しました: ${message}`);
  }
}

/**
 * 護石の各セル画像をまとめてOCR処理する
 */
export async function recognizeCellTexts(cells: Record<keyof CellTexts, ImageData>): Promise<CellTexts> {
  const keys = Object.keys(cells) as (keyof CellTexts)[];
  const texts = await Promise.all(keys.map((key) => recognizeText(cells[key])));

  return keys.reduce((acc, key, index) => {
    acc[key] = texts[index];
    return acc;
  }, {} as CellTexts);
}

/**
 * OCRワーカーを終了する
 */
export async function terminateOCRWorker(): Promise<void> {
  if (ocrWorker) {
    await ocrWorker.terminate();
    ocrWorker = null;
  }
}
