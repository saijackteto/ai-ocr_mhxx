import type { TalismanData } from '../types';

/**
 * CSV生成モジュール
 * 護石データからCSV形式のテキストを生成する
 */

/**
 * CSV フィールドをエスケープする
 * コンマ、引用符、改行を含む場合は引用符で囲む
 */
function escapeCsvField(field: string | number | null): string {
  const fieldStr = String(field ?? '');
  if (fieldStr.includes(',') || fieldStr.includes('"') || fieldStr.includes('\n')) {
    return `"${fieldStr.replace(/"/g, '""')}"`;
  }
  return fieldStr;
}

/**
 * 単一の護石データをCSV行に変換する
 * フォーマット: (空欄),スロット数,スキル名1,スキルポイント1,スキル名2,スキルポイント2
 */
export function talismanToCSVRow(talisman: TalismanData): string {
  return [
    '',
    talisman.slots ?? 0,
    talisman.skill1 ?? '',
    talisman.value1 ?? '',
    talisman.skill2 ?? '',
    talisman.value2 ?? '',
  ]
    .map(escapeCsvField)
    .join(',');
}

/**
 * 複数の護石データをCSVに変換する (ヘッダー行なし)
 */
export function talismansToCSV(talismans: TalismanData[]): string {
  return talismans.map(talismanToCSVRow).join('\n');
}

/**
 * CSVを文字列として取得する (クリップボードコピー用など)
 */
export function getCSVString(talismans: TalismanData[]): string {
  return talismansToCSV(talismans);
}

/**
 * CSVを生成してダウンロードする
 */
export function downloadCSV(talismans: TalismanData[], filename = 'talisman_list.csv'): void {
  const csvContent = talismansToCSV(talismans);

  // BOM を付加 (Excel で正しく日本語表示)
  const bom = new Uint8Array([0xef, 0xbb, 0xbf]);
  const blob = new Blob([bom, csvContent], { type: 'text/csv;charset=utf-8;' });

  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
