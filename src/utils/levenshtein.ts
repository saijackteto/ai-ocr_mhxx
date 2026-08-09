/**
 * レーベンシュタイン距離を計算する
 * 2つの文字列の最小編集距離を求める
 */
export function levenshteinDistance(str1: string, str2: string): number {
  const len1 = str1.length;
  const len2 = str2.length;
  const matrix: number[][] = Array(len2 + 1)
    .fill(null)
    .map(() => Array(len1 + 1).fill(0));

  for (let i = 0; i <= len1; i++) matrix[0][i] = i;
  for (let j = 0; j <= len2; j++) matrix[j][0] = j;

  for (let j = 1; j <= len2; j++) {
    for (let i = 1; i <= len1; i++) {
      const cost = str1[i - 1] === str2[j - 1] ? 0 : 1;
      matrix[j][i] = Math.min(
        matrix[j][i - 1] + 1,
        matrix[j - 1][i] + 1,
        matrix[j - 1][i - 1] + cost
      );
    }
  }

  return matrix[len2][len1];
}

/**
 * 辞書内で最も近いスキル名を見つける (閾値内に候補がなければ null)
 */
export function findClosestSkill(ocrText: string, skillDictionary: string[], threshold = 2): string | null {
  const normalizedOcr = ocrText.trim();
  if (!normalizedOcr) return null;

  let closest: string | null = null;
  let minDistance = Infinity;

  for (const skill of skillDictionary) {
    const distance = levenshteinDistance(normalizedOcr, skill);
    if (distance < minDistance && distance <= threshold) {
      minDistance = distance;
      closest = skill;
    }
  }

  return closest;
}
