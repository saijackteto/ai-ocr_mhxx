import React, { useState } from 'react';
import { useStore } from '../store/StoreContext';
import { downloadCSV } from '../utils/csvGenerator';
import { SkillAutocompleteInput } from './SkillAutocompleteInput';
import skillDictionaryData from '../utils/skillDictionary.json';
import type { TalismanData } from '../types';
import './ResultsTable.css';

const skillNames: string[] = skillDictionaryData.skills;

export const ResultsTable: React.FC = () => {
  const { state, dispatch } = useStore();
  const { talismans, batchPages, currentPageIndex } = state;
  const [showAllPages, setShowAllPages] = useState(false);

  const currentPage = batchPages[currentPageIndex] ?? null;
  const isFiltered = !showAllPages && currentPage !== null;

  // Keep each row's original index into state.talismans (needed for edit/remove
  // dispatches) even when the visible rows are filtered down to one page.
  const rows = talismans
    .map((talisman, index) => ({ talisman, index }))
    .filter(({ talisman }) => !isFiltered || talisman.fileName === currentPage?.fileName);

  const handleFieldChange = (index: number, field: keyof TalismanData, rawValue: string) => {
    const isNumeric = field === 'value1' || field === 'value2' || field === 'slots';
    const value = isNumeric
      ? rawValue === ''
        ? field === 'slots'
          ? 0
          : null
        : Number(rawValue)
      : rawValue || null;
    dispatch({
      type: 'UPDATE_TALISMAN',
      payload: { index, data: { ...talismans[index].data, [field]: value } as TalismanData },
    });
  };

  return (
    <div className="results-container">
      <div className="results-header">
        <h2>📊 スキャン済み護石一覧</h2>
        <p className="result-count">
          {isFiltered ? `このページ: ${rows.length}件 / 全体: ${talismans.length}個` : `登録済み: ${talismans.length}個`}
        </p>
        {batchPages.length > 0 && (
          <label className="show-all-toggle">
            <input
              type="checkbox"
              checked={showAllPages}
              onChange={(e) => setShowAllPages(e.target.checked)}
            />
            すべてのページを表示
          </label>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="empty-message">
          {isFiltered ? 'このページの護石はまだ登録されていません。' : 'まだ護石が登録されていません。'}
        </p>
      ) : (
        <div className="talismans-table-scroll">
          <table className="talismans-table">
            <thead>
              <tr>
                <th>#</th>
                <th>スキル1</th>
                <th>値1</th>
                <th>スキル2</th>
                <th>値2</th>
                <th>スロット</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ talisman, index }) => (
                <tr key={index}>
                  <td>{index + 1}</td>
                  <td>
                    <SkillAutocompleteInput
                      aria-label={`スキル1 (${index + 1}件目)`}
                      value={talisman.data.skill1 ?? ''}
                      onChange={(v) => handleFieldChange(index, 'skill1', v)}
                      skills={skillNames}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      aria-label={`値1 (${index + 1}件目)`}
                      value={talisman.data.value1 ?? ''}
                      onChange={(e) => handleFieldChange(index, 'value1', e.target.value)}
                    />
                  </td>
                  <td>
                    <SkillAutocompleteInput
                      aria-label={`スキル2 (${index + 1}件目)`}
                      value={talisman.data.skill2 ?? ''}
                      onChange={(v) => handleFieldChange(index, 'skill2', v)}
                      skills={skillNames}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      aria-label={`値2 (${index + 1}件目)`}
                      value={talisman.data.value2 ?? ''}
                      onChange={(e) => handleFieldChange(index, 'value2', e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      aria-label={`スロット (${index + 1}件目)`}
                      min={0}
                      max={3}
                      value={talisman.data.slots}
                      onChange={(e) => handleFieldChange(index, 'slots', e.target.value)}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="delete-button"
                      onClick={() => dispatch({ type: 'REMOVE_TALISMAN', payload: { index } })}
                    >
                      削除
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <button
        type="button"
        className="download-button"
        disabled={talismans.length === 0}
        onClick={() => downloadCSV(talismans.map((t) => t.data))}
      >
        📥 CSVでダウンロード (全ページ)
      </button>
    </div>
  );
};
