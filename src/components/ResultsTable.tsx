import React, { useState } from 'react';
import { useStore } from '../store/StoreContext';
import { downloadCSV } from '../utils/csvGenerator';
import type { TalismanData } from '../types';
import './ResultsTable.css';

export const ResultsTable: React.FC = () => {
  const { state, dispatch } = useStore();
  const { talismans } = state;
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editedData, setEditedData] = useState<TalismanData | null>(null);

  const startEdit = (index: number) => {
    setEditingIndex(index);
    setEditedData({ ...talismans[index] });
  };

  const saveEdit = (index: number) => {
    if (!editedData) return;
    dispatch({ type: 'UPDATE_TALISMAN', payload: { index, data: editedData } });
    setEditingIndex(null);
    setEditedData(null);
  };

  const cancelEdit = () => {
    setEditingIndex(null);
    setEditedData(null);
  };

  const handleFieldChange = (field: keyof TalismanData, rawValue: string) => {
    if (!editedData) return;
    const isNumeric = field === 'value1' || field === 'value2' || field === 'slots';
    const value = isNumeric
      ? rawValue === ''
        ? field === 'slots'
          ? 0
          : null
        : Number(rawValue)
      : rawValue || null;
    setEditedData({ ...editedData, [field]: value } as TalismanData);
  };

  return (
    <div className="results-container">
      <div className="results-header">
        <h2>📊 スキャン済み護石一覧</h2>
        <p className="result-count">登録済み: {talismans.length}個</p>
      </div>

      {talismans.length === 0 ? (
        <p className="empty-message">まだ護石が登録されていません。</p>
      ) : (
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
            {talismans.map((talisman, index) => (
              <tr key={index} className={editingIndex === index ? 'editing' : ''}>
                <td>{index + 1}</td>
                {editingIndex === index && editedData ? (
                  <>
                    <td>
                      <input
                        type="text"
                        value={editedData.skill1 ?? ''}
                        onChange={(e) => handleFieldChange('skill1', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        value={editedData.value1 ?? ''}
                        onChange={(e) => handleFieldChange('value1', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        value={editedData.skill2 ?? ''}
                        onChange={(e) => handleFieldChange('skill2', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        value={editedData.value2 ?? ''}
                        onChange={(e) => handleFieldChange('value2', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        max={3}
                        value={editedData.slots}
                        onChange={(e) => handleFieldChange('slots', e.target.value)}
                      />
                    </td>
                    <td>
                      <button type="button" onClick={() => saveEdit(index)}>
                        保存
                      </button>
                      <button type="button" onClick={cancelEdit}>
                        キャンセル
                      </button>
                    </td>
                  </>
                ) : (
                  <>
                    <td>{talisman.skill1 ?? '-'}</td>
                    <td>{talisman.value1 ?? '-'}</td>
                    <td>{talisman.skill2 ?? '-'}</td>
                    <td>{talisman.value2 ?? '-'}</td>
                    <td>{talisman.slots}</td>
                    <td>
                      <button type="button" onClick={() => startEdit(index)}>
                        編集
                      </button>
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'REMOVE_TALISMAN', payload: { index } })}
                      >
                        削除
                      </button>
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <button
        type="button"
        className="download-button"
        disabled={talismans.length === 0}
        onClick={() => downloadCSV(talismans)}
      >
        📥 CSVでダウンロード
      </button>
    </div>
  );
};
