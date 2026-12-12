// @spec U-OUTPUT L-AID
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { output } from '../test/dom';
import { LiveRegion } from './LiveRegion';

describe('control: app.live-region', () => {
  it('exposes the latest announcement politely', () => {
    render(<LiveRegion message="Opponent 1: Draw 3 recorded on draw." />);
    const region = output('app.live-region');
    expect(region).toHaveAttribute('role', 'status');
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveTextContent('Opponent 1: Draw 3 recorded on draw.');
  });
});
