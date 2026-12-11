import { useEffect, useState } from 'react';
import type { Card } from '../engine/cards';
import { CardPicker } from './CardPicker';
import { CardView } from './CardView';

export function HeroHandPicker({
  hand,
  used,
  onChange,
  slots = 2,
  title = 'Your hole cards',
}: {
  hand: readonly Card[] | null;
  used: ReadonlySet<Card>;
  onChange: (hand: Card[] | null) => void;
  slots?: 2 | 4 | 5;
  title?: string;
}) {
  const [pending, setPending] = useState<Card[]>([]);
  useEffect(() => {
    setPending((current) => current.slice(0, slots));
  }, [slots]);

  const localUsed = new Set([...used, ...pending]);
  const shown: Array<Card | null> = hand
    ? Array.from({ length: slots }, (_, index) => hand[index] ?? null)
    : Array.from({ length: slots }, (_, index) => pending[index] ?? null);

  const pick = (slot: number, card: Card): void => {
    if (hand) {
      const next: Array<Card | undefined> = Array.from(
        { length: slots },
        (_, index) => hand[index],
      );
      next[slot] = card;
      onChange(next.filter((entry): entry is Card => entry !== undefined));
      return;
    }
    const next: Array<Card | undefined> = pending.slice();
    while (next.length < slot) next.push(undefined);
    next[slot] = card;
    const compact = next.filter((entry): entry is Card => entry !== undefined);
    if (compact.length === slots) {
      onChange(compact);
      setPending([]);
    } else {
      setPending(compact);
    }
  };

  const remove = (slot: number): void => {
    if (hand) {
      onChange(null);
    } else {
      setPending((current) => current.filter((_, index) => index !== slot));
    }
  };

  return (
    <div className="panel">
      <div className="panel-head">
        <h2>{title}</h2>
        <span className="muted small">Lock cards to condition ranges and analyse your hand</span>
      </div>
      <div className="hand-row">
        {Array.from({ length: slots }, (_, slot) =>
          shown[slot] !== null ? (
            <CardView key={slot} card={shown[slot]!} onRemove={() => remove(slot)} />
          ) : (
            <CardPicker
              key={slot}
              used={localUsed}
              onPick={(picked) => pick(slot, picked)}
              label={`Pick card ${slot + 1}`}
            />
          ),
        )}
        {(hand || pending.length > 0) && (
          <button
            type="button"
            className="button ghost small"
            onClick={() => {
              setPending([]);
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
