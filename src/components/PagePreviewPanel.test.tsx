import { describe, it, expect } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { StoreProvider, useStore } from '../store/StoreContext';
import { PagePreviewPanel } from './PagePreviewPanel';

function Seeder({ pages }: { pages: { fileName: string; previewUrl: string }[] }) {
  const { dispatch } = useStore();
  useEffect(() => {
    pages.forEach((page) => dispatch({ type: 'ADD_BATCH_PAGE', payload: page }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

async function renderPanel(pages: { fileName: string; previewUrl: string }[] = []) {
  let utils!: ReturnType<typeof render>;
  await act(async () => {
    utils = render(
      <StoreProvider>
        <Seeder pages={pages} />
        <PagePreviewPanel />
      </StoreProvider>
    );
  });
  return utils;
}

describe('PagePreviewPanel', () => {
  it('shows an empty-state message when no pages have been uploaded', async () => {
    await renderPanel();
    expect(screen.getByText('まだ画像がアップロードされていません。')).toBeInTheDocument();
  });

  it('shows the most recently added page and its filename', async () => {
    await renderPanel([
      { fileName: 'page1.png', previewUrl: 'data:image/png;base64,AAA' },
      { fileName: 'page2.png', previewUrl: 'data:image/png;base64,BBB' },
    ]);

    expect(screen.getByText('ページ 2 / 2')).toBeInTheDocument();
    expect(screen.getByText('page2.png')).toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAttribute('src', 'data:image/png;base64,BBB');
  });

  it('navigates between pages with the prev/next buttons', async () => {
    const user = userEvent.setup();
    await renderPanel([
      { fileName: 'page1.png', previewUrl: 'data:image/png;base64,AAA' },
      { fileName: 'page2.png', previewUrl: 'data:image/png;base64,BBB' },
    ]);

    // Starts on the newest page (2/2); its "next" button should be disabled.
    expect(screen.getByText('次のページ ▶')).toBeDisabled();

    await user.click(screen.getByText('◀ 前のページ'));

    expect(screen.getByText('ページ 1 / 2')).toBeInTheDocument();
    expect(screen.getByText('page1.png')).toBeInTheDocument();
    expect(screen.getByText('◀ 前のページ')).toBeDisabled();

    await user.click(screen.getByText('次のページ ▶'));

    expect(screen.getByText('ページ 2 / 2')).toBeInTheDocument();
  });
});
