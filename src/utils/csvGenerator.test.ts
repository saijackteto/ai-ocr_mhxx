import { describe, it, expect, vi, afterEach } from 'vitest';
import { talismanToCSVRow, talismansToCSV, getCSVString, downloadCSV } from './csvGenerator';
import type { TalismanData } from '../types';

/** jsdom's Blob does not implement text()/arrayBuffer(), so read via FileReader instead. */
function readBlobAsText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob, 'utf-8');
  });
}

const full: TalismanData = { skill1: '攻撃', value1: 5, skill2: '達人', value2: 3, slots: 2 };
const partial: TalismanData = { skill1: '防御', value1: 4, skill2: null, value2: null, slots: 0 };

describe('talismanToCSVRow', () => {
  it('formats a complete talisman as skill1,value1,skill2,value2,slots', () => {
    expect(talismanToCSVRow(full)).toBe('攻撃,5,達人,3,2');
  });

  it('renders null skill2/value2 as empty fields', () => {
    expect(talismanToCSVRow(partial)).toBe('防御,4,,,0');
  });

  it('quotes fields containing commas or quotes', () => {
    const withComma: TalismanData = { skill1: '攻撃,強化', value1: 1, skill2: null, value2: null, slots: 0 };
    expect(talismanToCSVRow(withComma)).toBe('"攻撃,強化",1,,,0');

    const withQuote: TalismanData = { skill1: '達"人"', value1: 1, skill2: null, value2: null, slots: 0 };
    expect(talismanToCSVRow(withQuote)).toBe('"達""人""",1,,,0');
  });
});

describe('talismansToCSV / getCSVString', () => {
  it('joins the header and every row with newlines', () => {
    const csv = talismansToCSV([full, partial]);
    expect(csv).toBe('スキル1,値1,スキル2,値2,スロット数\n攻撃,5,達人,3,2\n防御,4,,,0');
  });

  it('returns just the header for an empty list', () => {
    expect(talismansToCSV([])).toBe('スキル1,値1,スキル2,値2,スロット数');
  });

  it('getCSVString is equivalent to talismansToCSV', () => {
    expect(getCSVString([full])).toBe(talismansToCSV([full]));
  });
});

describe('downloadCSV', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('creates a download link with a BOM-prefixed CSV blob and clicks it', async () => {
    const createObjectURLSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url');
    const revokeObjectURLSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi.fn();

    const realCreateElement = document.createElement.bind(document);
    const createElementSpy = vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = realCreateElement(tag);
      if (tag === 'a') el.click = clickSpy;
      return el;
    });

    downloadCSV([full], 'my_talismans.csv');

    expect(createElementSpy).toHaveBeenCalledWith('a');
    const blobArg = createObjectURLSpy.mock.calls[0][0] as Blob;
    const text = await readBlobAsText(blobArg);
    expect(text.endsWith('攻撃,5,達人,3,2')).toBe(true);
    expect(clickSpy).toHaveBeenCalledOnce();
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock-url');
  });

  it('defaults the filename to talisman_list.csv', () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    let downloadedName = '';
    const realCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = realCreateElement(tag);
      if (tag === 'a') {
        el.click = vi.fn();
        Object.defineProperty(el, 'download', {
          set: (value: string) => {
            downloadedName = value;
          },
          get: () => downloadedName,
        });
      }
      return el;
    });

    downloadCSV([full]);
    expect(downloadedName).toBe('talisman_list.csv');
  });
});
