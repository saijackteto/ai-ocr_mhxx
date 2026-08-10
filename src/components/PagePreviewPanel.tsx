import React from 'react';
import { useStore } from '../store/StoreContext';
import './PagePreviewPanel.css';

export const PagePreviewPanel: React.FC = () => {
  const { state, dispatch } = useStore();
  const { batchPages, currentPageIndex } = state;

  const goTo = (index: number) => {
    dispatch({ type: 'SET_CURRENT_PAGE_INDEX', payload: { index } });
  };

  return (
    <div className="page-preview-panel">
      <h2>🖼️ OCR元画像</h2>

      {batchPages.length === 0 ? (
        <p className="page-preview-empty">まだ画像がアップロードされていません。</p>
      ) : (
        <>
          <div className="page-preview-nav">
            <button type="button" onClick={() => goTo(Math.max(0, currentPageIndex - 1))} disabled={currentPageIndex === 0}>
              ◀ 前のページ
            </button>
            <span className="page-preview-counter">
              ページ {currentPageIndex + 1} / {batchPages.length}
            </span>
            <button
              type="button"
              onClick={() => goTo(Math.min(batchPages.length - 1, currentPageIndex + 1))}
              disabled={currentPageIndex === batchPages.length - 1}
            >
              次のページ ▶
            </button>
          </div>
          <p className="page-preview-filename">{batchPages[currentPageIndex].fileName}</p>
          <img
            src={batchPages[currentPageIndex].previewUrl}
            alt={`${batchPages[currentPageIndex].fileName} のOCR元画像`}
            className="page-preview-image"
          />
        </>
      )}
    </div>
  );
};
