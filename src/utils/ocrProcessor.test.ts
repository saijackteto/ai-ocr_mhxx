import { describe, it, expect, vi, afterEach } from 'vitest';

const recognize = vi.fn();
const setParameters = vi.fn();
const terminate = vi.fn();
const createWorker = vi.fn();

vi.mock('tesseract.js', () => ({
  createWorker: (...args: unknown[]) => createWorker(...args),
}));

async function loadOcrProcessor() {
  vi.resetModules();
  return import('./ocrProcessor');
}

describe('ocrProcessor', () => {
  afterEach(async () => {
    vi.clearAllMocks();
    createWorker.mockResolvedValue({ recognize, setParameters, terminate });
    recognize.mockResolvedValue({ data: { text: '' } });
  });

  it('initializes the worker with the Japanese language and OEM 3', async () => {
    createWorker.mockResolvedValue({ recognize, setParameters, terminate });
    const { initializeOCRWorker } = await loadOcrProcessor();

    await initializeOCRWorker();

    expect(createWorker).toHaveBeenCalledWith('jpn', 3, expect.objectContaining({ logger: expect.any(Function) }));
    expect(setParameters).toHaveBeenCalledWith(expect.objectContaining({ tessedit_pageseg_mode: '7' }));
  });

  it('reuses the same worker across multiple calls instead of recreating it', async () => {
    createWorker.mockResolvedValue({ recognize, setParameters, terminate });
    const { initializeOCRWorker } = await loadOcrProcessor();

    await initializeOCRWorker();
    await initializeOCRWorker();
    await initializeOCRWorker();

    expect(createWorker).toHaveBeenCalledTimes(1);
  });

  it('deduplicates concurrent initialization requests', async () => {
    createWorker.mockResolvedValue({ recognize, setParameters, terminate });
    const { initializeOCRWorker } = await loadOcrProcessor();

    await Promise.all([initializeOCRWorker(), initializeOCRWorker(), initializeOCRWorker()]);

    expect(createWorker).toHaveBeenCalledTimes(1);
  });

  it('recognizeText returns the trimmed recognized text', async () => {
    createWorker.mockResolvedValue({ recognize, setParameters, terminate });
    recognize.mockResolvedValue({ data: { text: '  攻撃+5  \n' } });
    const { recognizeText } = await loadOcrProcessor();

    const text = await recognizeText({} as never);
    expect(text).toBe('攻撃+5');
  });

  it('recognizeText wraps engine errors in a Japanese-language error', async () => {
    createWorker.mockResolvedValue({ recognize, setParameters, terminate });
    recognize.mockRejectedValue(new Error('engine exploded'));
    const { recognizeText } = await loadOcrProcessor();

    await expect(recognizeText({} as never)).rejects.toThrow('OCR処理に失敗しました');
  });

  // slots is deliberately excluded from OCR (see countFilledSlots in
  // imageProcessing.ts): an all-dark synthetic cell reads as 3 filled slots.
  const slotsCellAllFilled = (): ImageData =>
    ({ data: new Uint8ClampedArray(72 * 24 * 4), width: 72, height: 24, colorSpace: 'srgb' }) as ImageData;

  // Name cells are also pre-filtered (see hasVisibleSkillName): an all-dark
  // cell reads as "no glyph" and skips OCR, so tests that want the OCR path
  // exercised must give name cells lit ("has ink") pixel data.
  const cellOf = (width: number): ImageData =>
    ({ data: new Uint8ClampedArray(width * 4).fill(255), width, height: 1, colorSpace: 'srgb' }) as ImageData;

  it('recognizeCellTexts maps each cell key to its own recognized text', async () => {
    createWorker.mockResolvedValue({ recognize, setParameters, terminate });
    const { recognizeCellTexts, OCR_UPSCALE_FACTOR } = await loadOcrProcessor();

    // Each OCR'd cell is given a distinct width so the (jsdom-mocked) upscaled
    // dataURL each one converts to is distinguishable, letting the mock
    // resolve text by identity rather than by call order.
    const cells = {
      skill1_name: cellOf(1),
      skill1_point: cellOf(2),
      skill2_name: cellOf(3),
      skill2_point: cellOf(4),
      slots: slotsCellAllFilled(),
    };
    const scaledDataUrl = (width: number) =>
      `data:image/png;base64,MOCK_${width * OCR_UPSCALE_FACTOR}x${1 * OCR_UPSCALE_FACTOR}`;
    const responsesByDataUrl: Record<string, string> = {
      [scaledDataUrl(1)]: '攻撃',
      [scaledDataUrl(2)]: '+5',
      [scaledDataUrl(3)]: '達人',
      [scaledDataUrl(4)]: '+3',
    };
    recognize.mockImplementation(async (source: string) => ({
      data: { text: responsesByDataUrl[source] },
    }));

    const result = await recognizeCellTexts(cells);

    expect(result).toEqual({
      skill1_name: '攻撃',
      skill1_point: '+5',
      skill2_name: '達人',
      skill2_point: '+3',
      slots: '○○○',
    });
    // slots is resolved via pixel analysis, not the OCR engine.
    expect(recognize).toHaveBeenCalledTimes(4);
  });

  it('recognizeCellTexts restricts point cells to a digit/sign whitelist, clears it for name cells, and skips OCR for slots', async () => {
    createWorker.mockResolvedValue({ recognize, setParameters, terminate });
    const { recognizeCellTexts } = await loadOcrProcessor();

    const cells = {
      skill1_name: cellOf(1),
      skill1_point: cellOf(2),
      skill2_name: cellOf(3),
      skill2_point: cellOf(4),
      slots: slotsCellAllFilled(),
    };

    await recognizeCellTexts(cells);

    // setParameters is called once at worker init (PSM) plus once per OCR'd cell (whitelist).
    const whitelistCalls = setParameters.mock.calls
      .map(([params]) => params as { tessedit_char_whitelist?: string })
      .filter((params) => 'tessedit_char_whitelist' in params);

    expect(whitelistCalls).toEqual([
      { tessedit_char_whitelist: '' }, // skill1_name
      { tessedit_char_whitelist: '+-0123456789' }, // skill1_point
      { tessedit_char_whitelist: '' }, // skill2_name
      { tessedit_char_whitelist: '+-0123456789' }, // skill2_point
      // slots never goes through setParameters/recognize at all.
    ]);
  });

  it('recognizeCellTexts skips OCR for a skill2_name cell that is only the "no second skill" placeholder', async () => {
    createWorker.mockResolvedValue({ recognize, setParameters, terminate });
    const { recognizeCellTexts } = await loadOcrProcessor();

    // An all-dark cell has no glyph ink at all, so hasVisibleSkillName treats
    // it the same as the thin "－－－－－" placeholder rendered when a talisman
    // only has one skill.
    const blankNameCell = (): ImageData =>
      ({ data: new Uint8ClampedArray(175 * 30 * 4), width: 175, height: 30, colorSpace: 'srgb' }) as ImageData;

    const cells = {
      skill1_name: cellOf(1),
      skill1_point: cellOf(2),
      skill2_name: blankNameCell(),
      skill2_point: cellOf(4),
      slots: slotsCellAllFilled(),
    };
    recognize.mockResolvedValue({ data: { text: 'garbage' } });

    const result = await recognizeCellTexts(cells);

    expect(result.skill2_name).toBe('');
    // Only skill1_name, skill1_point, and skill2_point reach the OCR engine.
    expect(recognize).toHaveBeenCalledTimes(3);
  });

  it('terminateOCRWorker terminates and allows re-initialization', async () => {
    createWorker.mockResolvedValue({ recognize, setParameters, terminate });
    const { initializeOCRWorker, terminateOCRWorker } = await loadOcrProcessor();

    await initializeOCRWorker();
    await terminateOCRWorker();
    expect(terminate).toHaveBeenCalledOnce();

    await initializeOCRWorker();
    expect(createWorker).toHaveBeenCalledTimes(2);
  });
});
