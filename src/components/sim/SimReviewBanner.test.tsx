// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL L-VARIANT
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { reviewTitle } from '../../sim/review';
import { simSummary } from '../../test/fixtures/sim';
import { control, output } from '../../test/dom';
import { SimReviewBanner } from './SimReviewBanner';

function renderBanner(revealed = false) {
  const hand = simSummary();
  const props = {
    hand,
    revealed,
    onToggle: vi.fn(),
    onExit: vi.fn(),
  };
  render(<SimReviewBanner {...props} />);
  return props;
}

describe('control: review.toggle-reveal', () => {
  it('toggles opponent reveal on from the hidden state', () => {
    const props = renderBanner(false);
    const toggle = control('review.toggle-reveal');
    expect(toggle).toHaveTextContent('Reveal opponents');
    fireEvent.click(toggle);
    expect(props.onToggle).toHaveBeenCalledWith(true);
  });

  it('toggles opponent reveal off from the revealed state', () => {
    const props = renderBanner(true);
    const toggle = control('review.toggle-reveal');
    expect(toggle).toHaveTextContent('Hide opponents');
    fireEvent.click(toggle);
    expect(props.onToggle).toHaveBeenCalledWith(false);
  });
});

describe('control: review.exit', () => {
  it('exits the review back to the simulator', () => {
    const props = renderBanner();
    const exit = control('review.exit');
    expect(exit).toHaveTextContent('Back to simulator');
    fireEvent.click(exit);
    expect(props.onExit).toHaveBeenCalledTimes(1);
  });
});

describe('control: review.status', () => {
  it('projects the reviewed hand title and hidden opponent state', () => {
    const props = renderBanner(false);
    const status = output('review.status');
    expect(status).toHaveTextContent(reviewTitle(props.hand));
    expect(status).toHaveTextContent('opponent cards hidden');
  });

  it('projects the revealed display-only note', () => {
    renderBanner(true);
    expect(output('review.status')).toHaveTextContent('revealed for display only');
    expect(document.querySelector('.sim-review-banner')).toHaveAttribute(
      'data-review-reveal',
      'true',
    );
  });
});
