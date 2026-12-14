// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { gridCellToClassId, emptyRange } from '../engine/range';
import { controls, outputs } from '../test/dom';
import { RangeGrid } from './RangeGrid';

const AA = gridCellToClassId(0, 0);

describe('control: range.grid.cell', () => {
  it('renders 169 cells and paints the exact class and brush weight', () => {
    const onPaint = vi.fn();
    render(<RangeGrid weights={emptyRange()} brush={40} onPaint={onPaint} />);

    const cells = controls('range.grid.cell');
    expect(cells).toHaveLength(169);
    expect(cells[0]).toHaveAttribute('data-class-id', String(AA));

    fireEvent.pointerDown(cells[0]!, { button: 0 });

    expect(onPaint).toHaveBeenCalledTimes(1);
    expect(onPaint).toHaveBeenCalledWith([AA], 40);
  });

  it('previews a selected cell without changing the stored weight', () => {
    const weights = emptyRange();
    weights[AA] = 30;
    render(<RangeGrid weights={weights} brush={90} selectedClassId={AA} previewWeight={90} />);

    const cell = controls('range.grid.cell')[0]!;
    expect(cell).toHaveAttribute('aria-selected', 'true');
    expect(cell).toHaveAttribute('data-preview-weight', '90');
    expect(cell).toHaveAttribute('aria-label', 'AA, stored 30 percent, preview 90 percent');
    expect(cell).toHaveTextContent('30%');
    expect(cell).toHaveTextContent('→90%');
  });

  it('erases on right click and disables painting when read-only', () => {
    const onPaint = vi.fn();
    const { unmount } = render(<RangeGrid weights={emptyRange()} brush={40} onPaint={onPaint} />);

    const cell = controls('range.grid.cell')[0]!;
    fireEvent.pointerDown(cell, { button: 2 });
    expect(onPaint).toHaveBeenCalledWith([AA], 0);

    unmount();
    onPaint.mockClear();
    render(<RangeGrid weights={emptyRange()} brush={40} onPaint={onPaint} readOnly />);

    const readOnlyCell = controls('range.grid.cell')[0]!;
    expect(readOnlyCell.closest('[role="grid"]')).toHaveAttribute('aria-readonly', 'true');
    fireEvent.pointerDown(readOnlyCell, { button: 0 });
    expect(onPaint).not.toHaveBeenCalled();
  });
});

describe('control: range.grid.share', () => {
  it('shows each class share of the range in share mode', () => {
    const weights = emptyRange();
    weights[AA] = 100;
    const shares = new Float32Array(169);
    shares[AA] = 0.15;
    render(<RangeGrid weights={weights} brush={100} shares={shares} displayMode="share" />);

    const labels = outputs('range.grid.share');
    expect(labels).toHaveLength(1);
    expect(labels[0]).toHaveTextContent('15.0%');
    expect(controls('range.grid.cell')[0]).toHaveAttribute(
      'aria-label',
      'AA, 100 percent, 15.0 percent of range',
    );
  });
});

describe('control: range.grid.weight', () => {
  it('shows the weight only for non-empty classes', () => {
    const weights = emptyRange();
    weights[AA] = 75;
    render(<RangeGrid weights={weights} brush={100} />);

    const labels = outputs('range.grid.weight');
    expect(labels).toHaveLength(1);
    expect(labels[0]).toHaveTextContent('75%');
    expect(controls('range.grid.cell')[0]).toHaveAttribute('aria-label', 'AA, 75 percent');
  });
});
