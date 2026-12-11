// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { formatRange } from '../engine/notation';
import { emptyRange, type RangeWeights } from '../engine/range';
import { control, output } from '../test/dom';
import { HandNotationInput } from './HandNotationInput';

const AA = 12;
const KK = 11;

function withClasses(...ids: number[]): RangeWeights {
  const weights = emptyRange();
  for (const id of ids) weights[id] = 100;
  return weights;
}

function textarea(): HTMLTextAreaElement {
  return control('notation.text') as HTMLTextAreaElement;
}

describe('control: notation.text', () => {
  it('projects formatted weights and tracks the draft text', () => {
    const weights = withClasses(AA);
    render(<HandNotationInput weights={weights} onImport={vi.fn()} />);

    expect(textarea().value).toBe(formatRange(weights));
    expect(textarea().value).toBe('AA');

    fireEvent.change(textarea(), { target: { value: 'KK, QQ' } });
    expect(textarea().value).toBe('KK, QQ');
  });
});

describe('control: notation.import', () => {
  it('parses the draft and emits the exact weights', async () => {
    const user = userEvent.setup();
    const onImport = vi.fn();
    render(<HandNotationInput weights={emptyRange()} onImport={onImport} />);

    fireEvent.change(textarea(), { target: { value: 'KK' } });
    await user.click(control('notation.import'));

    expect(onImport).toHaveBeenCalledTimes(1);
    expect(onImport).toHaveBeenCalledWith(withClasses(KK));
  });
});

describe('control: notation.copy', () => {
  it('exports the formatted range to the clipboard', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    writeText.mockClear();
    const weights = withClasses(AA);
    render(<HandNotationInput weights={weights} onImport={vi.fn()} />);

    await user.click(control('notation.copy'));

    expect(writeText).toHaveBeenCalledWith('AA');
    await waitFor(() => expect(output('notation.status')).toHaveTextContent('Copied to clipboard'));
  });
});

describe('control: notation.merge', () => {
  it('merges parsed hands into the current range when checked', async () => {
    const user = userEvent.setup();
    const onImport = vi.fn();
    const weights = withClasses(AA);
    render(<HandNotationInput weights={weights} onImport={onImport} />);

    const merge = control('notation.merge');
    expect(merge).not.toBeChecked();
    await user.click(merge);
    expect(merge).toBeChecked();

    fireEvent.change(textarea(), { target: { value: 'KK' } });
    await user.click(control('notation.import'));

    expect(onImport).toHaveBeenCalledWith(withClasses(AA, KK));
  });
});

describe('control: notation.status', () => {
  it('reports a successful import', async () => {
    const user = userEvent.setup();
    render(<HandNotationInput weights={emptyRange()} onImport={vi.fn()} />);

    fireEvent.change(textarea(), { target: { value: 'AA' } });
    await user.click(control('notation.import'));

    expect(output('notation.status')).toHaveTextContent('Imported');
  });
});

describe('control: notation.errors', () => {
  it('projects parse errors and emits nothing', async () => {
    const user = userEvent.setup();
    const onImport = vi.fn();
    render(<HandNotationInput weights={emptyRange()} onImport={onImport} />);

    fireEvent.change(textarea(), { target: { value: 'ZZ' } });
    await user.click(control('notation.import'));

    expect(onImport).not.toHaveBeenCalled();
    expect(output('notation.errors')).toHaveTextContent('ZZ');
    expect(output('notation.errors')).toHaveTextContent('Invalid hand');
  });
});
