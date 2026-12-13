// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL U-RESPONSE
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { BUCKET } from '../../engine/belief/buckets';
import { analyzerReducer } from '../../state/analyzerReducer';
import { analyzerState } from '../../test/fixtures/analyzer';
import { control, controls, output } from '../../test/dom';
import { PolicyEditor } from './PolicyEditor';

function PolicyHarness() {
  const [state, setState] = useState(() => analyzerState());
  const seat = state.seats[0]!;
  const profile = state.profiles[seat.profileId]!;
  return (
    <PolicyEditor
      state={state}
      seat={seat}
      profile={profile}
      onProfileChange={(seatId, profileId) =>
        setState((prev) => analyzerReducer(prev, { type: 'SET_PROFILE', seatId, profileId }))
      }
      onProfileField={(profileId, bucket, field, value) =>
        setState((prev) =>
          analyzerReducer(prev, { type: 'SET_PROFILE_FIELD', profileId, bucket, field, value }),
        )
      }
      onTrust={(trust) => setState((prev) => analyzerReducer(prev, { type: 'SET_TRUST', trust }))}
    />
  );
}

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

describe('control: policy.response-chart', () => {
  it('moves the frequency bar and trust marker with the sliders (U-RESPONSE)', () => {
    render(<PolicyHarness />);
    const chart = output('policy.response-chart');
    const bar = () => chart.querySelector<HTMLElement>('[data-bucket="1"][data-field="bet"]')!;
    const beforeRetained = bar().dataset.retained;

    const trust = control('policy.trust') as HTMLInputElement;
    expect(document.getElementById(trust.getAttribute('aria-controls')!)).toBe(chart);
    fireEvent.change(trust, { target: { value: '20' } });
    expect(bar().dataset.retained).not.toBe(beforeRetained);

    const bet = controls('policy.frequency').find(
      (candidate) =>
        candidate.dataset.bucket === String(BUCKET.MEDIUM) && candidate.dataset.field === 'bet',
    ) as HTMLInputElement;
    expect(document.getElementById(bet.getAttribute('aria-controls')!)).toBe(chart);
    fireEvent.change(bet, { target: { value: '42' } });

    expect(bar().dataset.frequency).toBe('0.420');
    expect(bar().querySelector('.policy-bar-fill')).toHaveStyle({ width: '42.00%' });
    expect(
      bet.closest('label')!.querySelector('[data-output-id="policy.frequency-readout"]'),
    ).toHaveTextContent('42%');
  });
});

describe('control: policy.frequency-readout', () => {
  it('projects each slider frequency', () => {
    renderPolicy();
    expect(output('policy.frequency-readout')).toHaveTextContent('%');
    expect(document.querySelectorAll('[data-output-id="policy.frequency-readout"]')).toHaveLength(
      16,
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
