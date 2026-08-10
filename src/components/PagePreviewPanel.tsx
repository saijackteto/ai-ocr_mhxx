import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../store/StoreContext';
import './PagePreviewPanel.css';

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.25;

const clampZoom = (value: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));

export const PagePreviewPanel: React.FC = () => {
  const { state, dispatch } = useStore();
  const { batchPages, currentPageIndex } = state;

  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragOrigin = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null);

  useEffect(() => {
    setZoom(MIN_ZOOM);
    setPan({ x: 0, y: 0 });
  }, [currentPageIndex]);

  const goTo = (index: number) => {
    dispatch({ type: 'SET_CURRENT_PAGE_INDEX', payload: { index } });
  };

  const zoomIn = () => setZoom((z) => clampZoom(Math.round((z + ZOOM_STEP) * 100) / 100));

  const zoomOut = () =>
    setZoom((z) => {
      const next = clampZoom(Math.round((z - ZOOM_STEP) * 100) / 100);
      if (next === MIN_ZOOM) setPan({ x: 0, y: 0 });
      return next;
    });

  const zoomReset = () => {
    setZoom(MIN_ZOOM);
    setPan({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom <= MIN_ZOOM) return;
    dragOrigin.current = { startX: e.clientX, startY: e.clientY, panX: pan.x, panY: pan.y };
    setIsDragging(true);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragOrigin.current) return;
    const { startX, startY, panX, panY } = dragOrigin.current;
    setPan({ x: panX + (e.clientX - startX), y: panY + (e.clientY - startY) });
  };

  const endDrag = () => {
    dragOrigin.current = null;
    setIsDragging(false);
  };

  const canZoomOut = zoom > MIN_ZOOM;
  const canReset = zoom !== MIN_ZOOM || pan.x !== 0 || pan.y !== 0;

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

          <div className="page-preview-zoom-controls">
            <button type="button" onClick={zoomOut} disabled={!canZoomOut} aria-label="縮小">
              −
            </button>
            <span className="page-preview-zoom-level">{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={zoomIn} disabled={zoom >= MAX_ZOOM} aria-label="拡大">
              ＋
            </button>
            <button type="button" onClick={zoomReset} disabled={!canReset}>
              リセット
            </button>
          </div>

          <div
            className="page-preview-viewport"
            data-draggable={canZoomOut}
            data-dragging={isDragging}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={endDrag}
            onMouseLeave={endDrag}
          >
            <img
              src={batchPages[currentPageIndex].previewUrl}
              alt={`${batchPages[currentPageIndex].fileName} のOCR元画像`}
              className="page-preview-image"
              style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
              draggable={false}
            />
          </div>
        </>
      )}
    </div>
  );
};
