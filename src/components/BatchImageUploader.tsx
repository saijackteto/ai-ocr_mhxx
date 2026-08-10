import React, { ChangeEvent, DragEvent } from 'react';
import { useStore } from '../store/StoreContext';
import { runBatchOcr } from '../utils/batchProcessor';
import { LIST_ROW_COUNT } from '../utils/imageProcessing';
import skillDictionaryData from '../utils/skillDictionary.json';
import './BatchImageUploader.css';

const skillDictionary: string[] = skillDictionaryData.skills;

export const BatchImageUploader: React.FC = () => {
  const { state, dispatch } = useStore();

  const processFiles = async (files: File[]) => {
    if (files.length === 0) return;

    dispatch({ type: 'START_BATCH_OCR', payload: { total: files.length * LIST_ROW_COUNT } });

    await runBatchOcr(
      files,
      skillDictionary,
      (item) => {
        if (item.result) {
          dispatch({ type: 'BATCH_OCR_ITEM_SUCCESS', payload: { result: item.result, fileName: item.fileName } });
        } else {
          dispatch({
            type: 'BATCH_OCR_ITEM_ERROR',
            payload: {
              fileName: item.fileName,
              rowIndex: item.rowIndex,
              message: item.error ?? 'OCR処理に失敗しました',
            },
          });
        }
      },
      (page) => {
        dispatch({ type: 'ADD_BATCH_PAGE', payload: page });
      }
    );

    dispatch({ type: 'BATCH_OCR_COMPLETE' });
  };

  const handleFilesChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    processFiles(files);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    processFiles(Array.from(e.dataTransfer.files ?? []));
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  return (
    <div className="batch-uploader-container">
      <h2>🗂️ 護石一覧画面を一括OCR</h2>
      <div className="batch-drop-zone" onDrop={handleDrop} onDragOver={handleDragOver}>
        <label className="batch-upload-label">
          <input
            type="file"
            accept="image/png,image/jpeg,image/jpg"
            multiple
            onChange={handleFilesChange}
            disabled={state.isBatchProcessing}
            aria-label="護石一覧画像を一括選択"
          />
          護石一覧画面のスクリーンショットを選択すると、1枚につき表示されている護石(最大9件)を自動でOCR解析してリストに追加します
        </label>
        <p className="batch-supported-formats">
          複数枚まとめて選択すると、画面をまたいで一括で処理します (例: 1/18, 2/18, ... の各ページ)
        </p>
      </div>

      {state.isBatchProcessing && state.batchProgress && (
        <p className="batch-progress" role="status">
          一括OCR処理中... {state.batchProgress.completed}/{state.batchProgress.total}件
        </p>
      )}

      {state.batchErrors.length > 0 && (
        <div className="batch-errors" role="alert">
          <p>{state.batchErrors.length}件の護石でOCRに失敗しました:</p>
          <ul>
            {state.batchErrors.map((batchError, index) => (
              <li key={`${batchError.fileName}-${batchError.rowIndex}-${index}`}>
                {batchError.fileName} ({batchError.rowIndex + 1}件目): {batchError.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
