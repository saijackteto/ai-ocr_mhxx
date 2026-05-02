import React, { useRef } from 'react';
import './ImageUploader.css';

/**
 * 画像アップロードコンポーネント
 */
export function ImageUploader({ onImageSelected, isProcessing }) {
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          onImageSelected(file, img);
        };
        img.onerror = () => {
          alert('画像の読み込みに失敗しました');
        };
        img.src = event.target.result;
      };
      reader.readAsDataURL(file);
      // 同じファイルを再度選択してもイベントが発生するようにリセット
      e.target.value = '';
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();

    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      fileInputRef.current.files = files;
      const event = new Event('change', { bubbles: true });
      fileInputRef.current.dispatchEvent(event);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div className="uploader-container">
      <h2>📸 護石画像をアップロード</h2>
      
      <div
        className="drop-zone"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/jpg"
          onChange={handleFileChange}
          disabled={isProcessing}
          style={{ display: 'none' }}
        />
        
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={isProcessing}
          className="upload-button"
        >
          {isProcessing ? '処理中...' : 'ここにドラッグ＆ドロップ\nまたはクリック'}
        </button>
        
        <p className="supported-formats">
          サポート形式: PNG, JPG (推奨: 護石一覧画面のスクリーンショット)
        </p>
      </div>
    </div>
  );
}
