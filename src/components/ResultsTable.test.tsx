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

function SeededTable({ seed }: { seed: TalismanData[] }) {
  const { dispatch } = useStore();
  useEffect(() => {
    seed.forEach((data) => {
      dispatch({ type: 'OCR_SUCCESS', payload: { cellTexts: {} as never, result: data } });
      dispatch({ type: 'ADD_TO_LIST' });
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

describe('ResultsTable', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows an empty-state message with no talismans', async () => {
    await renderTable([]);
    expect(screen.getByText('まだ護石が登録されていません。')).toBeInTheDocument();
    expect(screen.getByText('📥 CSVでダウンロード')).toBeDisabled();
  });

  it('renders a row per registered talisman', async () => {
    await renderTable([talismanA, talismanB]);
    expect(screen.getByText('登録済み: 2個')).toBeInTheDocument();

    const rows = screen.getAllByRole('row');
    expect(within(rows[1]).getByText('攻撃')).toBeInTheDocument();
    expect(within(rows[1]).getByText('5')).toBeInTheDocument();
    expect(within(rows[2]).getByText('防御')).toBeInTheDocument();
    expect(within(rows[2]).getAllByText('-')).toHaveLength(2); // skill2 and value2 are null
  });

  it('removes a talisman when 削除 is clicked', async () => {
    const user = userEvent.setup();
    await renderTable([talismanA, talismanB]);

    const rows = screen.getAllByRole('row');
    await user.click(within(rows[1]).getByText('削除'));

    expect(screen.getByText('登録済み: 1個')).toBeInTheDocument();
    expect(screen.queryByText('攻撃')).not.toBeInTheDocument();
  });

  it('edits a talisman in place and saves the change', async () => {
    const user = userEvent.setup();
    await renderTable([talismanA]);

    const row = screen.getAllByRole('row')[1];
    await user.click(within(row).getByText('編集'));

    const value1Input = within(row).getAllByRole('spinbutton')[0];
    await user.clear(value1Input);
    await user.type(value1Input, '9');
    await user.click(within(row).getByText('保存'));

    const updatedRow = screen.getAllByRole('row')[1];
    expect(within(updatedRow).getByText('9')).toBeInTheDocument();
  });

  it('discards edits when キャンセル is clicked', async () => {
    const user = userEvent.setup();
    await renderTable([talismanA]);

    const row = screen.getAllByRole('row')[1];
    await user.click(within(row).getByText('編集'));
    const value1Input = within(row).getAllByRole('spinbutton')[0];
    await user.clear(value1Input);
    await user.type(value1Input, '99');
    await user.click(within(row).getByText('キャンセル'));

    const revertedRow = screen.getAllByRole('row')[1];
    expect(within(revertedRow).getByText('5')).toBeInTheDocument();
    expect(within(revertedRow).queryByText('99')).not.toBeInTheDocument();
  });

  it('invokes downloadCSV with the current talisman list', async () => {
    const downloadSpy = vi.spyOn(csvGenerator, 'downloadCSV').mockImplementation(() => {});
    const user = userEvent.setup();
    await renderTable([talismanA, talismanB]);

    await user.click(screen.getByText('📥 CSVでダウンロード'));

    expect(downloadSpy).toHaveBeenCalledWith([talismanA, talismanB]);
  });
});
