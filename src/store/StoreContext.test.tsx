import { describe, it, expect } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { StoreProvider, useStore } from './StoreContext';
import type { TalismanData } from '../types';

const fakeImageData = { data: new Uint8ClampedArray(4), width: 1, height: 1, colorSpace: 'srgb' } as ImageData;

const wrapper = ({ children }: { children: React.ReactNode }) => <StoreProvider>{children}</StoreProvider>;

const sampleResult: TalismanData = { skill1: '攻撃', value1: 5, skill2: null, value2: null, slots: 2 };

describe('StoreContext reducer', () => {
  it('starts at step 1 with an empty talisman list', () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    expect(result.current.state.step).toBe(1);
    expect(result.current.state.talismans).toEqual([]);
  });

  it('UPLOAD_IMAGE moves to step 2 and stores the image', () => {
    const { result } = renderHook(() => useStore(), { wrapper });

    act(() => {
      result.current.dispatch({
        type: 'UPLOAD_IMAGE',
        payload: { preview: 'data:preview', imageData: fakeImageData },
      });
    });

    expect(result.current.state.step).toBe(2);
    expect(result.current.state.image).toBe('data:preview');
    expect(result.current.state.imageData).toBe(fakeImageData);
  });

  it('walks the full pipeline from upload to a reviewable result', () => {
    const { result } = renderHook(() => useStore(), { wrapper });

    act(() => {
      result.current.dispatch({
        type: 'UPLOAD_IMAGE',
        payload: { preview: 'data:preview', imageData: fakeImageData },
      });
    });
    act(() => {
      result.current.dispatch({
        type: 'RUN_PREPROCESS',
        payload: { imageData: fakeImageData, dataUrl: 'data:preprocessed' },
      });
    });
    expect(result.current.state.step).toBe(3);

    const cells = { skill1_name: fakeImageData } as never;
    const cellPreviews = { skill1_name: 'data:cell' } as never;
    act(() => {
      result.current.dispatch({ type: 'RUN_SEGMENTATION', payload: { cells, cellPreviews } });
    });
    expect(result.current.state.step).toBe(4);

    act(() => {
      result.current.dispatch({ type: 'START_OCR' });
    });
    expect(result.current.state.isProcessingOcr).toBe(true);

    act(() => {
      result.current.dispatch({
        type: 'OCR_SUCCESS',
        payload: { cellTexts: { skill1_name: '攻撃' } as never, result: sampleResult },
      });
    });
    expect(result.current.state.step).toBe(5);
    expect(result.current.state.isProcessingOcr).toBe(false);
    expect(result.current.state.currentResult).toEqual(sampleResult);
  });

  it('OCR_ERROR surfaces the message and stays on the OCR step', () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    act(() => {
      result.current.dispatch({ type: 'SET_STEP', payload: 4 });
      result.current.dispatch({ type: 'START_OCR' });
    });

    act(() => {
      result.current.dispatch({ type: 'OCR_ERROR', payload: { message: 'OCR処理に失敗しました' } });
    });

    expect(result.current.state.error).toBe('OCR処理に失敗しました');
    expect(result.current.state.isProcessingOcr).toBe(false);
    expect(result.current.state.step).toBe(4);
  });

  it('UPDATE_CURRENT_RESULT edits a single field of the in-progress result', () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    act(() => {
      result.current.dispatch({
        type: 'OCR_SUCCESS',
        payload: { cellTexts: {} as never, result: sampleResult },
      });
    });

    act(() => {
      result.current.dispatch({
        type: 'UPDATE_CURRENT_RESULT',
        payload: { field: 'value1', value: 7 },
      });
    });

    expect(result.current.state.currentResult).toEqual({ ...sampleResult, value1: 7 });
  });

  it('ADD_TO_LIST appends the current result and resets the scan back to step 1', () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    act(() => {
      result.current.dispatch({
        type: 'UPLOAD_IMAGE',
        payload: { preview: 'data:preview', imageData: fakeImageData },
      });
      result.current.dispatch({
        type: 'OCR_SUCCESS',
        payload: { cellTexts: {} as never, result: sampleResult },
      });
    });

    act(() => {
      result.current.dispatch({ type: 'ADD_TO_LIST' });
    });

    expect(result.current.state.talismans).toEqual([sampleResult]);
    expect(result.current.state.step).toBe(1);
    expect(result.current.state.currentResult).toBeNull();
    expect(result.current.state.image).toBeNull();
  });

  it('ADD_TO_LIST is a no-op when there is no current result', () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    act(() => {
      result.current.dispatch({ type: 'ADD_TO_LIST' });
    });
    expect(result.current.state.talismans).toEqual([]);
  });

  it('accumulates multiple talismans across repeated scans', () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    const second: TalismanData = { skill1: '防御', value1: 4, skill2: null, value2: null, slots: 1 };

    act(() => {
      result.current.dispatch({ type: 'OCR_SUCCESS', payload: { cellTexts: {} as never, result: sampleResult } });
      result.current.dispatch({ type: 'ADD_TO_LIST' });
    });
    act(() => {
      result.current.dispatch({ type: 'OCR_SUCCESS', payload: { cellTexts: {} as never, result: second } });
      result.current.dispatch({ type: 'ADD_TO_LIST' });
    });

    expect(result.current.state.talismans).toEqual([sampleResult, second]);
  });

  it('REMOVE_TALISMAN removes only the targeted index', () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    const second: TalismanData = { skill1: '防御', value1: 4, skill2: null, value2: null, slots: 1 };
    act(() => {
      result.current.dispatch({ type: 'OCR_SUCCESS', payload: { cellTexts: {} as never, result: sampleResult } });
      result.current.dispatch({ type: 'ADD_TO_LIST' });
      result.current.dispatch({ type: 'OCR_SUCCESS', payload: { cellTexts: {} as never, result: second } });
      result.current.dispatch({ type: 'ADD_TO_LIST' });
    });

    act(() => {
      result.current.dispatch({ type: 'REMOVE_TALISMAN', payload: { index: 0 } });
    });

    expect(result.current.state.talismans).toEqual([second]);
  });

  it('UPDATE_TALISMAN replaces the data at the given index', () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    act(() => {
      result.current.dispatch({ type: 'OCR_SUCCESS', payload: { cellTexts: {} as never, result: sampleResult } });
      result.current.dispatch({ type: 'ADD_TO_LIST' });
    });

    const edited: TalismanData = { ...sampleResult, value1: 9 };
    act(() => {
      result.current.dispatch({ type: 'UPDATE_TALISMAN', payload: { index: 0, data: edited } });
    });

    expect(result.current.state.talismans).toEqual([edited]);
  });

  it('RESET_SCAN discards in-progress scan state without touching the talisman list', () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    act(() => {
      result.current.dispatch({ type: 'OCR_SUCCESS', payload: { cellTexts: {} as never, result: sampleResult } });
      result.current.dispatch({ type: 'ADD_TO_LIST' });
    });
    act(() => {
      result.current.dispatch({
        type: 'UPLOAD_IMAGE',
        payload: { preview: 'data:preview', imageData: fakeImageData },
      });
    });

    act(() => {
      result.current.dispatch({ type: 'RESET_SCAN' });
    });

    expect(result.current.state.step).toBe(1);
    expect(result.current.state.image).toBeNull();
    expect(result.current.state.talismans).toEqual([sampleResult]);
  });

  it('throws when useStore is used outside a StoreProvider', () => {
    expect(() => renderHook(() => useStore())).toThrow('useStore must be used within StoreProvider');
  });
});
