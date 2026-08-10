import { describe, it, expect } from 'vitest';
import {
  makeImageData,
  resizeImageData,
  applyGrayscaleContrast,
  cropImageData,
  preprocessImage,
  segmentTalismanListImage,
  countFilledSlots,
  hasVisibleSkillName,
  TARGET_WIDTH,
  TARGET_HEIGHT,
  LIST_ROW_TOP,
  LIST_ROW_HEIGHT,
  LIST_ROW_COUNT,
  LIST_COLUMNS,
} from './imageProcessing';
import type { CellTexts } from '../types';

/** Builds a Uint8ClampedArray from an array of [r,g,b,a] pixel tuples. */
function pixels(...rgba: [number, number, number, number][]) {
  return new Uint8ClampedArray(rgba.flat());
}

describe('resizeImageData', () => {
  it('nearest-neighbor upsamples, duplicating source pixels', () => {
    // 2x1 source: [red, blue] -> 4x1 target should read [red, red, blue, blue]
    const src = makeImageData(pixels([255, 0, 0, 255], [0, 0, 255, 255]), 2, 1);
    const result = resizeImageData(src, 4, 1);

    expect(result.width).toBe(4);
    expect(result.height).toBe(1);
    const pixelAt = (x: number) => Array.from(result.data.subarray(x * 4, x * 4 + 4));
    expect(pixelAt(0)).toEqual([255, 0, 0, 255]);
    expect(pixelAt(1)).toEqual([255, 0, 0, 255]);
    expect(pixelAt(2)).toEqual([0, 0, 255, 255]);
    expect(pixelAt(3)).toEqual([0, 0, 255, 255]);
  });

  it('nearest-neighbor downsamples by sampling, not averaging', () => {
    // 4x1 source -> 2x1 target: ratio 2, samples x=0 and x=2
    const src = makeImageData(
      pixels([10, 0, 0, 255], [20, 0, 0, 255], [30, 0, 0, 255], [40, 0, 0, 255]),
      4,
      1
    );
    const result = resizeImageData(src, 2, 1);
    expect(result.data[0]).toBe(10);
    expect(result.data[4]).toBe(30);
  });

  it('throws for non-positive target dimensions', () => {
    const src = makeImageData(pixels([0, 0, 0, 255]), 1, 1);
    expect(() => resizeImageData(src, 0, 1)).toThrow();
    expect(() => resizeImageData(src, 1, -1)).toThrow();
  });
});

describe('applyGrayscaleContrast', () => {
  it('produces R=G=B (grayscale) for every pixel', () => {
    const src = makeImageData(pixels([255, 0, 0, 255], [10, 200, 50, 255]), 2, 1);
    const result = applyGrayscaleContrast(src);

    for (let i = 0; i < result.data.length; i += 4) {
      expect(result.data[i]).toBe(result.data[i + 1]);
      expect(result.data[i + 1]).toBe(result.data[i + 2]);
    }
  });

  it('matches the documented luminance + linear contrast formula', () => {
    const src = makeImageData(pixels([255, 0, 0, 255]), 1, 1);
    const contrast = 1.3;
    const result = applyGrayscaleContrast(src, contrast);

    const gray = 0.299 * 255;
    const expected = Math.round(Math.min(255, Math.max(0, (gray - 128) * contrast + 128)));
    expect(result.data[0]).toBe(expected);
  });

  it('preserves alpha and does not mutate the input', () => {
    const src = makeImageData(pixels([100, 150, 200, 128]), 1, 1);
    const original = Array.from(src.data);
    const result = applyGrayscaleContrast(src);

    expect(result.data[3]).toBe(128);
    expect(Array.from(src.data)).toEqual(original);
  });

  it('clamps extreme contrast to the 0-255 range', () => {
    const src = makeImageData(pixels([255, 255, 255, 255], [0, 0, 0, 255]), 2, 1);
    const result = applyGrayscaleContrast(src, 100);

    expect(result.data[0]).toBe(255);
    expect(result.data[4]).toBe(0);
  });
});

describe('cropImageData', () => {
  it('extracts the exact sub-rectangle requested', () => {
    // 3x3 image, pixel R channel = row*3+col for identification
    const data = new Uint8ClampedArray(3 * 3 * 4);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const idx = (row * 3 + col) * 4;
        data[idx] = row * 3 + col;
        data[idx + 3] = 255;
      }
    }
    const src = makeImageData(data, 3, 3);

    // crop the bottom-right 2x2 block (cols 1-2, rows 1-2) -> expected R values [4,5,7,8]
    const result = cropImageData(src, 1, 1, 2, 2);
    expect(result.width).toBe(2);
    expect(result.height).toBe(2);
    expect([result.data[0], result.data[4], result.data[8], result.data[12]]).toEqual([4, 5, 7, 8]);
  });

  it('throws when the crop region is out of bounds', () => {
    const src = makeImageData(new Uint8ClampedArray(4 * 4 * 4), 2, 2);
    expect(() => cropImageData(src, 1, 1, 5, 5)).toThrow();
    expect(() => cropImageData(src, -1, 0, 1, 1)).toThrow();
  });
});

describe('preprocessImage', () => {
  it('resizes to the target dimensions and grayscales the result', () => {
    const src = makeImageData(pixels([200, 50, 10, 255], [10, 200, 50, 255]), 2, 1);
    const result = preprocessImage(src);

    expect(result.width).toBe(TARGET_WIDTH);
    expect(result.height).toBe(TARGET_HEIGHT);
    for (let i = 0; i < result.data.length; i += 4) {
      expect(result.data[i]).toBe(result.data[i + 1]);
      expect(result.data[i + 1]).toBe(result.data[i + 2]);
    }
  });
});

