import type { CellTexts } from '../types';

/**
 * MHXX Talisman OCR Image Processing Utilities
 *
 * Pixel-level functions here are pure (no Canvas access) so they can run
 * identically in the browser and under Vitest/jsdom. Only `imageDataToScaledDataURL`
 * and `imageElementToImageData` touch the Canvas API, and are used solely to
 * bridge pipeline data to/from the DOM for OCR input and upload.
 */

export const TARGET_WIDTH = 1280;
export const TARGET_HEIGHT = 720;
export const CONTRAST = 1.3;

/**
 * スロットアイコン3個の、slotsセル内での相対x範囲 (中空の丸=スロットあり / 塗りつぶした棒=なし)。
 * 実機スクリーンショットから実測。3個は常に左詰めで連続する。
 */
const SLOT_ICON_X_RANGES: [number, number][] = [
  [3, 18],
  [21, 36],
  [39, 54],
];
const SLOT_SAMPLE_Y = 15;
const SLOT_BRIGHTNESS_THRESHOLD = 128;
const SLOT_FILL_RATIO_THRESHOLD = 0.5;

/**
 * スロット表示はフォント文字ではなくアイコン画像のためOCRでは読み取れない。
 * アイコン中央の水平ラインをスキャンし、明るい(塗りつぶされた)画素の比率で判定する。
 * 丸アイコンは中空のためこの比率が低く、棒アイコンはほぼ全域が明るいため比率が高い。
 */
export function countFilledSlots(cell: ImageData): number {
  let count = 0;
  for (const [left, right] of SLOT_ICON_X_RANGES) {
    if (right >= cell.width || SLOT_SAMPLE_Y >= cell.height) break;

    let brightPixels = 0;
    for (let x = left; x <= right; x++) {
      const idx = (SLOT_SAMPLE_Y * cell.width + x) * 4;
      if (cell.data[idx] > SLOT_BRIGHTNESS_THRESHOLD) brightPixels++;
    }

    const fillRatio = brightPixels / (right - left + 1);
    if (fillRatio <= SLOT_FILL_RATIO_THRESHOLD) {
      count++;
    } else {
      break;
    }
  }
  return count;
}

const NAME_INK_BRIGHTNESS_THRESHOLD = 128;
const NAME_INK_SPAN_RATIO_THRESHOLD = 0.4;

/**
 * スキル名セルに実際の文字グリフが描画されているかを判定する。
 * 護石がスキルを1つしか持たない場合、スキル2欄は "－－－－－" という
 * 細い横棒の並び (プレースホルダー) になる。この横棒はセル高さのごく一部
 * (実測で約13%) しか使わないのに対し、実際の漢字グリフはセル高さの
 * 大部分 (実測で約70%以上) を使うため、明るい画素が現れる行の縦方向の
 * 広がりで判別できる。プレースホルダーをOCRにかけると無関係な文字列に
 * 誤認識されてしまうため、事前にこの判定でスキップする。
 */
export function hasVisibleSkillName(cell: ImageData): boolean {
  let minRow = -1;
  let maxRow = -1;

  for (let y = 0; y < cell.height; y++) {
    let rowHasInk = false;
    for (let x = 0; x < cell.width; x++) {
      const idx = (y * cell.width + x) * 4;
      if (cell.data[idx] > NAME_INK_BRIGHTNESS_THRESHOLD) {
        rowHasInk = true;
        break;
      }
    }
    if (rowHasInk) {
      if (minRow === -1) minRow = y;
      maxRow = y;
    }
  }

  if (minRow === -1) return false;
  const span = maxRow - minRow + 1;
  return span / cell.height >= NAME_INK_SPAN_RATIO_THRESHOLD;
}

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
 * MHXX 護石一覧画面 (右側の護石リストパネル、1280x720基準) の固定座標。
 * 実機スクリーンショット9枚 (各9行、計81行) の文字インク位置をピクセル解析して実測・検証済み:
 * 各列の境界をまたぐ文字インクは検出されず (0件)、行グリッドの上下マージンも全行で確保されている。
 */
export const LIST_ROW_TOP = 100;
export const LIST_ROW_HEIGHT = 32;
export const LIST_ROW_COUNT = 9;

/**
 * 護石一覧の1行内での各セルの相対x座標・幅 (y/hは呼び出し側で行ごとに算出する)。
 */
export const LIST_COLUMNS: { name: keyof CellTexts; x: number; w: number }[] = [
  { name: 'skill1_name', x: 893, w: 125 },
  { name: 'skill1_point', x: 1018, w: 28 },
  { name: 'skill2_name', x: 1046, w: 109 },
  { name: 'skill2_point', x: 1155, w: 40 },
  { name: 'slots', x: 1195, w: 64 },
];

/**
 * 護石一覧画面から、表示されている護石 (最大9件) を1行ずつセル分割する純関数。
 * 戻り値は行の表示順に並んだセル配列で、各要素は recognizeCellTexts にそのまま渡せる形式。
 */
export function segmentTalismanListImage(imageData: ImageData): Record<keyof CellTexts, ImageData>[] {
  const rows: Record<keyof CellTexts, ImageData>[] = [];
  for (let row = 0; row < LIST_ROW_COUNT; row++) {
    const y = LIST_ROW_TOP + row * LIST_ROW_HEIGHT;
    const cells = {} as Record<keyof CellTexts, ImageData>;
    for (const column of LIST_COLUMNS) {
      cells[column.name] = cropImageData(imageData, column.x, y, column.w, LIST_ROW_HEIGHT);
    }
    rows.push(cells);
  }
  return rows;
}

/**
 * ImageDataを指定倍率で拡大しdataURLへ変換する (Canvas経由、OCR前処理用)
 * 護石セルは実寸で30px前後の低解像度な文字列であり、Tesseractへ渡す前に
 * 拡大することで文字のストローク幅を確保し認識精度を上げる。
 */
export function imageDataToScaledDataURL(imageData: ImageData, scale: number): string {
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = imageData.width;
  srcCanvas.height = imageData.height;
  const srcCtx = srcCanvas.getContext('2d');
  if (!srcCtx) throw new Error('Canvas 2D context is not available');
  srcCtx.putImageData(new ImageData(new Uint8ClampedArray(imageData.data), imageData.width, imageData.height), 0, 0);

  const dstCanvas = document.createElement('canvas');
  dstCanvas.width = Math.round(imageData.width * scale);
  dstCanvas.height = Math.round(imageData.height * scale);
  const dstCtx = dstCanvas.getContext('2d');
  if (!dstCtx) throw new Error('Canvas 2D context is not available');
  dstCtx.imageSmoothingEnabled = true;
  dstCtx.imageSmoothingQuality = 'high';
  dstCtx.drawImage(srcCanvas, 0, 0, dstCanvas.width, dstCanvas.height);
  return dstCanvas.toDataURL('image/png');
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

/**
 * アップロードされたファイルを読み込み、プレビュー用DataURLとImageDataを取得する
 */
export function loadImageDataFromFile(file: File): Promise<{ preview: string; imageData: ImageData }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      const img = new Image();
      img.onload = () => {
        try {
          resolve({ preview: dataUrl, imageData: imageElementToImageData(img) });
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
      img.src = dataUrl;
    };
    reader.onerror = () => reject(new Error('ファイル読み込みエラー'));
    reader.readAsDataURL(file);
  });
}
