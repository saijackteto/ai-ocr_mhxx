import React, { useState, useEffect, useRef } from 'react';
import { ImageUploader } from './components/ImageUploader';
import { ResultsTable } from './components/ResultsTable';
import { preprocessImageForOCR, canvasToDataURL } from './utils/imagePreprocessor';
import { initializeOCRWorker, ocrFromBlob, terminateOCRWorker } from './utils/ocrProcessor';
import { parseTalismanData } from './utils/textParser';
import { downloadCSV } from './utils/csvGenerator';
import './App.css';

/**
 * メインアプリケーションコンポーネント
 */
function App() {
  const [selectedImage, setSelectedImage] = useState(null);
  const [preprocessedImage, setPreprocessedImage] = useState(null);
  const [ocrText, setOcrText] = useState('');
  const [talismans, setTalismans] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  
  // 範囲選択用の状態
  const [selection, setSelection] = useState(null); // { x, y, width, height }
  const [isDragging, setIsDragging] = useState(false);
  const [startPos, setStartPoint] = useState({ x: 0, y: 0 });
  const [canvasResolution, setCanvasResolution] = useState({ w: 0, h: 0 });
  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  /**
   * OCRワーカーの初期化
   */
  useEffect(() => {
    const initOCR = async () => {
      try {
        console.log('App: OCRワーカーの初期化を開始します...');
        await initializeOCRWorker();
        console.log('App: OCRワーカーの初期化が完了しました');
      } catch (err) {
        console.error('App: OCRワーカーの初期化中にエラーが発生しました:', err);
        setError('OCRモジュールの初期化に失敗しました。ページを再読み込みしてください。');
      }
    };

    initOCR();

    // クリーンアップ
    return () => {
      terminateOCRWorker();
    };
  }, []);

  /**
   * キャンバスの解像度管理
   * 画像選択時、またはウィンドウリサイズ時に実行。
   * 選択範囲（selection）の変化には依存させないことで、ドラッグ中の不意な解像度変更やリセットを防ぎます。
   */
  useEffect(() => {
    const updateResolution = () => {
      if (!selectedImage || !canvasRef.current || !containerRef.current) return;

      const canvas = canvasRef.current;
      const containerWidth = containerRef.current.clientWidth;
      if (containerWidth === 0) return;

      const scale = containerWidth / selectedImage.width;
      const targetHeight = selectedImage.height * scale;

      // キャンバスの内部解像度を更新（変更がある場合のみ）
      // canvas.widthへの代入はブラウザの仕様で内容をクリアするため、必要な時だけ行います
      if (canvas.width !== containerWidth || canvas.height !== targetHeight) {
        canvas.width = containerWidth;
        canvas.height = targetHeight;
        
        // 状態を更新して、描画用のEffectをトリガーする
        setCanvasResolution({ w: containerWidth, h: targetHeight });
        // サイズが実際に変わった場合のみ選択範囲をリセット
        setSelection(null);
      }
    };

    updateResolution();
    window.addEventListener('resize', updateResolution);
    return () => window.removeEventListener('resize', updateResolution);
  }, [selectedImage]);

  /**
   * キャンバスの描画処理
   * 画像、選択範囲、または解像度が確定・変更された時に実行。
   */
  useEffect(() => {
    if (!selectedImage || !canvasRef.current || canvasResolution.w === 0) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    // 1. 画像の描画（背景）
    ctx.drawImage(selectedImage, 0, 0, canvas.width, canvas.height);

    // 2. 選択範囲のオーバーレイ描画
    if (selection) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(0, 0, canvas.width, selection.y); // 上
      ctx.fillRect(0, selection.y + selection.height, canvas.width, canvas.height - (selection.y + selection.height)); // 下
      ctx.fillRect(0, selection.y, selection.x, selection.height); // 左
      ctx.fillRect(selection.x + selection.width, selection.y, canvas.width - (selection.x + selection.width), selection.height); // 右

      ctx.strokeStyle = '#00ff00';
      ctx.lineWidth = 2;
      ctx.strokeRect(selection.x, selection.y, selection.width, selection.height);
    }
  }, [selectedImage, selection, canvasResolution]);

  /**
   * 画像がアップロードされた時の処理
   * ここでは解析を行わず、プレビューのみを表示する
   */
  const handleImageSelected = (file, imageElement) => {
    console.log('App: 画像を受信しました。解析範囲を選択してください。');
    setError('');
    setSelectedImage(imageElement);
    setSelection(null); // 選択リセット
    setCanvasResolution({ w: 0, h: 0 }); // 解像度も初期化
    setPreprocessedImage(null);
    setOcrText('');
    setTalismans([]);
  };

  /**
   * スキャン実行処理（ユーザーがボタンをクリックした時に呼び出す）
   */
  const handleStartScan = async () => {
    if (!selectedImage || !selection || selection.width < 5) {
      setError('解析する範囲を選択してください。');
      return;
    }

    try {
      console.log('App: 範囲解析を開始します...');
      setError('');
      setIsProcessing(true);
      
      // 30秒のタイムアウト用Promise
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('TIMEOUT')), 30000)
      );

      // 実際の画像解析フローのPromise
      const processPromise = (async () => {
        // タイムアウトなどでワーカーが終了している場合に備えて初期化を確認
        await initializeOCRWorker();

        // 表示上のCanvas座標を元の画像解像度の座標に変換
        const scale = selectedImage.width / canvasRef.current.width;
        const padding = 5; // 文字の切れを防ぐためのパディング
        
        const realCropArea = {
          x: Math.max(0, (selection.x - padding) * scale),
          y: Math.max(0, (selection.y - padding) * scale),
          width: (selection.width + padding * 2) * scale,
          height: (selection.height + padding * 2) * scale
        };

        // 画像前処理
        console.log('App: 画像の前処理を開始します...');
        const canvas = preprocessImageForOCR(selectedImage, realCropArea);

        // CanvasからBlobを作成（原本のFileオブジェクトではなく、前処理済みのクリーンなBlobを使用）
        // これにより DataCloneError を回避し、解析精度も向上します
        const processedBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));

        const preprocessedDataURL = canvasToDataURL(canvas);
        setPreprocessedImage(preprocessedDataURL);
        console.log('App: 前処理が完了しました');

        // OCR処理
        console.log('App: OCRエンジンによる文字認識を開始します...');
        const text = await ocrFromBlob(processedBlob);
        console.log('App: OCR処理が完了しました。取得テキスト:', text);
        setOcrText(text);

        // テキスト解析
        console.log('App: テキストデータのパースを開始します...');
        const parsedData = parseTalismanData(text);
        console.log('App: パース結果:', parsedData);

        if (parsedData && (Array.isArray(parsedData) ? parsedData.length > 0 : true)) {
          const talismanList = Array.isArray(parsedData) ? parsedData : [parsedData];
          setTalismans(talismanList);
        } else {
          setError('護石情報を読み取れませんでした。画像の文字が鮮明か確認してください。');
          setTalismans([]);
        }
      })();

      // 解析処理とタイムアウトを競わせる
      await Promise.race([processPromise, timeoutPromise]);
      console.log('App: 全ての解析ステップが正常に終了しました');

    } catch (err) {
      console.error('App: 処理中にエラーが発生しました:', err);
      if (err.message === 'TIMEOUT') {
        setError('解析処理がタイムアウトしました（30秒）。画像サイズが大きいか、ブラウザの負荷が高い可能性があります。');
        terminateOCRWorker(); // 固まっている可能性があるためOCRワーカーを強制終了
      } else {
        setError('エラーが発生しました: ' + err.message);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  /**
   * 護石データが更新された時
   */
  const handleTalismansUpdate = (updatedTalismans) => {
    setTalismans(updatedTalismans);
  };

  /**
   * CSVダウンロード
   */
  const handleDownloadCSV = () => {
    try {
      downloadCSV(talismans, 'talisman_list.csv');
    } catch (err) {
      setError('ダウンロードエラー: ' + err.message);
    }
  };

  // Canvas上の範囲選択イベントハンドラ
  const handleMouseDown = (e) => {
    if (!selectedImage || isProcessing) return;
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

  return (
    <div className="app-container" ref={containerRef}>
      <header className="app-header">
        <h1>⚔️ MHXX 護石情報 OCR解析ツール</h1>
        <p style={{ color: '#aaa', fontSize: '0.9rem' }}>画像をアップロード &rarr; 範囲選択 &rarr; スキャン</p>
        <p className="subtitle">
          護石一覧画像をアップロードして、スキル情報をCSVでダウンロード
        </p>
      </header>

      <main className="app-main">
        {/* エラー表示 */}
        {error && (
          <div className="error-banner">
            <span className="error-icon">⚠️</span>
            <span>{error}</span>
            <button
              className="error-close"
              onClick={() => setError('')}
            >
              ✕
            </button>
          </div>
        )}

        {/* 画像アップロード */}
        <ImageUploader
          onImageSelected={handleImageSelected}
          isProcessing={isProcessing}
        />

        {/* 範囲選択・プレビューセクション */}
        {selectedImage && (
          <div className="roi-selection-container" style={{ margin: '20px 0' }}>
            <h3>1. 解析範囲を選択してください</h3>
            <p className="instruction-text">護石のスキル名と数値が並んでいる部分をドラッグして囲ってください。</p>
            <div 
              className="canvas-wrapper" 
              style={{ 
                position: 'relative', 
                display: 'inline-block',
                width: '100%',
                aspectRatio: `${selectedImage.width} / ${selectedImage.height}`,
                overflow: 'hidden'
              }}
            >
              <canvas
                ref={canvasRef}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                style={{ cursor: 'crosshair', width: '100%', height: '100%', border: '1px solid #666', borderRadius: '4px', display: 'block' }}
              />
            </div>
            <div className="action-buttons" style={{ marginTop: '10px' }}>
              <button 
                onClick={handleStartScan} 
                disabled={isProcessing || !selection || selection.width < 10}
                className="scan-trigger-button"
                style={{
                  width: '100%',
                  padding: '15px',
                  fontSize: '1.2rem',
                  backgroundColor: '#28a745',
                  color: 'white',
                  border: 'none',
                  borderRadius: '5px',
                  cursor: (isProcessing || !selection) ? 'not-allowed' : 'pointer',
                  boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
                }}
              >
                {isProcessing ? '⌛ スキャン中...' : '2. 選択した範囲を解析する'}
              </button>
            </div>
          </div>
        )}

        {/* 結果表示 */}
        <ResultsTable
          ocrText={ocrText}
          talismans={talismans}
          onTalismansUpdate={handleTalismansUpdate}
          onDownload={handleDownloadCSV}
        />
      </main>

      <footer className="app-footer">
        <p>
          © 2024 MHXX 護石OCR解析ツール | 
          <span> フロントエンドのみで動作（サーバー無し）</span>
        </p>
      </footer>
    </div>
  );
}

export default App;
