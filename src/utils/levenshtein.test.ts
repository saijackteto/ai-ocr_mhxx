import { describe, it, expect } from 'vitest';
import { levenshteinDistance, findClosestSkill } from './levenshtein';

describe('levenshteinDistance', () => {
  it('returns 0 for identical strings', () => {
    expect(levenshteinDistance('攻撃', '攻撃')).toBe(0);
  });

  it('returns the length of the other string when one is empty', () => {
    expect(levenshteinDistance('', '攻撃')).toBe(2);
    expect(levenshteinDistance('攻撃', '')).toBe(2);
  });

  it('computes the classic kitten/sitting distance', () => {
    expect(levenshteinDistance('kitten', 'sitting')).toBe(3);
  });

  it('counts a single substitution as distance 1', () => {
    expect(levenshteinDistance('攻撃', '攻墼')).toBe(1);
  });

  it('counts a single insertion as distance 1', () => {
    expect(levenshteinDistance('達人', '達人Z')).toBe(1);
  });
});

describe('findClosestSkill', () => {
  const dictionary = ['攻撃', '防御', '体力', '達人', '痛撃'];

  it('returns an exact match', () => {
    expect(findClosestSkill('攻撃', dictionary)).toBe('攻撃');
  });

  it('corrects a single-character OCR misread within the threshold', () => {
    expect(findClosestSkill('攻墼', dictionary, 2)).toBe('攻撃');
  });

  it('returns null when nothing is within the threshold', () => {
    expect(findClosestSkill('全く関係ない文字列', dictionary, 2)).toBeNull();
  });

  it('returns null for empty input', () => {
    expect(findClosestSkill('   ', dictionary, 2)).toBeNull();
  });

  it('prefers the closest candidate when multiple are within threshold', () => {
    // "痛撃" (distance 0 from itself) should win over "攻撃" (distance 2)
    expect(findClosestSkill('痛撃', dictionary, 2)).toBe('痛撃');
  });
});
