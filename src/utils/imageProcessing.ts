import type { CellTexts, Roi } from '../types';

/**
 * MHXX Talisman OCR Image Processing Utilities
 *
 * Pixel-level functions here are pure (no Canvas access) so they can run
 * identically in the browser and under Vitest/jsdom. Only `imageDataToDataURL`
 * and `imageElementToImageData` touch the Canvas API, and are used solely to
 * bridge pipeline data to/from the DOM for display and upload.
 */

export const TARGET_WIDTH = 1280;
export const TARGET_HEIGHT = 720;
export const CONTRAST = 1.3;

/**
 * MHXX お守り詳細画面の固定座標 (1280x720基準)
 */
export const ROIS: Roi[] = [
  { name: 'skill1_name', x: 860, y: 175, w: 210, h: 32 },
  { name: 'skill1_point', x: 1080, y: 175, w: 50, h: 32 },
  { name: 'skill2_name', x: 860, y: 225, w: 210, h: 32 },
  { name: 'skill2_point', x: 1080, y: 225, w: 50, h: 32 },
  { name: 'slots', x: 885, y: 275, w: 120, h: 35 },
];

export function makeImageData(data: Uint8ClampedArray<ArrayBuffer>, width: number, height: number): ImageData {
  return { data, width, height, colorSpace: 'srgb' };
}

/**
 * 最近傍補間によるリサイズ (Canvas不使用の純関数)
 */
export function resizeImageData(src: ImageData, targetWidth: number, targetHeight: number): ImageData {
  if (targetWidth <= 0 || targetHeight <= 0) {
    throw new Error('targetWidth and targetHeight must be positive');
  }

  const dst = new Uint8ClampedArray(targetWidth * targetHeight * 4);
  const xRatio = src.width / targetWidth;
  const yRatio = src.height / targetHeight;

  for (let ty = 0; ty < targetHeight; ty++) {
    const sy = Math.min(src.height - 1, Math.floor(ty * yRatio));
    for (let tx = 0; tx < targetWidth; tx++) {
      const sx = Math.min(src.width - 1, Math.floor(tx * xRatio));
      const srcIdx = (sy * src.width + sx) * 4;
      const dstIdx = (ty * targetWidth + tx) * 4;
      dst[dstIdx] = src.data[srcIdx];
      dst[dstIdx + 1] = src.data[srcIdx + 1];
      dst[dstIdx + 2] = src.data[srcIdx + 2];
      dst[dstIdx + 3] = src.data[srcIdx + 3];
    }
  }

  return makeImageData(dst, targetWidth, targetHeight);
}

/**
 * グレースケール化とコントラスト強調を行う純関数 (入力は変更しない)
 */
export function applyGrayscaleContrast(src: ImageData, contrast: number = CONTRAST): ImageData {
  const data = new Uint8ClampedArray(src.data);

  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const val = (gray - 128) * contrast + 128;
    data[i] = val;
    data[i + 1] = val;
    data[i + 2] = val;
  }

  return makeImageData(data, src.width, src.height);
}

/**
 * 指定した矩形領域を切り出す純関数
 */
export function cropImageData(src: ImageData, x: number, y: number, w: number, h: number): ImageData {
  if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > src.width || y + h > src.height) {
    throw new Error(`Crop region (${x},${y},${w},${h}) is out of bounds for image ${src.width}x${src.height}`);
  }

  const dst = new Uint8ClampedArray(w * h * 4);
  for (let row = 0; row < h; row++) {
    const srcRowStart = ((y + row) * src.width + x) * 4;
    const dstRowStart = row * w * 4;
    dst.set(src.data.subarray(srcRowStart, srcRowStart + w * 4), dstRowStart);
  }

  return makeImageData(dst, w, h);
}

/**
 * リサイズ + グレースケール/コントラスト調整
 */
export function preprocessImage(source: ImageData): ImageData {
  const resized = resizeImageData(source, TARGET_WIDTH, TARGET_HEIGHT);
  return applyGrayscaleContrast(resized);
}

/**
 * 固定ROIに基づいて画像を各セルに分割する純関数
 */
export function segmentImage(imageData: ImageData, rois: Roi[] = ROIS): Record<keyof CellTexts, ImageData> {
  const cells = {} as Record<keyof CellTexts, ImageData>;
  for (const roi of rois) {
    cells[roi.name] = cropImageData(imageData, roi.x, roi.y, roi.w, roi.h);
  }
  return cells;
}

/**
 * ImageDataをdataURLへ変換する (Canvas経由、表示用)
 */
export function imageDataToDataURL(imageData: ImageData): string {
  const canvas = document.createElement('canvas');
  canvas.width = imageData.width;
  canvas.height = imageData.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is not available');

  ctx.putImageData(new ImageData(new Uint8ClampedArray(imageData.data), imageData.width, imageData.height), 0, 0);
  return canvas.toDataURL('image/png');
}

/**
 * アップロードされた画像要素からImageDataを取得する (Canvas経由)
 */
export function imageElementToImageData(img: HTMLImageElement): ImageData {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is not available');

  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}
