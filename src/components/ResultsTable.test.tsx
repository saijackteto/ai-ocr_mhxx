import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { StoreProvider, useStore } from '../store/StoreContext';
import { ResultsTable } from './ResultsTable';
import type { TalismanData } from '../types';
import * as csvGenerator from '../utils/csvGenerator';

const talismanA: TalismanData = { skill1: '攻撃', value1: 5, skill2: '達人', value2: 3, slots: 2 };
const talismanB: TalismanData = { skill1: '防御', value1: 4, skill2: null, value2: null, slots: 0 };

interface SeedItem {
  data: TalismanData;
  fileName: string;
}

/** Seeds talismans (all tagged with a single default source file) with no page uploaded. */
function SeededTable({ seed }: { seed: TalismanData[] }) {
  const { dispatch } = useStore();
  useEffect(() => {
    seed.forEach((data) => {
      dispatch({ type: 'BATCH_OCR_ITEM_SUCCESS', payload: { result: data, fileName: 'seed.png' } });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <ResultsTable />;
}

/** Seeds talismans across one or more distinct source pages (via ADD_BATCH_PAGE + BATCH_OCR_ITEM_SUCCESS). */
function SeededMultiPageTable({ pages, items }: { pages: string[]; items: SeedItem[] }) {
  const { dispatch } = useStore();
  useEffect(() => {
    pages.forEach((fileName) => {
      dispatch({ type: 'ADD_BATCH_PAGE', payload: { fileName, previewUrl: `data:image/png;base64,${fileName}` } });
    });
    items.forEach(({ data, fileName }) => {
      dispatch({ type: 'BATCH_OCR_ITEM_SUCCESS', payload: { result: data, fileName } });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <ResultsTable />;
}

async function renderTable(seed: TalismanData[] = []) {
  let utils!: ReturnType<typeof render>;
  await act(async () => {
    utils = render(
      <StoreProvider>
        <SeededTable seed={seed} />
      </StoreProvider>
    );
  });
  return utils;
}

async function renderMultiPageTable(pages: string[], items: SeedItem[]) {
  let utils!: ReturnType<typeof render>;
  await act(async () => {
    utils = render(
      <StoreProvider>
        <SeededMultiPageTable pages={pages} items={items} />
      </StoreProvider>
    );
  });
  return utils;
}

describe('ResultsTable', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows an empty-state message with no talismans', async () => {
    await renderTable([]);
    expect(screen.getByText('まだ護石が登録されていません。')).toBeInTheDocument();
    expect(screen.getByText(/📥 CSVでダウンロード/)).toBeDisabled();
  });

  it('renders a row per registered talisman, with every field already editable', async () => {
    await renderTable([talismanA, talismanB]);
    expect(screen.getByText('登録済み: 2個')).toBeInTheDocument();

    const rows = screen.getAllByRole('row');
    expect(within(rows[1]).getByDisplayValue('攻撃')).toBeInTheDocument();
    expect(within(rows[1]).getByDisplayValue('5')).toBeInTheDocument();
    expect(within(rows[2]).getByDisplayValue('防御')).toBeInTheDocument();
    expect(within(rows[2]).getByLabelText('スキル2 (2件目)')).toHaveValue('');
    expect(within(rows[2]).getByLabelText('値2 (2件目)')).toHaveValue(null);
  });

  it('removes a talisman when 削除 is clicked', async () => {
    const user = userEvent.setup();
    await renderTable([talismanA, talismanB]);

    const rows = screen.getAllByRole('row');
    await user.click(within(rows[1]).getByText('削除'));

    expect(screen.getByText('登録済み: 1個')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('攻撃')).not.toBeInTheDocument();
  });

  it('editing a text field immediately updates the talisman, with no explicit save step', async () => {
    const user = userEvent.setup();
    await renderTable([talismanA]);

    const skill1Input = screen.getByLabelText('スキル1 (1件目)');
    await user.clear(skill1Input);
    await user.type(skill1Input, '回避性能');

    expect(skill1Input).toHaveValue('回避性能');
  });

  it('editing a numeric field immediately updates the talisman, with no explicit save step', async () => {
    const user = userEvent.setup();
    await renderTable([talismanA]);

    const value1Input = screen.getByLabelText('値1 (1件目)');
    await user.clear(value1Input);
    await user.type(value1Input, '9');

    expect(value1Input).toHaveValue(9);
  });

  it('editing one row does not affect the others', async () => {
    const user = userEvent.setup();
    await renderTable([talismanA, talismanB]);

    const value1InputRowA = screen.getByLabelText('値1 (1件目)');
    await user.clear(value1InputRowA);
    await user.type(value1InputRowA, '9');

    expect(screen.getByLabelText('値1 (2件目)')).toHaveValue(4);
  });

  it('invokes downloadCSV with every talisman across all pages, ignoring the current page filter', async () => {
    const downloadSpy = vi.spyOn(csvGenerator, 'downloadCSV').mockImplementation(() => {});
    const user = userEvent.setup();
    await renderTable([talismanA, talismanB]);

    await user.click(screen.getByText(/📥 CSVでダウンロード/));

    expect(downloadSpy).toHaveBeenCalledWith([talismanA, talismanB]);
  });

  describe('per-page filtering', () => {
    it('shows only the current page\'s talismans by default when multiple pages are registered', async () => {
      await renderMultiPageTable(
        ['page1.png', 'page2.png'],
        [
          { data: talismanA, fileName: 'page1.png' },
          { data: talismanB, fileName: 'page2.png' },
        ]
      );

      // ADD_BATCH_PAGE auto-focuses the most recently added page (page2.png).
      expect(screen.getByText('このページ: 1件 / 全体: 2個')).toBeInTheDocument();
      expect(screen.getByDisplayValue('防御')).toBeInTheDocument();
      expect(screen.queryByDisplayValue('攻撃')).not.toBeInTheDocument();
    });

    it('shows every talisman when "すべてのページを表示" is checked', async () => {
      const user = userEvent.setup();
      await renderMultiPageTable(
        ['page1.png', 'page2.png'],
        [
          { data: talismanA, fileName: 'page1.png' },
          { data: talismanB, fileName: 'page2.png' },
        ]
      );

      await user.click(screen.getByLabelText('すべてのページを表示'));

      expect(screen.getByText('登録済み: 2個')).toBeInTheDocument();
      expect(screen.getByDisplayValue('攻撃')).toBeInTheDocument();
      expect(screen.getByDisplayValue('防御')).toBeInTheDocument();
    });

    it('removing a filtered row removes the correct talisman from the full list', async () => {
      const user = userEvent.setup();
      await renderMultiPageTable(
        ['page1.png', 'page2.png'],
        [
          { data: talismanA, fileName: 'page1.png' },
          { data: talismanB, fileName: 'page2.png' },
        ]
      );

      // Currently filtered to page2.png, which only contains talismanB (防御).
      await user.click(screen.getByText('削除'));

      await user.click(screen.getByLabelText('すべてのページを表示'));
      expect(screen.getByText('登録済み: 1個')).toBeInTheDocument();
      expect(screen.getByDisplayValue('攻撃')).toBeInTheDocument();
      expect(screen.queryByDisplayValue('防御')).not.toBeInTheDocument();
    });
  });
});
