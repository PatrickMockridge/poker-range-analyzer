import { useState } from 'react';
import type { Card } from '../engine/cards';
import { CardPicker } from './CardPicker';
import { CardView } from './CardView';

export function HeroHandPicker({
  hand,
  used,
  onChange,
}: {
  hand: readonly [Card, Card] | null;
  used: ReadonlySet<Card>;
  onChange: (hand: [Card, Card] | null) => void;
}) {
  const [pending, setPending] = useState<Card | null>(null);
  const localUsed = pending !== null ? new Set([...used, pending]) : used;

  const pick = (slot: 0 | 1, card: Card): void => {
    if (hand) {
      const next: [Card, Card] = [hand[0], hand[1]];
      next[slot] = card;
      onChange(next);
    } else if (pending === null) {
      setPending(card);
    } else {
      onChange([pending, card]);
      setPending(null);
    }
  };

  const remove = (slot: 0 | 1): void => {
    if (hand) {
      onChange(null);
    } else if (pending !== null && slot === 0) {
      setPending(null);
    }
  };

  const shown: Array<Card | null> = hand
    ? [hand[0], hand[1]]
    : pending !== null
      ? [pending, null]
      : [null, null];

  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Your hole cards</h2>
        <span className="muted small">Lock cards to condition ranges and analyse your hand</span>
      </div>
      <div className="hand-row">
        {([0, 1] as const).map((slot) =>
          shown[slot] !== null ? (
            <CardView key={slot} card={shown[slot]} onRemove={() => remove(slot)} />
          ) : (
            <CardPicker
              key={slot}
              used={localUsed}
              onPick={(picked) => pick(slot, picked)}
              label={slot === 0 ? 'Pick card 1' : 'Pick card 2'}
            />
          ),
        )}
        {(hand || pending !== null) && (
          <button
            type="button"
            className="button ghost small"
            onClick={() => {
              setPending(null);
              onChange(null);
            }}
          >
            Unlock
          </button>
        )}
      </div>
    </div>
  );
}
