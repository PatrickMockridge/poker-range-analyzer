import { useEffect, useState } from 'react';
import type { Card } from '../engine/cards';
import { cardLabel } from '../lib/format';
import { CardPicker } from './CardPicker';
import { CardView } from './CardView';

/**
 * Hero hole-card picker for the current variant.
 *
 * Design: pending picks are a local draft until the hand is complete, then one
 * `SET_HERO_HAND` event commits them (`U-LOCAL`). Slots depend on the variant (2/4/5).
 *
 * @spec U-CONTROL, U-DISPATCH, U-LOCAL, L-SEAT
 * @control hero.pick-card, hero.choose-card, hero.replace-card, hero.remove-card,
 * hero.unlock, hero.cards, hero.post-draw-cards
 */
export function HeroHandPicker({
  hand,
  used,
  onChange,
  slots = 2,
  title = 'Your hole cards',
  postDrawHand = null,
}: {
  hand: readonly Card[] | null;
  used: ReadonlySet<Card>;
  onChange: (hand: Card[] | null) => void;
  slots?: 2 | 4 | 5;
  title?: string;
  /** Resulting hand after an exact known-hand draw; display-only. */
  postDrawHand?: readonly Card[] | null;
}) {
  const [pending, setPending] = useState<Card[]>([]);
  useEffect(() => {
    setPending((current) => current.slice(0, slots));
  }, [slots]);

  useEffect(() => {
    if (hand !== null || pending.length !== slots) return;
    onChange(pending);
    setPending([]);
  }, [hand, pending, slots, onChange]);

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
    setPending(next.filter((entry): entry is Card => entry !== undefined));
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
      <div className="hand-row" data-output-id="hero.cards">
        {Array.from({ length: slots }, (_, slot) =>
          shown[slot] !== null ? (
            <CardView
              key={slot}
              card={shown[slot]!}
              onRemove={() => remove(slot)}
              removeControlId="hero.remove-card"
              removeLabel={`Remove ${cardLabel(shown[slot]!)}`}
            />
          ) : (
            <CardPicker
              key={slot}
              used={localUsed}
              onPick={(picked) => pick(slot, picked)}
              label={`Pick card ${slot + 1}`}
              controlId="hero.pick-card"
              cardControlId={hand ? 'hero.replace-card' : 'hero.choose-card'}
            />
          ),
        )}
        {(hand || pending.length > 0) && (
          <button
            type="button"
            className="button ghost small"
            data-control-id="hero.unlock"
            onClick={() => {
              setPending([]);
              onChange(null);
            }}
          >
            Unlock
          </button>
        )}
      </div>
      {postDrawHand && postDrawHand.length === slots && (
        <div
          className="hand-row hero-post-draw"
          data-output-id="hero.post-draw-cards"
          aria-label="Hand after the draw"
        >
          <span className="field-label">After draw</span>
          {postDrawHand.map((card) => (
            <CardView key={card} card={card} />
          ))}
        </div>
      )}
    </div>
  );
}
