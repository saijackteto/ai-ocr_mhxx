import { loadImageDataFromFile, preprocessImage, segmentTalismanListImage, LIST_ROW_COUNT } from './imageProcessing';
import { recognizeCellTexts } from './ocrProcessor';
import { parseTalismanFromCellTexts } from './textParser';
import type { CellTexts, TalismanData } from '../types';

/**
 * 護石一覧画面の一括OCR処理モジュール
 *
 * 護石一覧画面 (1画面に最大9件の護石が並ぶ画面) を1行ずつ
 * 前処理→セル分割→OCR→解析 のパイプラインにかけ、まとめて護石データを抽出する。
 * 複数の一覧画面 (ページ) をまとめて渡すこともできる。
 */

export interface BatchItemResult {
  fileName: string;
  rowIndex: number;
  result?: TalismanData;
  error?: string;
}

export interface BatchPage {
  fileName: string;
  previewUrl: string;
}

/**
 * 護石一覧画面1枚に対してパイプライン全体 (前処理→行ごとのセル分割→OCR→解析) を実行し、
 * その画面に表示されている護石データ (最大9件) を行の表示順に返す。
 */
export async function processTalismanListImage(file: File, skillDictionary: string[]): Promise<TalismanData[]> {
  const { imageData } = await loadImageDataFromFile(file);
  const preprocessed = preprocessImage(imageData);
  const rows = segmentTalismanListImage(preprocessed);

  const results: TalismanData[] = [];
  for (const cells of rows) {
    const cellTexts = await recognizeCellTexts(cells);
    results.push(parseTalismanFromCellTexts(cellTexts, skillDictionary));
  }
  return results;
}

/**
 * 複数の護石一覧画面をまとめてOCR処理する
 *
 * OCRワーカーは単一インスタンスを共有しているため、画面間・行間ともに並列実行はせず順番に処理する。
 * 1行ごとの成功/失敗は onItemComplete で都度通知し、失敗した行があっても処理を継続する。
 * 画像の読み込み自体に失敗した場合は、その画面の全9行分をまとめてエラーとして通知する。
 * 画像の読み込みに成功した画面は onPageLoaded でOCR元画像のプレビューを通知する
 * (ページごとに元画像を確認できるようにするため)。
 */
export async function runBatchOcr(
  files: File[],
  skillDictionary: string[],
  onItemComplete: (item: BatchItemResult) => void,
  onPageLoaded?: (page: BatchPage) => void
): Promise<void> {
  for (const file of files) {
    let rows: Record<keyof CellTexts, ImageData>[];
    try {
      const { preview, imageData } = await loadImageDataFromFile(file);
      onPageLoaded?.({ fileName: file.name, previewUrl: preview });
      const preprocessed = preprocessImage(imageData);
      rows = segmentTalismanListImage(preprocessed);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'OCR処理に失敗しました';
      for (let rowIndex = 0; rowIndex < LIST_ROW_COUNT; rowIndex++) {
        onItemComplete({ fileName: file.name, rowIndex, error: message });
      }
      continue;
    }

    for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
      try {
        const cellTexts = await recognizeCellTexts(rows[rowIndex]);
        const result = parseTalismanFromCellTexts(cellTexts, skillDictionary);
        onItemComplete({ fileName: file.name, rowIndex, result });
      } catch (err) {
        onItemComplete({
          fileName: file.name,
          rowIndex,
          error: err instanceof Error ? err.message : 'OCR処理に失敗しました',
        });
      }
    }
  }
}
