export type Step = 1 | 2 | 3 | 4 | 5;

export interface TalismanData {
  skill1: string | null;
  value1: number | null;
  skill2: string | null;
  value2: number | null;
  slots: number;
}

export interface CellTexts {
  skill1_name: string;
  skill1_point: string;
  skill2_name: string;
  skill2_point: string;
  slots: string;
}

export interface Roi {
  name: keyof CellTexts;
  x: number;
  y: number;
  w: number;
  h: number;
}
