import { StoreProvider, useStore } from './store/StoreContext';
import { APP_TITLE } from './constants';
import { ImageUploader } from './components/ImageUploader';
import { ScanResultForm } from './components/ScanResultForm';
import { ResultsTable } from './components/ResultsTable';
import { preprocessImage, segmentImage, imageDataToDataURL } from './utils/imageProcessing';
import { recognizeCellTexts } from './utils/ocrProcessor';
import { parseTalismanFromCellTexts } from './utils/textParser';
import type { CellTexts } from './types';
import skillDictionaryData from './utils/skillDictionary.json';
import './App.css';

const skillDictionary: string[] = skillDictionaryData.skills;

const AppContent = () => {
  const { state, dispatch } = useStore();

  const handlePreprocess = () => {
    if (!state.imageData) return;
    const processed = preprocessImage(state.imageData);
    dispatch({
      type: 'RUN_PREPROCESS',
      payload: { imageData: processed, dataUrl: imageDataToDataURL(processed) },
    });
  };

  const handleSegmentation = () => {
    if (!state.preprocessedImageData) return;
    const cells = segmentImage(state.preprocessedImageData);
    const cellPreviews = (Object.keys(cells) as (keyof CellTexts)[]).reduce((acc, name) => {
      acc[name] = imageDataToDataURL(cells[name]);
      return acc;
    }, {} as Record<keyof CellTexts, string>);

    dispatch({ type: 'RUN_SEGMENTATION', payload: { cells, cellPreviews } });
  };

  const handleOcr = async () => {
    if (!state.cells) return;
    dispatch({ type: 'START_OCR' });
    try {
      const cellTexts = await recognizeCellTexts(state.cells);
      const result = parseTalismanFromCellTexts(cellTexts, skillDictionary);
      dispatch({ type: 'OCR_SUCCESS', payload: { cellTexts, result } });
    } catch (err) {
      dispatch({
        type: 'OCR_ERROR',
        payload: { message: err instanceof Error ? err.message : 'OCR処理に失敗しました' },
      });
    }
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>{APP_TITLE}</h1>
      </header>

      <main className="app-main">
        {state.error && (
          <p role="alert" className="error-banner">
            {state.error}
          </p>
        )}

        {state.step === 1 && <ImageUploader />}

        {state.step > 1 && state.image && (
          <div className="pipeline-container">
            <img src={state.image} alt="アップロードされた画像" className="preview-image" />

            {state.step === 2 && (
              <button type="button" onClick={handlePreprocess}>
                前処理を実行 (Grayscale / Contrast)
              </button>
            )}

            {state.step === 3 && state.preprocessResult && (
              <div>
                <h4>前処理結果</h4>
                <img src={state.preprocessResult} alt="前処理結果" className="preview-image" />
                <button type="button" onClick={handleSegmentation}>
                  セル分割を実行 (ROI Crop)
                </button>
              </div>
            )}

            {state.step === 4 && state.cellPreviews && (
              <div>
                <h4>分割されたセル</h4>
                <div className="cell-preview-grid">
                  {Object.entries(state.cellPreviews).map(([name, src]) => (
                    <div key={name} className="cell-preview">
                      <img src={src} alt={name} />
                      <span>{name}</span>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={handleOcr} disabled={state.isProcessingOcr}>
                  {state.isProcessingOcr ? 'OCR解析中...' : 'OCR解析を実行'}
                </button>
              </div>
            )}

            {state.step === 5 && <ScanResultForm />}
          </div>
        )}

        <ResultsTable />
      </main>
    </div>
  );
};

function App() {
  return (
    <StoreProvider>
      <AppContent />
    </StoreProvider>
  );
}

export default App;
