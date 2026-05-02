import React, { useState, useRef, useEffect } from 'react';
import { preprocessImageForOCR } from '../utils/imagePreprocessor';
import { recognizeText } from '../utils/ocrProcessor';
import { parseTalismanData } from '../utils/textParser';

/**
 * 護石スキャンコンポーネント
 * 画像アップロード -> 範囲選択 -> OCR解析 -> 結果表示 のフローを提供
 */
const TalismanScanner = () => {
  const [image, setImage] = useState(null);
  const [isScanning, setIsScanning] = useState(false);
  const [result, setResult] = useState(null);
  const [selection, setSelection] = useState(null); // { x, y, width, height }
  const [isDragging, setIsDragging] = useState(false);
  const [startPos, setStartPoint] = useState({ x: 0, y: 0 });
  const [threshold, setThreshold] = useState(120);

  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  // 画像アップロード処理
  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const img = new Image();
    img.onload = () => {
      setImage(img);
      setSelection(null);
      setResult(null);
    };
    img.src = URL.createObjectURL(file);
  };

  // キャンバス描画（画像と選択枠）
  useEffect(() => {
    if (!image || !canvasRef.current || !containerRef.current) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    
    // 表示サイズをコンテナに合わせる（アスペクト比維持）
    const containerWidth = containerRef.current.clientWidth;
    const scale = containerWidth / image.width;
    canvas.width = containerWidth;
    canvas.height = image.height * scale;
    
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    
    if (selection) {
      // 選択範囲外を暗くするオーバーレイ
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(0, 0, canvas.width, selection.y); // 上
      ctx.fillRect(0, selection.y + selection.height, canvas.width, canvas.height - (selection.y + selection.height)); // 下
      ctx.fillRect(0, selection.y, selection.x, selection.height); // 左
      ctx.fillRect(selection.x + selection.width, selection.y, canvas.width - (selection.x + selection.width), selection.height); // 右

      // 選択枠
      ctx.strokeStyle = '#00ff00';
      ctx.lineWidth = 2;
      ctx.strokeRect(selection.x, selection.y, selection.width, selection.height);
    }
  }, [image, selection]);

  // 範囲選択イベント
  const handleMouseDown = (e) => {
    if (!image) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setStartPoint({ x, y });
    setSelection({ x, y, width: 0, height: 0 });
    setIsDragging(true);
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const currentX = e.clientX - rect.left;
    const currentY = e.clientY - rect.top;
    setSelection({
      x: Math.min(startPos.x, currentX),
      y: Math.min(startPos.y, currentY),
      width: Math.abs(currentX - startPos.x),
      height: Math.abs(currentY - startPos.y)
    });
  };

  const handleMouseUp = () => setIsDragging(false);

  // 解析実行
  const handleScan = async () => {
    if (!image || !selection || selection.width < 5) return;
    
    setIsScanning(true);
    try {
      // 表示上の座標を元画像の解像度スケールに変換
      const scale = image.width / canvasRef.current.width;
      const realCropArea = {
        x: selection.x * scale,
        y: selection.y * scale,
        width: selection.width * scale,
        height: selection.height * scale
      };

      // 前処理（クロップ・グレースケール・二値化）
      const processedCanvas = preprocessImageForOCR(image, realCropArea, threshold);
      
      // OCR実行
      const ocrText = await recognizeText(processedCanvas);
      
      // 解析してデータ構造化
      const talismanData = parseTalismanData(ocrText);
      setResult({ ...talismanData, rawText: ocrText });
    } catch (err) {
      console.error('OCR Error:', err);
      alert('解析中にエラーが発生しました');
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto' }} ref={containerRef}>
      <div style={{ marginBottom: '20px' }}>
        <input type="file" accept="image/*" onChange={handleImageUpload} />
        {image && (
          <div style={{ marginTop: '10px' }}>
            <label>二値化閾値 (認識が悪い場合は調整): {threshold}</label>
            <input type="range" min="50" max="200" value={threshold} onChange={e => setThreshold(Number(e.target.value))} style={{ width: '100%' }} />
            <button onClick={handleScan} disabled={isScanning || !selection} style={{ padding: '10px 20px', marginTop: '10px' }}>
              {isScanning ? '解析中...' : '選択した範囲をスキャン'}
            </button>
          </div>
        )}
      </div>

      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        style={{ cursor: 'crosshair', maxWidth: '100%', border: '1px solid #ccc', display: image ? 'block' : 'none' }}
      />

      {result && (
        <div style={{ marginTop: '20px', padding: '15px', backgroundColor: '#f9f9f9', border: '1px solid #ddd' }}>
          <h3>解析結果</h3>
          <p><strong>スキル1:</strong> {result.skill1 || '未検出'} ({result.value1 || 0})</p>
          <p><strong>スキル2:</strong> {result.skill2 || '未検出'} ({result.value2 || 0})</p>
          <p><strong>スロット:</strong> {result.slots}</p>
        </div>
      )}
    </div>
  );
};

export default TalismanScanner;