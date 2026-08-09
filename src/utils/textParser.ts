import { findClosestSkill } from './levenshtein';
import type { CellTexts, TalismanData } from '../types';

/**
 * テキスト解析モジュール
 * セル単位でOCR認識したテキストから護石情報を抽出する
 */

const FULL_WIDTH_DIGITS = '０１２３４５６７８９';

/**
 * 全角数字を半角に変換する
 */
export function toHalfWidthDigits(text: string): string {
  return text.replace(/[０-９]/g, (char) => String(FULL_WIDTH_DIGITS.indexOf(char)));
}

/**
 * OCRで読み取ったスキル名を辞書に基づいて補正する
 * 空文字は null、辞書内に近い候補があればそれを、なければ整形済みの生テキストを返す
 */
export function correctSkillName(raw: string, dictionary: string[], threshold = 2): string | null {
  const cleaned = raw.replace(/[ 　]+/g, '').trim();
  if (!cleaned) return null;

  return findClosestSkill(cleaned, dictionary, threshold) ?? cleaned;
}

/**
 * OCRで読み取ったポイント値 ("+5", "５" など) から整数を抽出する
 */
export function parsePointValue(raw: string): number | null {
  const normalized = toHalfWidthDigits(raw)
    .replace(/[＋]/g, '+')
    .replace(/[－ー―]/g, '-');

  const match = normalized.match(/[+-]?\d+/);
  if (!match) return null;

  return parseInt(match[0], 10);
}

/**
 * OCRで読み取ったスロット表記 ("○○○", "OO-", "---", "2" など) からスロット数(0-3)を抽出する
 */
export function parseSlotCount(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;

  // ハイフンのみ = 0スロット
  if (/^[-−ーー〜~]+$/.test(trimmed)) return 0;

  // ○/◎/●/O/0 の記号表記
  const symbolMatch = trimmed.match(/[○◎●Oo0]+/);
  if (symbolMatch) {
    return Math.min(3, symbolMatch[0].length);
  }

  // 数字表記のフォールバック
  const digitMatch = toHalfWidthDigits(trimmed).match(/\d/);
  if (digitMatch) {
    return Math.min(3, Math.max(0, parseInt(digitMatch[0], 10)));
  }

  return 0;
}

/**
 * セルごとのOCRテキストから護石データを組み立てる
 */
export function parseTalismanFromCellTexts(cells: CellTexts, dictionary: string[]): TalismanData {
  const skill1 = correctSkillName(cells.skill1_name, dictionary);
  const skill2 = correctSkillName(cells.skill2_name, dictionary);

  return {
    skill1,
    value1: skill1 ? parsePointValue(cells.skill1_point) : null,
    skill2,
    value2: skill2 ? parsePointValue(cells.skill2_point) : null,
    slots: parseSlotCount(cells.slots),
  };
}
