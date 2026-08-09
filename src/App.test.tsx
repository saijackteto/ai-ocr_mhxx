import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

// The Tesseract.js engine itself is unit-tested in src/utils/ocrProcessor.test.ts.
// Here we mock only that boundary so the rest of the real pipeline (canvas
// preprocessing, segmentation, skill-name correction, reducer, UI) runs for real.
vi.mock('./utils/ocrProcessor', () => ({
  recognizeCellTexts: vi.fn().mockResolvedValue({
    skill1_name: '攻撃',
    skill1_point: '+5',
    skill2_name: '',
    skill2_point: '',
    slots: '○○-',
  }),
}));

describe('App end-to-end pipeline', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('walks upload -> preprocess -> segment -> OCR -> review -> add to list', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Step 1: upload
    const file = new File(['fake-image-bytes'], 'talisman.png', { type: 'image/png' });
    await user.upload(screen.getByLabelText('護石画像を選択'), file);

    // Step 2: preprocess
    const preprocessButton = await screen.findByText('前処理を実行 (Grayscale / Contrast)');
    await user.click(preprocessButton);

    // Step 3: segment
    const segmentButton = await screen.findByText('セル分割を実行 (ROI Crop)');
    await user.click(segmentButton);

    // Step 4: run (mocked) OCR
    const ocrButton = await screen.findByText('OCR解析を実行');
    await user.click(ocrButton);

    // Step 5: review the parsed result
    expect(await screen.findByText('解析結果を確認')).toBeInTheDocument();
    expect(screen.getByLabelText('スキル1')).toHaveValue('攻撃');
    expect(screen.getByLabelText('値1')).toHaveValue(5);
    expect(screen.getByLabelText('スロット')).toHaveValue(2);

    // Add to the running list
    await user.click(screen.getByText('リストに追加'));

    // Back at step 1, with the talisman now in the results table
    expect(await screen.findByText('📸 護石画像をアップロード')).toBeInTheDocument();
    expect(screen.getByText('登録済み: 1個')).toBeInTheDocument();
    const rows = screen.getAllByRole('row');
    expect(within(rows[1]).getByText('攻撃')).toBeInTheDocument();
    expect(within(rows[1]).getByText('5')).toBeInTheDocument();
  });

  it('surfaces an OCR failure without losing pipeline state', async () => {
    const { recognizeCellTexts } = await import('./utils/ocrProcessor');
    vi.mocked(recognizeCellTexts).mockRejectedValueOnce(new Error('OCR処理に失敗しました: worker crashed'));

    const user = userEvent.setup();
    render(<App />);

    const file = new File(['fake-image-bytes'], 'talisman.png', { type: 'image/png' });
    await user.upload(screen.getByLabelText('護石画像を選択'), file);
    await user.click(await screen.findByText('前処理を実行 (Grayscale / Contrast)'));
    await user.click(await screen.findByText('セル分割を実行 (ROI Crop)'));
    await user.click(await screen.findByText('OCR解析を実行'));

    expect(await screen.findByRole('alert')).toHaveTextContent('worker crashed');
    // Still on step 4, cell previews remain visible for a retry
    expect(screen.getByText('OCR解析を実行')).toBeInTheDocument();
  });
});
