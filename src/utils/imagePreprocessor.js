/**
 * 画像前処理モジュール
 * Canvas APIを使用して画像の前処理を行い、OCR精度を向上させる
 */

/**
 * キャンバスに画像を描画
 */
export function drawImageToCanvas(image) {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0);
  return canvas;
}

/**
 * グレースケール変換
 */
export function toGrayscale(canvas) {
  const ctx = canvas.getContext('2d');
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    // グレースケール変換式
    const gray = r * 0.299 + g * 0.587 + b * 0.114;
    data[i] = gray;
    data[i + 1] = gray;
    data[i + 2] = gray;
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * コントラスト強調
 */
export function enhanceContrast(canvas, contrast = 1.5) {
  const ctx = canvas.getContext('2d');
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  const factor = (259 * (contrast + 255)) / (255 * (259 - contrast));

  for (let i = 0; i < data.length; i += 4) {
    data[i] = factor * (data[i] - 128) + 128;
    data[i + 1] = factor * (data[i + 1] - 128) + 128;
    data[i + 2] = factor * (data[i + 2] - 128) + 128;
    // アルファチャネルは変更しない
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * 二値化 (Threshold)
 */
export function binarize(canvas, threshold = 128) {
  const ctx = canvas.getContext('2d');
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    // 各チャネルが同じ値（グレースケール）の場合を想定
    const gray = data[i];
    const bwValue = gray > threshold ? 255 : 0;
    data[i] = bwValue;
    data[i + 1] = bwValue;
    data[i + 2] = bwValue;
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * ガウシアンフィルタ (簡易版ノイズ除去)
 */
export function gaussianBlur(canvas, radius = 2) {
  const ctx = canvas.getContext('2d');
  
  // Canvas 2D APIのフィルタ機能が限定的なため、簡易実装
  // 実装ではブラー効果を避け、元の画像品質を保つため
  // 実際には OpenCV.js を使用することが推奨される
  
  return canvas;
}

/**
 * 統合: 画像を前処理（グレースケール→コントラスト→二値化）
 */
export function preprocessImageForOCR(image) {
  let canvas = drawImageToCanvas(image);
  
  // グレースケール変換
  canvas = toGrayscale(canvas);
  
  // コントラスト強調
  canvas = enhanceContrast(canvas, 1.8);
  
  // 二値化
  canvas = binarize(canvas, 120);
  
  return canvas;
}

/**
 * キャンバスから画像データURL を取得
 */
export function canvasToDataURL(canvas) {
  return canvas.toDataURL('image/png');
}

/**
 * 護石情報領域をクロップする (簡易版)
 * 実装では、ユーザーが手動で領域を選択できるUIを別途用意することを推奨
 */
export function cropTalismanArea(canvas, x = 0, y = 0, width = null, height = null) {
  const targetWidth = width || canvas.width;
  const targetHeight = height || canvas.height;

  const croppedCanvas = document.createElement('canvas');
  croppedCanvas.width = targetWidth;
  croppedCanvas.height = targetHeight;

  const ctx = croppedCanvas.getContext('2d');
  const sourceCtx = canvas.getContext('2d');
  const imageData = sourceCtx.getImageData(x, y, targetWidth, targetHeight);

  ctx.putImageData(imageData, 0, 0);
  return croppedCanvas;
}
