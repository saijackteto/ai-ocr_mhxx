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

  it('recognizeCellTexts maps each cell key to its own recognized text', async () => {
    createWorker.mockResolvedValue({ recognize, setParameters, terminate });
    // Each cell carries a distinct marker so the mock can resolve text by
    // identity rather than by call order, which the implementation makes no
    // guarantees about (recognize calls run concurrently via Promise.all).
    const cells = {
      skill1_name: { marker: 'skill1_name' } as unknown as ImageData,
      skill1_point: { marker: 'skill1_point' } as unknown as ImageData,
      skill2_name: { marker: 'skill2_name' } as unknown as ImageData,
      skill2_point: { marker: 'skill2_point' } as unknown as ImageData,
      slots: { marker: 'slots' } as unknown as ImageData,
    };
    const responses: Record<string, string> = {
      skill1_name: '攻撃',
      skill1_point: '+5',
      skill2_name: '達人',
      skill2_point: '+3',
      slots: '○○-',
    };
    recognize.mockImplementation(async (source: { marker: string }) => ({
      data: { text: responses[source.marker] },
    }));

    const { recognizeCellTexts } = await loadOcrProcessor();
    const result = await recognizeCellTexts(cells);

    expect(result).toEqual(responses);
    expect(recognize).toHaveBeenCalledTimes(5);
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
