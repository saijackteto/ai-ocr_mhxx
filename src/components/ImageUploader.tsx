import React, { ChangeEvent, DragEvent, useState } from 'react';
import { useStore } from '../store/StoreContext';
import { imageElementToImageData } from '../utils/imageProcessing';
import './ImageUploader.css';

function loadImageDataFromFile(file: File): Promise<{ preview: string; imageData: ImageData }> {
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

export const ImageUploader: React.FC = () => {
  const { dispatch } = useStore();
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    setError(null);
    try {
      const { preview, imageData } = await loadImageDataFromFile(file);
      dispatch({ type: 'UPLOAD_IMAGE', payload: { preview, imageData } });
    } catch (err) {
      setError(err instanceof Error ? err.message : '画像の読み込みに失敗しました');
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  return (
    <div className="uploader-container">
      <h2>📸 護石画像をアップロード</h2>
      <div className="drop-zone" onDrop={handleDrop} onDragOver={handleDragOver}>
        <label className="upload-label">
          <input
            type="file"
            accept="image/png,image/jpeg,image/jpg"
            onChange={handleFileChange}
            aria-label="護石画像を選択"
          />
          ここにドラッグ＆ドロップ、またはクリックして選択
        </label>
        <p className="supported-formats">
          サポート形式: PNG, JPG (推奨: お守り詳細画面のスクリーンショット)
        </p>
      </div>
      {error && (
        <p role="alert" className="upload-error">
          {error}
        </p>
      )}
    </div>
  );
};
