import { describe, it, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StoreProvider, useStore } from '../store/StoreContext';
import { ImageUploader } from './ImageUploader';

function StepProbe() {
  const { state } = useStore();
  return <div data-testid="step-probe">{state.step}</div>;
}

function renderUploader() {
  return render(
    <StoreProvider>
      <ImageUploader />
      <StepProbe />
    </StoreProvider>
  );
}

describe('ImageUploader', () => {
  it('renders the drop zone', () => {
    renderUploader();
    expect(screen.getByText('📸 護石画像をアップロード')).toBeInTheDocument();
  });

  it('dispatches UPLOAD_IMAGE and advances the pipeline after selecting a file', async () => {
    const user = userEvent.setup();
    renderUploader();

    const file = new File(['fake-image-bytes'], 'talisman.png', { type: 'image/png' });
    const input = screen.getByLabelText('護石画像を選択');

    await user.upload(input, file);

    await waitFor(() => expect(screen.getByTestId('step-probe')).toHaveTextContent('2'));
  });

  it('shows an error message if reading the file fails', async () => {
    const originalReadAsDataURL = FileReader.prototype.readAsDataURL;
    FileReader.prototype.readAsDataURL = function (this: FileReader) {
      this.onerror?.(new ProgressEvent('error') as ProgressEvent<FileReader>);
    };

    try {
      const user = userEvent.setup();
      renderUploader();

      const file = new File(['x'], 'broken.png', { type: 'image/png' });
      const input = screen.getByLabelText('護石画像を選択');
      await user.upload(input, file);

      expect(await screen.findByRole('alert')).toHaveTextContent('ファイル読み込みエラー');
    } finally {
      FileReader.prototype.readAsDataURL = originalReadAsDataURL;
    }
  });
});
