/**
 * CSV生成モジュール
 * 護石データからCSV形式のテキストを生成
 */

/**
 * 単一の護石データをCSV行に変換
 * フォーマット: スキル1,値1,スキル2,値2,スロット数
 */
export function talismanToCSVRow(talismanData) {
  const parts = [];

  // スキル1と値1
  if (talismanData.skill1) {
    parts.push(talismanData.skill1);
    parts.push(talismanData.value1 || '');
  }

  // スキル2と値2
  if (talismanData.skill2) {
    parts.push(talismanData.skill2);
    parts.push(talismanData.value2 || '');
  }

  // スロット数
  parts.push(talismanData.slots || 0);

  return parts.map(escapeCsvField).join(',');
}

/**
 * CSV フィールドをエスケープ
 * コンマ、引用符、改行を含む場合は引用符で囲む
 */
function escapeCsvField(field) {
  const fieldStr = String(field);
  if (fieldStr.includes(',') || fieldStr.includes('"') || fieldStr.includes('\n')) {
    return `"${fieldStr.replace(/"/g, '""')}"`;
  }
  return fieldStr;
}

/**
 * 複数の護石データをCSVに変換
 */
export function talismansToCSV(talismansData) {
  const rows = talismansData.map(talismanToCSVRow);
  return rows.join('\n');
}

/**
 * CSVを生成してダウンロード
 */
export function downloadCSV(talismansData, filename = 'talisman_list.csv') {
  const csvContent = talismansToCSV(talismansData);

  // BOM を付加 (Excel で正しく日本語表示)
  const bom = new Uint8Array([0xef, 0xbb, 0xbf]);
  const blob = new Blob([bom, csvContent], { type: 'text/csv;charset=utf-8;' });

  // ダウンロードリンクを作成
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * CSVを文字列として返す (クリップボードコピー用など)
 */
export function getCSVString(talismansData) {
  return talismansToCSV(talismansData);
}
