import { describe, it, expect } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { StoreProvider, useStore } from './StoreContext';
import type { TalismanData } from '../types';

const wrapper = ({ children }: { children: React.ReactNode }) => <StoreProvider>{children}</StoreProvider>;

const sampleResult: TalismanData = { skill1: '攻撃', value1: 5, skill2: null, value2: null, slots: 2 };

describe('StoreContext reducer', () => {
  it('starts with an empty talisman list and no batch in progress', () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    expect(result.current.state.talismans).toEqual([]);
    expect(result.current.state.isBatchProcessing).toBe(false);
    expect(result.current.state.batchProgress).toBeNull();
    expect(result.current.state.batchErrors).toEqual([]);
    expect(result.current.state.batchPages).toEqual([]);
    expect(result.current.state.currentPageIndex).toBe(0);
  });

  it('ADD_BATCH_PAGE appends the uploaded page preview and jumps currentPageIndex to it', () => {
    const { result } = renderHook(() => useStore(), { wrapper });

    act(() => {
      result.current.dispatch({
        type: 'ADD_BATCH_PAGE',
        payload: { fileName: 'list1.png', previewUrl: 'data:image/png;base64,AAA' },
      });
    });

    expect(result.current.state.batchPages).toEqual([{ fileName: 'list1.png', previewUrl: 'data:image/png;base64,AAA' }]);
    expect(result.current.state.currentPageIndex).toBe(0);

    act(() => {
      result.current.dispatch({
        type: 'ADD_BATCH_PAGE',
        payload: { fileName: 'list2.png', previewUrl: 'data:image/png;base64,BBB' },
      });
    });

    expect(result.current.state.batchPages).toEqual([
      { fileName: 'list1.png', previewUrl: 'data:image/png;base64,AAA' },
      { fileName: 'list2.png', previewUrl: 'data:image/png;base64,BBB' },
    ]);
    expect(result.current.state.currentPageIndex).toBe(1);
  });

  it('SET_CURRENT_PAGE_INDEX updates which page is considered current', () => {
    const { result } = renderHook(() => useStore(), { wrapper });

    act(() => {
      result.current.dispatch({ type: 'SET_CURRENT_PAGE_INDEX', payload: { index: 3 } });
    });

    expect(result.current.state.currentPageIndex).toBe(3);
  });

  it('START_BATCH_OCR marks processing as started and resets progress/errors', () => {
    const { result } = renderHook(() => useStore(), { wrapper });

    act(() => {
      result.current.dispatch({ type: 'START_BATCH_OCR', payload: { total: 9 } });
    });

    expect(result.current.state.isBatchProcessing).toBe(true);
    expect(result.current.state.batchProgress).toEqual({ total: 9, completed: 0 });
    expect(result.current.state.batchErrors).toEqual([]);
  });

  it('BATCH_OCR_ITEM_SUCCESS appends the result tagged with its source file and advances progress', () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    act(() => {
      result.current.dispatch({ type: 'START_BATCH_OCR', payload: { total: 2 } });
    });

    act(() => {
      result.current.dispatch({
        type: 'BATCH_OCR_ITEM_SUCCESS',
        payload: { result: sampleResult, fileName: 'list.png' },
      });
    });

    expect(result.current.state.talismans).toEqual([{ data: sampleResult, fileName: 'list.png' }]);
    expect(result.current.state.batchProgress).toEqual({ total: 2, completed: 1 });
  });

  it('BATCH_OCR_ITEM_ERROR records the failure and advances progress without touching the talisman list', () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    act(() => {
      result.current.dispatch({ type: 'START_BATCH_OCR', payload: { total: 2 } });
    });

    act(() => {
      result.current.dispatch({
        type: 'BATCH_OCR_ITEM_ERROR',
        payload: { fileName: 'list.png', rowIndex: 3, message: 'worker crashed' },
      });
    });

    expect(result.current.state.talismans).toEqual([]);
    expect(result.current.state.batchErrors).toEqual([{ fileName: 'list.png', rowIndex: 3, message: 'worker crashed' }]);
    expect(result.current.state.batchProgress).toEqual({ total: 2, completed: 1 });
  });

  it('BATCH_OCR_COMPLETE clears the processing flag without touching results', () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    act(() => {
      result.current.dispatch({ type: 'START_BATCH_OCR', payload: { total: 1 } });
      result.current.dispatch({
        type: 'BATCH_OCR_ITEM_SUCCESS',
        payload: { result: sampleResult, fileName: 'list.png' },
      });
    });

    act(() => {
      result.current.dispatch({ type: 'BATCH_OCR_COMPLETE' });
    });

    expect(result.current.state.isBatchProcessing).toBe(false);
    expect(result.current.state.talismans).toEqual([{ data: sampleResult, fileName: 'list.png' }]);
  });

  it('accumulates multiple talismans across repeated batch items, preserving each source file', () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    const second: TalismanData = { skill1: '防御', value1: 4, skill2: null, value2: null, slots: 1 };

    act(() => {
      result.current.dispatch({
        type: 'BATCH_OCR_ITEM_SUCCESS',
        payload: { result: sampleResult, fileName: 'page1.png' },
      });
      result.current.dispatch({
        type: 'BATCH_OCR_ITEM_SUCCESS',
        payload: { result: second, fileName: 'page2.png' },
      });
    });

    expect(result.current.state.talismans).toEqual([
      { data: sampleResult, fileName: 'page1.png' },
      { data: second, fileName: 'page2.png' },
    ]);
  });

  it('REMOVE_TALISMAN removes only the targeted index', () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    const second: TalismanData = { skill1: '防御', value1: 4, skill2: null, value2: null, slots: 1 };
    act(() => {
      result.current.dispatch({
        type: 'BATCH_OCR_ITEM_SUCCESS',
        payload: { result: sampleResult, fileName: 'list.png' },
      });
      result.current.dispatch({
        type: 'BATCH_OCR_ITEM_SUCCESS',
        payload: { result: second, fileName: 'list.png' },
      });
    });

    act(() => {
      result.current.dispatch({ type: 'REMOVE_TALISMAN', payload: { index: 0 } });
    });

    expect(result.current.state.talismans).toEqual([{ data: second, fileName: 'list.png' }]);
  });

  it('UPDATE_TALISMAN replaces the data at the given index without touching its source file', () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    act(() => {
      result.current.dispatch({
        type: 'BATCH_OCR_ITEM_SUCCESS',
        payload: { result: sampleResult, fileName: 'list.png' },
      });
    });

    const edited: TalismanData = { ...sampleResult, value1: 9 };
    act(() => {
      result.current.dispatch({ type: 'UPDATE_TALISMAN', payload: { index: 0, data: edited } });
    });

    expect(result.current.state.talismans).toEqual([{ data: edited, fileName: 'list.png' }]);
  });

  it('throws when useStore is used outside a StoreProvider', () => {
    expect(() => renderHook(() => useStore())).toThrow('useStore must be used within StoreProvider');
  });
});