describe('segmentTalismanListImage', () => {
  it('crops each row into the declared column cells at their declared coordinates', () => {
    const data = new Uint8ClampedArray(TARGET_WIDTH * TARGET_HEIGHT * 4);
    // Place a distinct marker at the top-left pixel of every (row, column) cell.
    for (let row = 0; row < LIST_ROW_COUNT; row++) {
      const y = LIST_ROW_TOP + row * LIST_ROW_HEIGHT;
      for (const column of LIST_COLUMNS) {
        const idx = (y * TARGET_WIDTH + column.x) * 4;
        data[idx] = row + 1;
      }
    }
    const src = makeImageData(data, TARGET_WIDTH, TARGET_HEIGHT);

    const rows = segmentTalismanListImage(src);

    expect(rows).toHaveLength(LIST_ROW_COUNT);
    rows.forEach((cells, row) => {
      for (const column of LIST_COLUMNS) {
        const cell = cells[column.name];
        expect(cell.width).toBe(column.w);
        expect(cell.height).toBe(LIST_ROW_HEIGHT);
        expect(cell.data[0]).toBe(row + 1);
      }
    });
  });

  it('produces one cell per CellTexts field for every row', () => {
    const src = makeImageData(new Uint8ClampedArray(TARGET_WIDTH * TARGET_HEIGHT * 4), TARGET_WIDTH, TARGET_HEIGHT);
    const rows = segmentTalismanListImage(src);
    const expectedKeys: (keyof CellTexts)[] = ['skill1_name', 'skill1_point', 'skill2_name', 'skill2_point', 'slots'];
    rows.forEach((cells) => {
      expect(Object.keys(cells).sort()).toEqual([...expectedKeys].sort());
    });
  });
});

describe('countFilledSlots', () => {
  const CELL_WIDTH = 64;
  const CELL_HEIGHT = 32;
  const SAMPLE_Y = 15;
  const ICON_RANGES: [number, number][] = [
    [3, 18],
    [21, 36],
    [39, 54],
  ];

  /**
   * Builds a synthetic slots cell. `iconIsDash` controls, per icon left-to-right,
   * whether its sample row is fully lit (a "－" dash = no slot) or left dark
   * (a "○" ring's hollow center = a filled slot), mirroring the real icon artwork.
   */
  function slotsCellOf(iconIsDash: [boolean, boolean, boolean]): ImageData {
    const data = new Uint8ClampedArray(CELL_WIDTH * CELL_HEIGHT * 4);
    ICON_RANGES.forEach(([left, right], i) => {
      if (!iconIsDash[i]) return;
      for (let x = left; x <= right; x++) {
        const idx = (SAMPLE_Y * CELL_WIDTH + x) * 4;
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
        data[idx + 3] = 255;
      }
    });
    return makeImageData(data, CELL_WIDTH, CELL_HEIGHT);
  }

  it('counts all three as filled when every icon is a hollow ring', () => {
    expect(countFilledSlots(slotsCellOf([false, false, false]))).toBe(3);
  });

  it('counts zero when every icon is a solid dash', () => {
    expect(countFilledSlots(slotsCellOf([true, true, true]))).toBe(0);
  });

  it('stops at the first dash since slots are always filled left-to-right', () => {
    expect(countFilledSlots(slotsCellOf([false, true, false]))).toBe(1);
  });

  it('counts two filled slots followed by one empty', () => {
    expect(countFilledSlots(slotsCellOf([false, false, true]))).toBe(2);
  });

  it('returns 0 for a cell too small to contain any icon', () => {
    const tiny = makeImageData(new Uint8ClampedArray(10 * 24 * 4), 10, 24);
    expect(countFilledSlots(tiny)).toBe(0);
  });
});

describe('hasVisibleSkillName', () => {
  const CELL_WIDTH = 175;
  const CELL_HEIGHT = 30;

  /** Lights up every pixel in rows [fromRow, toRow) to simulate ink of a given vertical span. */
  function cellWithInkRows(fromRow: number, toRow: number): ImageData {
    const data = new Uint8ClampedArray(CELL_WIDTH * CELL_HEIGHT * 4);
    for (let y = fromRow; y < toRow; y++) {
      for (let x = 0; x < CELL_WIDTH; x++) {
        const idx = (y * CELL_WIDTH + x) * 4;
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
        data[idx + 3] = 255;
      }
    }
    return makeImageData(data, CELL_WIDTH, CELL_HEIGHT);
  }

  it('returns true when ink spans most of the cell height (a real kanji glyph)', () => {
    // Real skill name glyphs measured ~70% of the cell height in practice.
    expect(hasVisibleSkillName(cellWithInkRows(4, 26))).toBe(true);
  });

  it('returns false when ink is confined to a thin band (the "－－－－－" placeholder)', () => {
    // The "no second skill" placeholder measured ~13% of the cell height in practice.
    expect(hasVisibleSkillName(cellWithInkRows(13, 17))).toBe(false);
  });

  it('returns false for a completely blank cell', () => {
    const blank = makeImageData(new Uint8ClampedArray(CELL_WIDTH * CELL_HEIGHT * 4), CELL_WIDTH, CELL_HEIGHT);
    expect(hasVisibleSkillName(blank)).toBe(false);
  });
});
