import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StoreProvider, useStore } from '../store/StoreContext';
import { BatchImageUploader } from './BatchImageUploader';
import { LIST_ROW_COUNT } from '../utils/imageProcessing';

// The Tesseract.js engine itself is unit-tested in src/utils/ocrProcessor.test.ts.
// Here we mock only that boundary so the rest of the real pipeline runs for real.
vi.mock('../utils/ocrProcessor', () => ({
  recognizeCellTexts: vi.fn().mockResolvedValue({
    skill1_name: '攻撃',
    skill1_point: '+5',
    skill2_name: '',
    skill2_point: '',
    slots: '○○-',
  }),
}));

function TalismanCountProbe() {
  const { state } = useStore();
  return <div data-testid="talisman-count">{state.talismans.length}</div>;
}

function renderBatchUploader() {
  return render(
    <StoreProvider>
      <BatchImageUploader />
      <TalismanCountProbe />
    </StoreProvider>
  );
}

function makeFile(name: string): File {
  return new File(['fake-image-bytes'], name, { type: 'image/png' });
}

describe('BatchImageUploader', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders the batch drop zone', () => {
    renderBatchUploader();
    expect(screen.getByText('🗂️ 護石一覧画面を一括OCR')).toBeInTheDocument();
  });

  it('processes every row of a single list screenshot and adds all of them to the talisman list', async () => {
    const user = userEvent.setup();
    renderBatchUploader();

    const input = screen.getByLabelText('護石一覧画像を一括選択');
    await user.upload(input, makeFile('list.png'));

    await waitFor(() => expect(screen.getByTestId('talisman-count')).toHaveTextContent(String(LIST_ROW_COUNT)));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('processes multiple list screenshots and adds every row from every screenshot', async () => {
    const user = userEvent.setup();
    renderBatchUploader();

    const files = [makeFile('page1.png'), makeFile('page2.png')];
    const input = screen.getByLabelText('護石一覧画像を一括選択');

    await user.upload(input, files);

    await waitFor(() =>
      expect(screen.getByTestId('talisman-count')).toHaveTextContent(String(LIST_ROW_COUNT * 2))
    );
  });

  it('reports a per-row error without stopping the rest of the batch', async () => {
    const { recognizeCellTexts } = await import('../utils/ocrProcessor');
    vi.mocked(recognizeCellTexts).mockRejectedValueOnce(new Error('worker crashed'));

    const user = userEvent.setup();
    renderBatchUploader();

    const input = screen.getByLabelText('護石一覧画像を一括選択');
    await user.upload(input, makeFile('list.png'));

    await waitFor(() =>
      expect(screen.getByTestId('talisman-count')).toHaveTextContent(String(LIST_ROW_COUNT - 1))
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('list.png (1件目): worker crashed');
  });
});
