import React, { createContext, useReducer, useContext, ReactNode } from 'react';
import type { ScannedTalisman, TalismanData } from '../types';

interface AppState {
  talismans: ScannedTalisman[]; // 確定した護石データのリスト (抽出元画像ごとに紐付け)
  isBatchProcessing: boolean;
  batchProgress: { total: number; completed: number } | null;
  batchErrors: { fileName: string; rowIndex: number; message: string }[];
  batchPages: { fileName: string; previewUrl: string }[]; // アップロードされたOCR元画像 (ページごとに確認用)
  currentPageIndex: number; // 現在表示中のページ (batchPages のインデックス)
}

type Action =
  | { type: 'REMOVE_TALISMAN'; payload: { index: number } }
  | { type: 'UPDATE_TALISMAN'; payload: { index: number; data: TalismanData } }
  | { type: 'START_BATCH_OCR'; payload: { total: number } }
  | { type: 'ADD_BATCH_PAGE'; payload: { fileName: string; previewUrl: string } }
  | { type: 'BATCH_OCR_ITEM_SUCCESS'; payload: { result: TalismanData; fileName: string } }
  | { type: 'BATCH_OCR_ITEM_ERROR'; payload: { fileName: string; rowIndex: number; message: string } }
  | { type: 'BATCH_OCR_COMPLETE' }
  | { type: 'SET_CURRENT_PAGE_INDEX'; payload: { index: number } };

const initialState: AppState = {
  talismans: [],
  isBatchProcessing: false,
  batchProgress: null,
  batchErrors: [],
  batchPages: [],
  currentPageIndex: 0,
};

const reducer = (state: AppState, action: Action): AppState => {
  switch (action.type) {
    case 'REMOVE_TALISMAN':
      return {
        ...state,
        talismans: state.talismans.filter((_, i) => i !== action.payload.index),
      };
    case 'UPDATE_TALISMAN': {
      const updated = [...state.talismans];
      updated[action.payload.index] = { ...updated[action.payload.index], data: action.payload.data };
      return { ...state, talismans: updated };
    }
    case 'START_BATCH_OCR':
      return {
        ...state,
        isBatchProcessing: true,
        batchProgress: { total: action.payload.total, completed: 0 },
        batchErrors: [],
      };
    case 'ADD_BATCH_PAGE':
      return {
        ...state,
        batchPages: [...state.batchPages, { fileName: action.payload.fileName, previewUrl: action.payload.previewUrl }],
        // 新しくアップロードされたページを自動的に表示する (確認しやすくするため)
        currentPageIndex: state.batchPages.length,
      };
    case 'BATCH_OCR_ITEM_SUCCESS':
      return {
        ...state,
        talismans: [...state.talismans, { data: action.payload.result, fileName: action.payload.fileName }],
        batchProgress: state.batchProgress
          ? { ...state.batchProgress, completed: state.batchProgress.completed + 1 }
          : state.batchProgress,
      };
    case 'BATCH_OCR_ITEM_ERROR':
      return {
        ...state,
        batchErrors: [
          ...state.batchErrors,
          { fileName: action.payload.fileName, rowIndex: action.payload.rowIndex, message: action.payload.message },
        ],
        batchProgress: state.batchProgress
          ? { ...state.batchProgress, completed: state.batchProgress.completed + 1 }
          : state.batchProgress,
      };
    case 'BATCH_OCR_COMPLETE':
      return { ...state, isBatchProcessing: false };
    case 'SET_CURRENT_PAGE_INDEX':
      return { ...state, currentPageIndex: action.payload.index };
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
