import { describe, it, expect, vi, afterEach } from 'vitest';
import { runBatchOcr, processTalismanListImage, type BatchItemResult, type BatchPage } from './batchProcessor';
import { LIST_ROW_COUNT } from './imageProcessing';

// The Tesseract.js engine itself is unit-tested in src/utils/ocrProcessor.test.ts.
// Here we mock only that boundary so the rest of the real pipeline (canvas
// preprocessing, list-row segmentation, skill-name correction) runs for real.
vi.mock('./ocrProcessor', () => ({
  recognizeCellTexts: vi.fn().mockResolvedValue({
    skill1_name: '攻撃',
    skill1_point: '+5',
    skill2_name: '',
    skill2_point: '',
    slots: '○○-',
  }),
}));

const skillDictionary = ['攻撃', '防御'];

function makeFile(name: string): File {
  return new File(['fake-image-bytes'], name, { type: 'image/png' });
}

describe('batchProcessor', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('processTalismanListImage runs the full pipeline once per row and returns one result per row', async () => {
    const results = await processTalismanListImage(makeFile('list.png'), skillDictionary);

    expect(results).toHaveLength(LIST_ROW_COUNT);
    expect(results[0]).toEqual({
      skill1: '攻撃',
      value1: 5,
      skill2: null,
      value2: null,
      slots: 2,
    });
  });

  it('runBatchOcr processes every row of a single list screenshot and reports each success', async () => {
    const { recognizeCellTexts } = await import('./ocrProcessor');
    const completed: BatchItemResult[] = [];

    await runBatchOcr([makeFile('list.png')], skillDictionary, (item) => completed.push(item));

    expect(completed).toHaveLength(LIST_ROW_COUNT);
    expect(completed.map((c) => c.rowIndex)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(completed.every((c) => c.fileName === 'list.png' && c.result && !c.error)).toBe(true);
    expect(vi.mocked(recognizeCellTexts)).toHaveBeenCalledTimes(LIST_ROW_COUNT);
  });

  it('runBatchOcr processes multiple list screenshots in sequence', async () => {
    const completed: BatchItemResult[] = [];

    await runBatchOcr([makeFile('page1.png'), makeFile('page2.png')], skillDictionary, (item) =>
      completed.push(item)
    );

    expect(completed).toHaveLength(LIST_ROW_COUNT * 2);
    expect(completed.filter((c) => c.fileName === 'page1.png')).toHaveLength(LIST_ROW_COUNT);
    expect(completed.filter((c) => c.fileName === 'page2.png')).toHaveLength(LIST_ROW_COUNT);
  });

  it('runBatchOcr reports a per-row error and continues processing the remaining rows', async () => {
    const { recognizeCellTexts } = await import('./ocrProcessor');
    vi.mocked(recognizeCellTexts).mockRejectedValueOnce(new Error('worker crashed'));

    const completed: BatchItemResult[] = [];
    await runBatchOcr([makeFile('list.png')], skillDictionary, (item) => completed.push(item));

    expect(completed).toHaveLength(LIST_ROW_COUNT);
    expect(completed[0]).toEqual({ fileName: 'list.png', rowIndex: 0, error: 'worker crashed' });
    expect(completed[1].result).toBeDefined();
    expect(completed[1].error).toBeUndefined();
  });

  it('runBatchOcr notifies onPageLoaded once per successfully-loaded screenshot, with its preview data URL', async () => {
    const pages: BatchPage[] = [];

    await runBatchOcr(
      [makeFile('page1.png'), makeFile('page2.png')],
      skillDictionary,
      () => {},
      (page) => pages.push(page)
    );

    expect(pages).toHaveLength(2);
    expect(pages[0].fileName).toBe('page1.png');
    expect(pages[0].previewUrl).toMatch(/^data:image\/png;base64,/);
    expect(pages[1].fileName).toBe('page2.png');
  });

  it('runBatchOcr does not call onPageLoaded for a screenshot that fails to load', async () => {
    const originalReadAsDataURL = FileReader.prototype.readAsDataURL;
    FileReader.prototype.readAsDataURL = function (this: FileReader) {
      this.onerror?.(new ProgressEvent('error') as ProgressEvent<FileReader>);
    };

    try {
      const pages: BatchPage[] = [];
      await runBatchOcr([makeFile('broken.png')], skillDictionary, () => {}, (page) => pages.push(page));
      expect(pages).toEqual([]);
    } finally {
      FileReader.prototype.readAsDataURL = originalReadAsDataURL;
    }
  });

  it('runBatchOcr reports one error per row when the image itself fails to load, and continues with remaining files', async () => {
    const originalReadAsDataURL = FileReader.prototype.readAsDataURL;
    let callCount = 0;
    FileReader.prototype.readAsDataURL = function (this: FileReader, ...args: Parameters<typeof originalReadAsDataURL>) {
      callCount += 1;
      if (callCount === 1) {
        this.onerror?.(new ProgressEvent('error') as ProgressEvent<FileReader>);
        return;
      }
      originalReadAsDataURL.apply(this, args);
    };

    try {
      const completed: BatchItemResult[] = [];
      await runBatchOcr([makeFile('broken.png'), makeFile('ok.png')], skillDictionary, (item) =>
        completed.push(item)
      );

      const brokenItems = completed.filter((c) => c.fileName === 'broken.png');
      expect(brokenItems).toHaveLength(LIST_ROW_COUNT);
      expect(brokenItems.every((c) => c.error === 'ファイル読み込みエラー')).toBe(true);

      const okItems = completed.filter((c) => c.fileName === 'ok.png');
      expect(okItems).toHaveLength(LIST_ROW_COUNT);
      expect(okItems.every((c) => c.result && !c.error)).toBe(true);
    } finally {
      FileReader.prototype.readAsDataURL = originalReadAsDataURL;
    }
  });
});
