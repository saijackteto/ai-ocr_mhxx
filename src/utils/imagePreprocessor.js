/**
 * 画像前処理モジュール
 * Canvas APIを使用して画像の前処理を行い、OCR精度を向上させる
 */

/**
 * MHXX 画面レイアウト用のプリセット定数 (16:9 基準)
 * 装備詳細画面の右側（スキル表示エリア）をターゲットにします
 */
export const MHXX_ROI_PRESETS = {
  SWITCH_1080P: { x: 1260, y: 200, width: 600, height: 750 },
  SWITCH_720P: { x: 840, y: 133, width: 400, height: 500 },
};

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
export function preprocessImageForOCR(image, cropArea = null, threshold = 120) {
  let canvas = drawImageToCanvas(image);
  
  // 解析範囲が指定されている場合はクロップを実行
  if (cropArea) {
    const x = Math.floor(cropArea.x);
    const y = Math.floor(cropArea.y);
    const width = Math.floor(cropArea.width);
    const height = Math.floor(cropArea.height);

    console.log(`[OCR解析範囲適用] x:${x}, y:${y}, w:${width}, h:${height} (元画像サイズ: ${image.width}x${image.height})`);
    
    canvas = cropTalismanArea(canvas, x, y, width, height);
  } else {
    console.log('[OCR解析範囲] 全体（指定なし）');
  }

  // 認識率向上のため、画像を3倍に拡大（スケーリング）
  // 「痛撃」など画数の多い漢字の細部を保持するため、3倍程度に拡大するのが効果的です
  canvas = scaleCanvas(canvas, 3);

  // グレースケール変換
  canvas = toGrayscale(canvas);
  
  // コントラスト強調
  canvas = enhanceContrast(canvas, 2.0);
  
  // 二値化
  canvas = binarize(canvas, threshold);
  
  return canvas;
}

/**
 * キャンバスを指定した倍率で拡大する
 */
function scaleCanvas(canvas, scale) {
  const scaledCanvas = document.createElement('canvas');
  scaledCanvas.width = canvas.width * scale;
  scaledCanvas.height = canvas.height * scale;
  const ctx = scaledCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, scaledCanvas.width, scaledCanvas.height);
  return scaledCanvas;
}

/**
 * 解析範囲を可視化したプレビュー画像を生成する
 * フロントエンドでユーザーに確認させる際に使用
 */
export function generateCropPreviewURL(image, cropArea) {
  const canvas = drawImageToCanvas(image);
  const ctx = canvas.getContext('2d');
  
  const { x, y, width, height } = cropArea;

  // ハイライト枠の描画（ネオンカラーで視認性を確保）
  ctx.strokeStyle = '#00ff00';
  ctx.lineWidth = Math.max(2, Math.floor(canvas.width / 200));
  ctx.strokeRect(x, y, width, height);

  // 範囲外を少し暗くする（オーバーレイ効果）
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  // 上・下・左・右
  ctx.fillRect(0, 0, canvas.width, y);
  ctx.fillRect(0, y + height, canvas.width, canvas.height - (y + height));
  ctx.fillRect(0, y, x, height);
  ctx.fillRect(x + width, y, canvas.width - (x + width), height);

  return canvas.toDataURL('image/jpeg', 0.8);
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
  // 開始座標が画像範囲内に収まるように調整
  const startX = Math.max(0, Math.min(x, canvas.width - 1));
  const startY = Math.max(0, Math.min(y, canvas.height - 1));

  // 幅・高さが指定されていない場合は端まで、指定されている場合は画像内に収まるよう調整
  const targetWidth = Math.min(width || (canvas.width - startX), canvas.width - startX);
  const targetHeight = Math.min(height || (canvas.height - startY), canvas.height - startY);

  const croppedCanvas = document.createElement('canvas');
  croppedCanvas.width = targetWidth;
  croppedCanvas.height = targetHeight;

  const ctx = croppedCanvas.getContext('2d');
  const sourceCtx = canvas.getContext('2d');
  const imageData = sourceCtx.getImageData(startX, startY, targetWidth, targetHeight);

  ctx.putImageData(imageData, 0, 0);
  return croppedCanvas;
}
