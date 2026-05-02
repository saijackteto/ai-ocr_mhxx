import { findClosestSkill } from './levenshtein';
import skillDictionaryData from './skillDictionary.json';

/**
 * テキスト解析モジュール
 * OCRで認識したテキストから護石情報を抽出
 */

const skillDictionary = skillDictionaryData.skills;

/**
 * スキルと値を抽出
 * 形式: "スキル名 +数値" または "スキル名+数値"
 */
export function extractSkillsAndValues(text) {
  const results = [];
  
  // 複数行に対応
  const lines = text.split('\n').filter(line => line.trim());

  for (const line of lines) {
    // 正規表現でスキル名と値を抽出
    // パターン1: "スキル名 +数値"
    // パターン2: "スキル名+数値"
    // パターン3: "スキル名 +数値 スキル名 +数値" (同じ行に複数)
    
    const skillValuePattern = /([^\d\+\-\s]+(?:[^\d\+\-\s]*[^\d\+\-\s])?)[\s]?\+(\d+)/g;
    let match;

    while ((match = skillValuePattern.exec(line)) !== null) {
      const rawSkillName = match[1].trim();
      const value = parseInt(match[2], 10);

      // スキル名補正
      const correctedSkill = findClosestSkill(rawSkillName, skillDictionary, 2);
      const finalSkill = correctedSkill || rawSkillName;

      results.push({
        rawSkillName,
        skill: finalSkill,
        value,
      });
    }
  }

  return results;
}

/**
 * スロット数を抽出
 * 形式: "○○○", "OOO" (○またはOが3個まで)
 * または "---", "---" (ハイフン)
 */
export function extractSlots(text) {
  // スロット表記パターン: ○○○, OOO, ◎◎◎, ●●● など
  // または ○○- (2スロット), ○-- (1スロット), --- (0スロット)
  
  const slotPatterns = [
    /([○◎●O0]{1,3})([-\-ー〜]*)/g, // Oと0、数字の0の混同を許容
  ];

  let maxSlots = 0;

  for (const pattern of slotPatterns) {
    let match;
    const tempPattern = new RegExp(pattern.source, pattern.flags);

    while ((match = tempPattern.exec(text)) !== null) {
      const slotString = match[1] + match[2];
      const slotCount = (match[1] || '').length; // ○またはOの個数

      if (slotCount > 0 && slotCount <= 3) {
        maxSlots = Math.max(maxSlots, slotCount);
      }
    }
  }

  // ハイフン形式 (---や--- など)
  const dashPattern = /-{3}|−{3}/g;
  if (dashPattern.test(text)) {
    return 0;
  }

  return maxSlots;
}

/**
 * テキスト全体から護石情報を抽出
 */
export function parseTalismanData(ocrText) {
  const skills = extractSkillsAndValues(ocrText);
  const slots = extractSlots(ocrText);

  // 護石データ構造に変換
  const talismanData = {
    skill1: null,
    value1: null,
    skill2: null,
    value2: null,
    slots: slots,
  };

  // スキルを最大2つまで格納
  if (skills.length > 0) {
    talismanData.skill1 = skills[0].skill;
    talismanData.value1 = skills[0].value;
  }

  if (skills.length > 1) {
    talismanData.skill2 = skills[1].skill;
    talismanData.value2 = skills[1].value;
  }

  return talismanData;
}

/**
 * 複数の護石データを抽出 (複数画像対応)
 */
export function parseTalismansFromMultipleTexts(ocrTexts) {
  return ocrTexts.map(text => parseTalismanData(text));
}

/**
 * テキストの検証 (スキルが抽出できたか確認)
 */
export function validateTalismanData(talismanData) {
  const errors = [];

  if (!talismanData.skill1) {
    errors.push('スキル1が見つかりません');
  }

  if (talismanData.skill1 && !talismanData.value1) {
    errors.push('スキル1の値が見つかりません');
  }

  if (talismanData.skill2 && !talismanData.value2) {
    errors.push('スキル2の値が見つかりません');
  }

  return {
    isValid: errors.length === 0,
    errors: errors,
  };
}
