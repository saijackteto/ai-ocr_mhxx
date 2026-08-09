import React from 'react';
import { useStore } from '../store/StoreContext';
import type { TalismanData } from '../types';
import './ScanResultForm.css';

export const ScanResultForm: React.FC = () => {
  const { state, dispatch } = useStore();
  const { currentResult, cellTexts } = state;

  if (!currentResult) return null;

  const handleChange = (field: keyof TalismanData, rawValue: string) => {
    let value: string | number | null;
    if (field === 'value1' || field === 'value2') {
      value = rawValue === '' ? null : Number(rawValue);
    } else if (field === 'slots') {
      value = rawValue === '' ? 0 : Math.min(3, Math.max(0, Number(rawValue)));
    } else {
      value = rawValue === '' ? null : rawValue;
    }
    dispatch({ type: 'UPDATE_CURRENT_RESULT', payload: { field, value } });
  };

  return (
    <div className="scan-result-form">
      <h3>解析結果を確認</h3>
      <div className="scan-result-fields">
        <label>
          スキル1
          <input
            type="text"
            value={currentResult.skill1 ?? ''}
            onChange={(e) => handleChange('skill1', e.target.value)}
          />
        </label>
        <label>
          値1
          <input
            type="number"
            value={currentResult.value1 ?? ''}
            onChange={(e) => handleChange('value1', e.target.value)}
          />
        </label>
        <label>
          スキル2
          <input
            type="text"
            value={currentResult.skill2 ?? ''}
            onChange={(e) => handleChange('skill2', e.target.value)}
          />
        </label>
        <label>
          値2
          <input
            type="number"
            value={currentResult.value2 ?? ''}
            onChange={(e) => handleChange('value2', e.target.value)}
          />
        </label>
        <label>
          スロット
          <input
            type="number"
            min={0}
            max={3}
            value={currentResult.slots}
            onChange={(e) => handleChange('slots', e.target.value)}
          />
        </label>
      </div>

      <div className="scan-result-actions">
        <button type="button" onClick={() => dispatch({ type: 'ADD_TO_LIST' })}>
          リストに追加
        </button>
        <button type="button" onClick={() => dispatch({ type: 'RESET_SCAN' })}>
          破棄してやり直す
        </button>
      </div>

      {cellTexts && (
        <details className="ocr-debug">
          <summary>OCR認識テキスト (デバッグ用)</summary>
          <ul>
            {Object.entries(cellTexts).map(([name, text]) => (
              <li key={name}>
                <strong>{name}:</strong> {text || '(空)'}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
};
