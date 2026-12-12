// @spec U-CONTROL U-DISPATCH U-OUTPUT L-LOAD
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';
import { flopState } from '../../test/fixtures/analyzer';
import { serializeSpot } from '../../state/spotFormat';
import { control, output } from '../../test/dom';
import { SpotControls } from './SpotControls';

function renderControls() {
  const onLoad = vi.fn();
  render(<SpotControls state={flopState()} onLoad={onLoad} />);
  return { onLoad };
}

describe('control: analyzer.spot.export', () => {
  it('downloads the current spot as JSON', () => {
    const create = vi.fn(() => 'blob:spot');
    const revoke = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: create, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revoke, configurable: true });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    renderControls();
    fireEvent.click(control('analyzer.spot.export'));
    expect(create).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith('blob:spot');
    click.mockRestore();
  });
});

describe('control: analyzer.spot.import', () => {
  it('loads a valid file', async () => {
    const { onLoad } = renderControls();
    const valid = new File([serializeSpot(flopState())], 'spot.json', {
      type: 'application/json',
    });
    Object.defineProperty(valid, 'text', { value: async () => serializeSpot(flopState()) });
    fireEvent.change(control('analyzer.spot.import'), { target: { files: [valid] } });
    await waitFor(() => expect(onLoad).toHaveBeenCalledTimes(1));
  });

  it('reports a malformed file without replacing the state', async () => {
    const { onLoad } = renderControls();
    const bad = new File(['not-json'], 'bad.json', { type: 'application/json' });
    Object.defineProperty(bad, 'text', { value: async () => '{' });
    fireEvent.change(control('analyzer.spot.import'), { target: { files: [bad] } });
    await waitFor(() => expect(output('analyzer.spot.error')).toHaveTextContent('valid JSON'));
    expect(onLoad).not.toHaveBeenCalled();
  });
});

describe('control: analyzer.spot.error', () => {
  it('renders the import error as an alert', async () => {
    renderControls();
    const bad = new File(['{}'], 'bad.json', { type: 'application/json' });
    Object.defineProperty(bad, 'text', { value: async () => '{}' });
    fireEvent.change(control('analyzer.spot.import'), { target: { files: [bad] } });
    await waitFor(() =>
      expect(output('analyzer.spot.error')).toHaveTextContent('not a Poker Range Analyzer spot'),
    );
    expect(output('analyzer.spot.error')).toHaveAttribute('role', 'alert');
  });
});
