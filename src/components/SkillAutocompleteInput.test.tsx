import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { SkillAutocompleteInput } from './SkillAutocompleteInput';

const skills = ['攻撃', '防御', '体力', '火耐性', '水耐性', '耐震', '耐暑', '耐寒'];

function ControlledInput({ initial = '', onChange }: { initial?: string; onChange?: (v: string) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <SkillAutocompleteInput
      aria-label="スキル1"
      value={value}
      skills={skills}
      onChange={(v) => {
        setValue(v);
        onChange?.(v);
      }}
    />
  );
}

describe('SkillAutocompleteInput', () => {
  it('shows no suggestions when the input is empty', () => {
    render(<ControlledInput />);
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('shows matching suggestions as the user types', async () => {
    const user = userEvent.setup();
    render(<ControlledInput />);

    await user.type(screen.getByLabelText('スキル1'), '耐');

    expect(screen.getByText('耐震')).toBeInTheDocument();
    expect(screen.getByText('耐暑')).toBeInTheDocument();
    expect(screen.getByText('耐寒')).toBeInTheDocument();
    expect(screen.getByText('火耐性')).toBeInTheDocument();
    expect(screen.getByText('水耐性')).toBeInTheDocument();
    expect(screen.queryByText('攻撃')).not.toBeInTheDocument();
  });

  it('does not suggest the currently typed value itself', async () => {
    const user = userEvent.setup();
    render(<ControlledInput />);

    await user.type(screen.getByLabelText('スキル1'), '攻撃');

    expect(screen.queryByText('攻撃')).not.toBeInTheDocument();
  });

  it('fills the input and closes the list when a suggestion is clicked', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<ControlledInput onChange={onChange} />);

    await user.type(screen.getByLabelText('スキル1'), '耐');
    await user.click(screen.getByText('耐震'));

    expect(screen.getByLabelText('スキル1')).toHaveValue('耐震');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(onChange).toHaveBeenLastCalledWith('耐震');
  });

  it('selects the highlighted suggestion with ArrowDown + Enter', async () => {
    const user = userEvent.setup();
    render(<ControlledInput />);

    const input = screen.getByLabelText('スキル1');
    await user.type(input, '耐');
    await user.keyboard('{ArrowDown}{Enter}');

    // '耐' を含むスキルのうち、skills配列内で最初に出現する候補が選択される
    expect(input).toHaveValue('火耐性');
  });

  it('closes the suggestion list on Escape without changing the value', async () => {
    const user = userEvent.setup();
    render(<ControlledInput />);

    const input = screen.getByLabelText('スキル1');
    await user.type(input, '耐');
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(input).toHaveValue('耐');
  });

  it('closes the suggestion list when clicking outside', async () => {
    const user = userEvent.setup();
    render(
      <div>
        <ControlledInput />
        <button type="button">外側</button>
      </div>
    );

    await user.type(screen.getByLabelText('スキル1'), '耐');
    expect(screen.getByRole('list')).toBeInTheDocument();

    await user.click(screen.getByText('外側'));
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});
