import React, { useState, useEffect } from 'react';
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

  /**
   * OCRワーカーの初期化
   */
  useEffect(() => {
    const initOCR = async () => {
      try {
        await initializeOCRWorker();
        console.log('OCRワーカーが初期化されました');
      } catch (err) {
        console.error('OCRワーカーの初期化エラー:', err);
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
   * 画像がアップロードされた時の処理
   */
  const handleImageSelected = async (file, imageElement) => {
    try {
      setError('');
      setIsProcessing(true);
      setSelectedImage(imageElement);

      // 画像前処理
      const canvas = preprocessImageForOCR(imageElement);
      const preprocessedDataURL = canvasToDataURL(canvas);
      setPreprocessedImage(preprocessedDataURL);

      // OCR処理
      console.log('OCR処理を開始します...');
      const text = await ocrFromBlob(file);
      console.log('OCR結果:', text);
      setOcrText(text);

      // テキスト解析
      const talismanData = parseTalismanData(text);
      setTalismans([talismanData]);

      setIsProcessing(false);
    } catch (err) {
      console.error('処理エラー:', err);
      setError('エラーが発生しました: ' + err.message);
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

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>⚔️ MHXX 護石情報 OCR解析ツール</h1>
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

        {/* 画像プレビューセクション */}
        {selectedImage && (
          <div className="preview-section">
            <div className="preview-column">
              <h3>元の画像</h3>
              <img
                src={selectedImage.src}
                alt="元の画像"
                className="preview-image"
              />
            </div>
            {preprocessedImage && (
              <div className="preview-column">
                <h3>前処理後</h3>
                <img
                  src={preprocessedImage}
                  alt="前処理後の画像"
                  className="preview-image"
                />
              </div>
            )}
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
