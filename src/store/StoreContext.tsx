import React, { createContext, useReducer, useContext, ReactNode } from 'react';
import type { CellTexts, Step, TalismanData } from '../types';

interface AppState {
  step: Step;
  image: string | null; // アップロード画像のプレビュー用DataURL
  imageData: ImageData | null; // アップロード画像の生ピクセルデータ
  preprocessedImageData: ImageData | null;
  preprocessResult: string | null; // 前処理結果のプレビュー用DataURL
  cells: Record<keyof CellTexts, ImageData> | null;
  cellPreviews: Record<keyof CellTexts, string> | null;
  cellTexts: CellTexts | null; // セルごとのOCR認識テキスト (デバッグ用)
  currentResult: TalismanData | null; // 現在スキャン中の護石データ (リスト追加前に編集可能)
  isProcessingOcr: boolean;
  error: string | null;
  talismans: TalismanData[]; // 確定した護石データのリスト
}

type Action =
  | { type: 'UPLOAD_IMAGE'; payload: { preview: string; imageData: ImageData } }
  | { type: 'RUN_PREPROCESS'; payload: { imageData: ImageData; dataUrl: string } }
  | {
      type: 'RUN_SEGMENTATION';
      payload: { cells: Record<keyof CellTexts, ImageData>; cellPreviews: Record<keyof CellTexts, string> };
    }
  | { type: 'START_OCR' }
  | { type: 'OCR_SUCCESS'; payload: { cellTexts: CellTexts; result: TalismanData } }
  | { type: 'OCR_ERROR'; payload: { message: string } }
  | { type: 'UPDATE_CURRENT_RESULT'; payload: { field: keyof TalismanData; value: string | number | null } }
  | { type: 'ADD_TO_LIST' }
  | { type: 'REMOVE_TALISMAN'; payload: { index: number } }
  | { type: 'UPDATE_TALISMAN'; payload: { index: number; data: TalismanData } }
  | { type: 'RESET_SCAN' }
  | { type: 'SET_STEP'; payload: Step };

const emptyScanState = {
  image: null,
  imageData: null,
  preprocessedImageData: null,
  preprocessResult: null,
  cells: null,
  cellPreviews: null,
  cellTexts: null,
  currentResult: null,
  isProcessingOcr: false,
  error: null,
} as const;

const initialState: AppState = {
  step: 1,
  talismans: [],
  ...emptyScanState,
};

const reducer = (state: AppState, action: Action): AppState => {
  switch (action.type) {
    case 'UPLOAD_IMAGE':
      return {
        ...state,
        ...emptyScanState,
        image: action.payload.preview,
        imageData: action.payload.imageData,
        step: 2,
      };
    case 'RUN_PREPROCESS':
      return {
        ...state,
        preprocessedImageData: action.payload.imageData,
        preprocessResult: action.payload.dataUrl,
        step: 3,
      };
    case 'RUN_SEGMENTATION':
      return {
        ...state,
        cells: action.payload.cells,
        cellPreviews: action.payload.cellPreviews,
        step: 4,
      };
    case 'START_OCR':
      return {
        ...state,
        isProcessingOcr: true,
        error: null,
      };
    case 'OCR_SUCCESS':
      return {
        ...state,
        isProcessingOcr: false,
        cellTexts: action.payload.cellTexts,
        currentResult: action.payload.result,
        step: 5,
      };
    case 'OCR_ERROR':
      return {
        ...state,
        isProcessingOcr: false,
        error: action.payload.message,
      };
    case 'UPDATE_CURRENT_RESULT':
      if (!state.currentResult) return state;
      return {
        ...state,
        currentResult: {
          ...state.currentResult,
          [action.payload.field]: action.payload.value,
        } as TalismanData,
      };
    case 'ADD_TO_LIST':
      if (!state.currentResult) return state;
      return {
        ...state,
        talismans: [...state.talismans, state.currentResult],
        ...emptyScanState,
        step: 1,
      };
    case 'REMOVE_TALISMAN':
      return {
        ...state,
        talismans: state.talismans.filter((_, i) => i !== action.payload.index),
      };
    case 'UPDATE_TALISMAN': {
      const updated = [...state.talismans];
      updated[action.payload.index] = action.payload.data;
      return { ...state, talismans: updated };
    }
    case 'RESET_SCAN':
      return {
        ...state,
        ...emptyScanState,
        step: 1,
      };
    case 'SET_STEP':
      return { ...state, step: action.payload };
    default:
      return state;
  }
};

const StoreContext = createContext<
  | {
      state: AppState;
      dispatch: React.Dispatch<Action>;
    }
  | undefined
>(undefined);

export const StoreProvider = ({ children }: { children: ReactNode }) => {
  const [state, dispatch] = useReducer(reducer, initialState);
  return <StoreContext.Provider value={{ state, dispatch }}>{children}</StoreContext.Provider>;
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStore must be used within StoreProvider');
  return context;
};

export type { AppState, Action };
