// @spec U-OUTPUT U-CONTROL
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { parseCard } from '../engine/cards';
import { output } from '../test/dom';
import { CardView } from './CardView';

describe('control: card.view', () => {
  it('renders the card face and rank/suit text', () => {
    render(<CardView card={parseCard('As')} />);
    expect(output('card.view')).toHaveTextContent('A');
    expect(output('card.view')).toHaveTextContent('♠');
  });
});

describe('control: card.empty', () => {
  it('renders the empty slot placeholder', () => {
    render(<CardView card={null} placeholder="empty" />);
    expect(output('card.empty')).toHaveTextContent('empty');
  });
});
