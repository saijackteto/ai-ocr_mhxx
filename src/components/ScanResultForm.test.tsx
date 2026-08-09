import { describe, it, expect } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { StoreProvider, useStore } from '../store/StoreContext';
import { ScanResultForm } from './ScanResultForm';
import type { CellTexts, TalismanData } from '../types';

const sampleResult: TalismanData = { skill1: '攻撃', value1: 5, skill2: '達人', value2: 3, slots: 2 };
const sampleCellTexts: CellTexts = {
  skill1_name: '攻撃',
  skill1_point: '+5',
  skill2_name: '達人',
  skill2_point: '+3',
  slots: '○○-',
};

function SeededScanForm() {
  const { dispatch } = useStore();
  useEffect(() => {
    dispatch({ type: 'OCR_SUCCESS', payload: { cellTexts: sampleCellTexts, result: sampleResult } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <ScanResultForm />;
}

function StateProbe() {
  const { state } = useStore();
  return (
    <div>
      <div data-testid="step-probe">{state.step}</div>
      <div data-testid="talisman-count">{state.talismans.length}</div>
      <div data-testid="current-skill1">{state.currentResult?.skill1 ?? ''}</div>
    </div>
  );
}

async function renderForm() {
  let utils!: ReturnType<typeof render>;
  await act(async () => {
    utils = render(
      <StoreProvider>
        <SeededScanForm />
        <StateProbe />
      </StoreProvider>
    );
  });
  return utils;
}

describe('ScanResultForm', () => {
  it('renders nothing when there is no current result', () => {
    render(
      <StoreProvider>
        <ScanResultForm />
      </StoreProvider>
    );
    expect(screen.queryByText('解析結果を確認')).not.toBeInTheDocument();
  });

  it('pre-fills fields from the parsed OCR result', async () => {
    await renderForm();
    expect(screen.getByLabelText('スキル1')).toHaveValue('攻撃');
    expect(screen.getByLabelText('値1')).toHaveValue(5);
    expect(screen.getByLabelText('スキル2')).toHaveValue('達人');
    expect(screen.getByLabelText('値2')).toHaveValue(3);
    expect(screen.getByLabelText('スロット')).toHaveValue(2);
  });

  it('shows the per-cell OCR debug text', async () => {
    const user = userEvent.setup();
    await renderForm();
    await user.click(screen.getByText('OCR認識テキスト (デバッグ用)'));
    const label = screen.getByText(/skill1_name:/);
    expect(label.closest('li')).toHaveTextContent('skill1_name: 攻撃');
  });

  it('editing a field updates the store state', async () => {
    const user = userEvent.setup();
    await renderForm();

    const skill1Input = screen.getByLabelText('スキル1');
    await user.clear(skill1Input);
    await user.type(skill1Input, '防御');

    expect(screen.getByTestId('current-skill1')).toHaveTextContent('防御');
  });

  it('adding to the list moves the result into the talisman list and resets to step 1', async () => {
    const user = userEvent.setup();
    await renderForm();

    await user.click(screen.getByText('リストに追加'));

    expect(screen.getByTestId('talisman-count')).toHaveTextContent('1');
    expect(screen.getByTestId('step-probe')).toHaveTextContent('1');
  });

  it('discarding resets the scan without adding to the list', async () => {
    const user = userEvent.setup();
    await renderForm();

    await user.click(screen.getByText('破棄してやり直す'));

    expect(screen.getByTestId('talisman-count')).toHaveTextContent('0');
    expect(screen.getByTestId('step-probe')).toHaveTextContent('1');
  });
});
