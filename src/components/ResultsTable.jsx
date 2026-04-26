import React, { useState } from 'react';
import './ResultsTable.css';

/**
 * 結果表示テーブルコンポーネント
 * OCR結果の確認と手動修正が可能
 */
export function ResultsTable({ ocrText, talismans, onTalismansUpdate, onDownload }) {
  const [expandedIndex, setExpandedIndex] = useState(null);
  const [editingIndex, setEditingIndex] = useState(null);
  const [editedData, setEditedData] = useState(null);

  const handleEdit = (index) => {
    setEditingIndex(index);
    setEditedData({ ...talismans[index] });
  };

  const handleSave = (index) => {
    const updatedTalismans = [...talismans];
    updatedTalismans[index] = editedData;
    onTalismansUpdate(updatedTalismans);
    setEditingIndex(null);
    setEditedData(null);
  };

  const handleCancel = () => {
    setEditingIndex(null);
    setEditedData(null);
  };

  const handleDelete = (index) => {
    const updatedTalismans = talismans.filter((_, i) => i !== index);
    onTalismansUpdate(updatedTalismans);
  };

  const handleFieldChange = (field, value) => {
    setEditedData({
      ...editedData,
      [field]: field === 'slots' ? parseInt(value, 10) : value,
    });
  };

  return (
    <div className="results-container">
      <div className="results-header">
        <h2>📊 解析結果</h2>
        <p className="result-count">検出された護石: {talismans.length}個</p>
      </div>

      {/* OCR結果テキスト表示 */}
      <div className="ocr-text-section">
        <h3>🔍 OCR認識テキスト</h3>
        <details className="collapsible">
          <summary>OCR結果を表示 (デバッグ用)</summary>
          <div className="ocr-text-box">
            <p>{ocrText || 'テキストなし'}</p>
          </div>
        </details>
      </div>

      {/* テーブル表示 */}
      {talismans.length > 0 ? (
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
                {editingIndex === index ? (
                  <>
                    <td>
                      <input
                        type="text"
                        value={editedData.skill1 || ''}
                        onChange={(e) => handleFieldChange('skill1', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        value={editedData.value1 || ''}
                        onChange={(e) => handleFieldChange('value1', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        value={editedData.skill2 || ''}
                        onChange={(e) => handleFieldChange('skill2', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        value={editedData.value2 || ''}
                        onChange={(e) => handleFieldChange('value2', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        max="3"
                        value={editedData.slots || 0}
                        onChange={(e) => handleFieldChange('slots', e.target.value)}
                      />
                    </td>
                    <td>
                      <button onClick={() => handleSave(index)} className="btn-save">
                        保存
                      </button>
                      <button onClick={handleCancel} className="btn-cancel">
                        キャンセル
                      </button>
                    </td>
                  </>
                ) : (
                  <>
                    <td>{talisman.skill1 || '-'}</td>
                    <td>{talisman.value1 || '-'}</td>
                    <td>{talisman.skill2 || '-'}</td>
                    <td>{talisman.value2 || '-'}</td>
                    <td>{talisman.slots}</td>
                    <td>
                      <button onClick={() => handleEdit(index)} className="btn-edit">
                        編集
                      </button>
                      <button onClick={() => handleDelete(index)} className="btn-delete">
                        削除
                      </button>
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="no-results">画像をアップロードして解析してください</p>
      )}

      {/* ダウンロードボタン */}
      {talismans.length > 0 && (
        <div className="download-section">
          <button onClick={onDownload} className="btn-download">
            📥 CSVでダウンロード
          </button>
          <p className="csv-format">
            形式: スキル1,値1,スキル2,値2,スロット数
          </p>
        </div>
      )}
    </div>
  );
}
