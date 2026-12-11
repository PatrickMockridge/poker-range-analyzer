import { useEffect, useState } from 'react';
import type { LegalAction, Replay } from '../../engine/hand/types';
import { currentActor, legalActionsAtNode } from '../../sim/machine';
import type { SimChoice, SimHand } from '../../sim/types';
import { SimDrawPicker } from './SimDrawPicker';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function SimHeroControls({
  hand,
  replay,
  autoPlay,
  onAction,
}: {
  hand: SimHand;
  replay: Replay;
  autoPlay: boolean;
  onAction: (choice: SimChoice) => void;
}) {
  const heroId = hand.table.heroSeatId;
  const actor = currentActor(hand, replay);
  const actorIsHero = heroId !== null && actor === heroId;
  const legal: LegalAction[] = actorIsHero ? legalActionsAtNode(hand, replay, heroId) : [];
  const bet = legal.find((action) => action.kind === 'bet');
  const raise = legal.find((action) => action.kind === 'raise');
  const call = legal.find((action) => action.kind === 'call');
  const betAction = bet && bet.kind === 'bet' ? bet : null;
  const raiseAction = raise && raise.kind === 'raise' ? raise : null;
  const [betAmount, setBetAmount] = useState(betAction?.min ?? 0);
  const [raiseAmount, setRaiseAmount] = useState(raiseAction?.minRaiseTo ?? 0);

  useEffect(() => {
    setBetAmount(betAction?.min ?? 0);
    setRaiseAmount(raiseAction?.minRaiseTo ?? 0);
  }, [
    betAction?.min,
    betAction?.max,
    raiseAction?.minRaiseTo,
    raiseAction?.maxRaiseTo,
    hand.actions.length,
  ]);

  if (heroId === null) {
    return (
      <section className="panel sim-controls">
        <p className="muted">Spectating: every seat is AI-controlled.</p>
      </section>
    );
  }

  if (!actorIsHero) {
    return (
      <section className="panel sim-controls">
        <p className="muted">
          {hand.phase === 'complete'
            ? 'Hand complete.'
            : hand.phase === 'awaiting-hero'
              ? 'Your turn.'
              : 'Waiting for the table.'}
        </p>
      </section>
    );
  }

  if (autoPlay) {
    return (
      <section className="panel sim-controls">
        <p className="muted">Hero auto-play is on. Turn it off in the toolbar to act manually.</p>
      </section>
    );
  }

  if (legal.some((action) => action.kind === 'draw')) {
    return (
      <section className="panel sim-controls">
        <SimDrawPicker
          hand={hand}
          seatId={heroId}
          onDraw={(discards) => onAction({ kind: 'draw', discards })}
        />
      </section>
    );
  }

  const pot = replay.grossPot;
  const committed = replay.seats[heroId]?.committedStreet ?? 0;
  const quickBets = [1 / 3, 1 / 2, 3 / 4, 1];
  const quickRaise = [1 / 3, 1 / 2, 3 / 4, 1];

  return (
    <section className="panel sim-controls">
      <div className="panel-head">
        <h2>Your action</h2>
        <span className="badge">{hand.seats[heroId].label}</span>
      </div>
      <div className="sim-action-buttons">
        {legal.some((action) => action.kind === 'fold') && (
          <button type="button" className="button" onClick={() => onAction({ kind: 'fold' })}>
            Fold
          </button>
        )}
        {legal.some((action) => action.kind === 'check') && (
          <button type="button" className="button" onClick={() => onAction({ kind: 'check' })}>
            Check
          </button>
        )}
        {call && call.kind === 'call' && (
          <button
            type="button"
            className="button"
            onClick={() => onAction({ kind: 'call', amount: call.amount })}
          >
            Call {call.amount}
          </button>
        )}
      </div>

      {betAction && (
        <div className="sim-sizing">
          <div className="head-actions">
            <strong>Bet</strong>
            <span className="muted small">
              {betAction.min === betAction.max
                ? `${betAction.min} chips`
                : `${betAction.min}–${betAction.max} chips`}
            </span>
          </div>
          {betAction.min !== betAction.max && (
            <input
              className="input"
              type="range"
              min={betAction.min}
              max={betAction.max}
              value={betAmount}
              onChange={(event) => setBetAmount(Number(event.target.value))}
              aria-label="Bet amount"
            />
          )}
          <div className="head-actions">
            {quickBets.map((fraction) => {
              const amount = clamp(Math.round(pot * fraction), betAction.min, betAction.max);
              return (
                <button
                  type="button"
                  key={fraction}
                  className="button ghost small"
                  onClick={() => setBetAmount(amount)}
                >
                  {fraction === 1 ? 'Pot' : `${Math.round(fraction * 100)}%`}
                </button>
              );
            })}
            <button
              type="button"
              className="button ghost small"
              onClick={() => setBetAmount(betAction.max)}
            >
              All-in
            </button>
            <button
              type="button"
              className="button primary"
              onClick={() => onAction({ kind: 'bet', amount: betAmount })}
            >
              Bet {betAmount}
            </button>
          </div>
        </div>
      )}

      {raiseAction && (
        <div className="sim-sizing">
          <div className="head-actions">
            <strong>Raise</strong>
            <span className="muted small">
              to {raiseAction.minRaiseTo}–{raiseAction.maxRaiseTo}
            </span>
          </div>
          {raiseAction.minRaiseTo !== raiseAction.maxRaiseTo && (
            <input
              className="input"
              type="range"
              min={raiseAction.minRaiseTo}
              max={raiseAction.maxRaiseTo}
              value={raiseAmount}
              onChange={(event) => setRaiseAmount(Number(event.target.value))}
              aria-label="Raise-to amount"
            />
          )}
          <div className="head-actions">
            {quickRaise.map((fraction) => {
              const target = clamp(
                Math.round(replay.currentBet + pot * fraction),
                raiseAction.minRaiseTo,
                raiseAction.maxRaiseTo,
              );
              return (
                <button
                  type="button"
                  key={fraction}
                  className="button ghost small"
                  onClick={() => setRaiseAmount(target)}
                >
                  {fraction === 1 ? 'Pot' : `${Math.round(fraction * 100)}%`}
                </button>
              );
            })}
            <button
              type="button"
              className="button ghost small"
              onClick={() => setRaiseAmount(raiseAction.maxRaiseTo)}
            >
              All-in
            </button>
            <button
              type="button"
              className="button primary"
              onClick={() => onAction({ kind: 'raise', raiseTo: raiseAmount })}
            >
              Raise to {raiseAmount}
            </button>
          </div>
        </div>
      )}

      {committed > 0 && <p className="muted small">You have {committed} committed this street.</p>}
    </section>
  );
}
