// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { BUCKET } from '../../engine/belief/buckets';
import { analyzerState } from '../../test/fixtures/analyzer';
import { control, controls, output } from '../../test/dom';
import { PolicyEditor } from './PolicyEditor';

function renderPolicy() {
  const state = analyzerState();
  const seat = state.seats[0]!;
  const profile = state.profiles.balanced!;
  const props = {
    state,
    seat,
    profile,
    onProfileChange: vi.fn(),
    onProfileField: vi.fn(),
    onTrust: vi.fn(),
  };
  render(<PolicyEditor {...props} />);
  return { ...props, state };
}

describe('control: policy.profile', () => {
  it('projects the seat profile and dispatches the chosen profile', () => {
    const props = renderPolicy();
    const select = control('policy.profile') as HTMLSelectElement;
    expect(select.value).toBe('balanced');
    fireEvent.change(select, { target: { value: 'lag' } });
    expect(props.onProfileChange).toHaveBeenCalledWith(props.seat.id, 'lag');
  });
});

describe('control: policy.trust', () => {
  it('projects the trust value and dispatches the normalized slider value', () => {
    const props = renderPolicy();
    const slider = control('policy.trust') as HTMLInputElement;
    expect(slider.value).toBe('80');
    fireEvent.change(slider, { target: { value: '60' } });
    expect(props.onTrust).toHaveBeenCalledWith(0.6);
  });
});

describe('control: policy.frequency', () => {
  it('renders sixteen sliders with bucket and field identity', () => {
    renderPolicy();
    const sliders = controls('policy.frequency');
    expect(sliders).toHaveLength(16);
    expect(new Set(sliders.map((slider) => slider.dataset.bucket))).toEqual(
      new Set(['0', '1', '2', '3']),
    );
    expect(new Set(sliders.map((slider) => slider.dataset.field))).toEqual(
      new Set(['bet', 'fold', 'call', 'raise']),
    );
  });

  it('projects a frequency and dispatches it on the 0..1 scale', () => {
    const props = renderPolicy();
    const slider = controls('policy.frequency').find(
      (candidate) =>
        candidate.dataset.bucket === String(BUCKET.MEDIUM) && candidate.dataset.field === 'call',
    ) as HTMLInputElement;
    expect(slider.value).toBe(
      String(Math.round(props.profile.facingFreq[BUCKET.MEDIUM].call * 100)),
    );
    fireEvent.change(slider, { target: { value: '42' } });
    expect(props.onProfileField).toHaveBeenCalledWith(
      props.profile.id,
      BUCKET.MEDIUM,
      'call',
      0.42,
    );
  });
});

describe('control: policy.trust-readout', () => {
  it('projects trust as a percentage', () => {
    renderPolicy();
    expect(output('policy.trust-readout')).toHaveTextContent('80%');
  });
});

describe('control: policy.description', () => {
  it('projects the profile description', () => {
    const props = renderPolicy();
    expect(output('policy.description')).toHaveTextContent(props.profile.description);
  });
});
