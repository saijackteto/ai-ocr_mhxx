import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { LIST_ROW_COUNT } from './utils/imageProcessing';

// The Tesseract.js engine itself is unit-tested in src/utils/ocrProcessor.test.ts.
// Here we mock only that boundary so the rest of the real pipeline (canvas
// preprocessing, list-row segmentation, skill-name correction, reducer, UI) runs for real.
vi.mock('./utils/ocrProcessor', () => ({
  recognizeCellTexts: vi.fn().mockResolvedValue({
    skill1_name: '攻撃',
    skill1_point: '+5',
    skill2_name: '',
    skill2_point: '',
    slots: '○○-',
  }),
}));

function makeFile(name: string): File {
  return new File(['fake-image-bytes'], name, { type: 'image/png' });
}

describe('App', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders the batch OCR uploader as the sole entry point', () => {
    render(<App />);
    expect(screen.getByText('🗂️ 護石一覧画面を一括OCR')).toBeInTheDocument();
    expect(screen.getByText('登録済み: 0個')).toBeInTheDocument();
  });

  it('walks upload -> batch OCR -> results table for a single list screenshot', async () => {
    const user = userEvent.setup();
    render(<App />);

    const input = screen.getByLabelText('護石一覧画像を一括選択');
    await user.upload(input, makeFile('list.png'));

    // A single uploaded page is auto-focused, so the table is filtered to (and shows) that page's rows.
    await waitFor(() =>
      expect(screen.getByText(`このページ: ${LIST_ROW_COUNT}件 / 全体: ${LIST_ROW_COUNT}個`)).toBeInTheDocument()
    );

    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(LIST_ROW_COUNT + 1); // +1 header row
  });

  it('surfaces a per-row OCR failure without losing the rest of the batch', async () => {
    const { recognizeCellTexts } = await import('./utils/ocrProcessor');
    vi.mocked(recognizeCellTexts).mockRejectedValueOnce(new Error('worker crashed'));

    const user = userEvent.setup();
    render(<App />);

    const input = screen.getByLabelText('護石一覧画像を一括選択');
    await user.upload(input, makeFile('list.png'));

    await waitFor(() =>
      expect(
        screen.getByText(`このページ: ${LIST_ROW_COUNT - 1}件 / 全体: ${LIST_ROW_COUNT - 1}個`)
      ).toBeInTheDocument()
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('worker crashed');
  });
});
