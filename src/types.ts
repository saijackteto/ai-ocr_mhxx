export interface TalismanData {
  skill1: string | null;
  value1: number | null;
  skill2: string | null;
  value2: number | null;
  slots: number;
}

export interface ScannedTalisman {
  data: TalismanData;
  fileName: string; // 抽出元のOCR画像 (護石一覧画面のスクリーンショット) のファイル名
}

export interface CellTexts {
  skill1_name: string;
  skill1_point: string;
  skill2_name: string;
  skill2_point: string;
  slots: string;
}
