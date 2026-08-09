import { describe, it, expect } from 'vitest';
import {
  toHalfWidthDigits,
  correctSkillName,
  parsePointValue,
  parseSlotCount,
  parseTalismanFromCellTexts,
} from './textParser';
import type { CellTexts } from '../types';

const dictionary = ['攻撃', '防御', '達人', '痛撃'];

describe('toHalfWidthDigits', () => {
  it('converts full-width digits to half-width', () => {
    expect(toHalfWidthDigits('５')).toBe('5');
  });

  it('does not touch the full-width plus sign (handled separately by parsePointValue)', () => {
    expect(toHalfWidthDigits('＋５')).toBe('＋5');
  });

  it('leaves non-digit characters untouched', () => {
    expect(toHalfWidthDigits('攻撃５個')).toBe('攻撃5個');
  });

  it('leaves already half-width digits unchanged', () => {
    expect(toHalfWidthDigits('123')).toBe('123');
  });
});

describe('correctSkillName', () => {
  it('returns null for empty/whitespace input', () => {
    expect(correctSkillName('', dictionary)).toBeNull();
    expect(correctSkillName('   ', dictionary)).toBeNull();
  });

  it('strips internal whitespace introduced by OCR before matching', () => {
    expect(correctSkillName('攻 撃', dictionary)).toBe('攻撃');
  });

  it('corrects an OCR misread within the edit-distance threshold', () => {
    expect(correctSkillName('攻墼', dictionary)).toBe('攻撃');
  });

  it('falls back to the cleaned raw text when nothing matches the dictionary', () => {
    expect(correctSkillName('謎のスキル名', dictionary)).toBe('謎のスキル名');
  });
});

describe('parsePointValue', () => {
  it('parses a plain integer', () => {
    expect(parsePointValue('5')).toBe(5);
  });

  it('parses a value with a leading plus sign', () => {
    expect(parsePointValue('+5')).toBe(5);
  });

  it('parses full-width digits and plus sign', () => {
    expect(parsePointValue('＋５')).toBe(5);
  });

  it('parses negative values', () => {
    expect(parsePointValue('-3')).toBe(-3);
  });

  it('returns null when no digits are present', () => {
    expect(parsePointValue('')).toBeNull();
    expect(parsePointValue('abc')).toBeNull();
  });
});

describe('parseSlotCount', () => {
  it('counts circle-symbol slots', () => {
    expect(parseSlotCount('○○○')).toBe(3);
    expect(parseSlotCount('○○-')).toBe(2);
    expect(parseSlotCount('○--')).toBe(1);
  });

  it('treats a dash-only string as zero slots', () => {
    expect(parseSlotCount('---')).toBe(0);
  });

  it('caps symbol runs at 3', () => {
    expect(parseSlotCount('○○○○○')).toBe(3);
  });

  it('falls back to a literal digit when no symbols are present', () => {
    expect(parseSlotCount('2')).toBe(2);
  });

  it('returns 0 for empty input', () => {
    expect(parseSlotCount('')).toBe(0);
  });
});

describe('parseTalismanFromCellTexts', () => {
  it('assembles a full talisman from clean per-cell OCR text', () => {
    const cells: CellTexts = {
      skill1_name: '攻撃',
      skill1_point: '+5',
      skill2_name: '達人',
      skill2_point: '+3',
      slots: '○○-',
    };

    expect(parseTalismanFromCellTexts(cells, dictionary)).toEqual({
      skill1: '攻撃',
      value1: 5,
      skill2: '達人',
      value2: 3,
      slots: 2,
    });
  });

  it('leaves value null when the matching skill name cell is empty', () => {
    const cells: CellTexts = {
      skill1_name: '攻撃',
      skill1_point: '+5',
      skill2_name: '',
      skill2_point: '+3',
      slots: '---',
    };

    const result = parseTalismanFromCellTexts(cells, dictionary);
    expect(result.skill2).toBeNull();
    expect(result.value2).toBeNull();
    expect(result.slots).toBe(0);
  });

  it('corrects noisy OCR skill names via the dictionary', () => {
    const cells: CellTexts = {
      skill1_name: '攻 墼', // noisy OCR for 攻撃
      skill1_point: '５',
      skill2_name: '',
      skill2_point: '',
      slots: '○-- ',
    };

    const result = parseTalismanFromCellTexts(cells, dictionary);
    expect(result.skill1).toBe('攻撃');
    expect(result.value1).toBe(5);
    expect(result.slots).toBe(1);
  });
});
