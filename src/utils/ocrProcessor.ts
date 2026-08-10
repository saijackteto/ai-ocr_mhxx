import { createWorker, type Worker } from 'tesseract.js';
import type { CellTexts } from '../types';
import { countFilledSlots, hasVisibleSkillName, imageDataToScaledDataURL } from './imageProcessing';

/**
 * OCR処理モジュール
 * Tesseract.js を使用して日本語テキストを認識する
 */

/** セル画像をOCRへ渡す前に拡大する倍率 (小さな文字のストローク幅を確保する) */
export const OCR_UPSCALE_FACTOR = 3;

/** 数値セル (skill1_point / skill2_point) 向けの許容文字。誤認識しやすい記号を排除する */
const POINT_CHAR_WHITELIST = '+-0123456789';

function isPointField(key: keyof CellTexts): boolean {
  return key === 'skill1_point' || key === 'skill2_point';
}

function isNameField(key: keyof CellTexts): boolean {
  return key === 'skill1_name' || key === 'skill2_name';
}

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
 *
 * ワーカーは単一インスタンスを共有しているため、セルごとに異なる
 * tessedit_char_whitelist を安全に適用できるよう並列実行はせず順番に処理する。
 * slots はフォント文字ではなくアイコン画像であるためOCRの対象から外し、
 * ピクセル解析 (countFilledSlots) で判定した結果を "○○－" 形式の文字列として返す。
 * スキル名セルも、スキルが1つしかない護石では "－－－－－" プレースホルダーになり
 * OCRが無関係な文字列を返してしまうため、hasVisibleSkillName で事前に空判定する。
 */
export async function recognizeCellTexts(cells: Record<keyof CellTexts, ImageData>): Promise<CellTexts> {
  const worker = await initializeOCRWorker();
  const keys = Object.keys(cells) as (keyof CellTexts)[];
  const result = {} as CellTexts;

  for (const key of keys) {
    if (key === 'slots') {
      const filled = countFilledSlots(cells.slots);
      result.slots = '○'.repeat(filled) + '－'.repeat(3 - filled);
      continue;
    }

    if (isNameField(key) && !hasVisibleSkillName(cells[key])) {
      result[key] = '';
      continue;
    }

    await worker.setParameters({
      tessedit_char_whitelist: isPointField(key) ? POINT_CHAR_WHITELIST : '',
    } as Parameters<Worker['setParameters']>[0]);

    // tesseract.js の loadImage (browser) は ImageData を直接扱えず、
    // (string/HTMLElement/OffscreenCanvas/File/Blob のみ対応) 生のまま渡すと
    // "Error attempting to read image." で必ず失敗するため、事前に拡大しつつ dataURL 化する。
    const dataUrl = imageDataToScaledDataURL(cells[key], OCR_UPSCALE_FACTOR);
    result[key] = await recognizeText(dataUrl);
  }

  return result;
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
