import { useEffect, useState } from 'react';
import type { LegalAction, Replay } from '../../engine/hand/types';
import { currentActor, legalActionsAtNode } from '../../sim/machine';
import type { SimChoice, SimHand } from '../../sim/types';
import { SimDrawPicker } from './SimDrawPicker';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function SizingChart({
  id,
  outputId,
  title,
  additional,
  maxAdditional,
  remaining,
  stack,
  pot,
}: {
  id: string;
  outputId: string;
  title: string;
  additional: number;
  maxAdditional: number;
  remaining: number;
  stack: number;
  pot: number;
}) {
  const amountPct = maxAdditional > 0 ? (additional / maxAdditional) * 100 : 0;
  const stackPct = stack > 0 ? (remaining / stack) * 100 : 0;
  const potPct = pot > 0 ? (additional / pot) * 100 : 0;
  return (
    <div className="sim-sizing-chart" id={id} data-output-id={outputId}>
      <div className="sizing-row">
        <span className="sizing-label">{title}</span>
        <span
          className="sizing-track"
          role="img"
          aria-label={`${title}: ${additional} chips, ${Math.round(potPct)} percent of the pot`}
        >
          <span
            className="sizing-fill"
            data-amount={additional}
            data-pot-share={potPct.toFixed(1)}
            style={{ width: `${Math.min(100, Math.max(0, amountPct)).toFixed(2)}%` }}
          />
        </span>
        <span className="sizing-value">
          {additional} chips · {Math.round(potPct)}% pot
        </span>
      </div>
      <div className="sizing-row">
        <span className="sizing-label">Stack after</span>
        <span
          className="sizing-track"
          role="img"
          aria-label={`${remaining} of ${stack} chips remaining after the action`}
        >
          <span
            className="sizing-fill sizing-fill-stack"
            data-remaining={remaining}
            style={{ width: `${Math.min(100, Math.max(0, stackPct)).toFixed(2)}%` }}
          />
        </span>
        <span className="sizing-value">
          {remaining} of {stack} chips
        </span>
      </div>
    </div>
  );
}

/**
 * Hero action controls for the simulator.
 *
 * Design: legal actions come from `legalActionsAtNode`; every button emits exactly one
 * `APPLY_ACTION` choice. Bet/raise amounts are draft cells reset when the legal range or action
 * count changes. Each draft drives a sizing chart in the same panel (`U-RESPONSE`). Spectate,
 * non-hero turns, and auto-play render waiting states instead.
 *
 * @spec U-CONTROL, U-DISPATCH, U-DISABLED, U-RESPONSE, U-LOCAL, S-REDUCE
 * @control sim.hero.fold, sim.hero.check, sim.hero.call, sim.hero.bet-slider,
 * sim.hero.bet-fraction, sim.hero.bet-allin, sim.hero.bet-confirm, sim.hero.bet-chart,
 * sim.hero.raise-slider, sim.hero.raise-fraction, sim.hero.raise-allin,
 * sim.hero.raise-confirm, sim.hero.raise-chart, sim.hero.badge, sim.hero.committed,
 * sim.hero.waiting
 */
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
        <p className="muted" data-output-id="sim.hero.waiting">
          Spectating: every seat is AI-controlled.
        </p>
      </section>
    );
  }

  if (!actorIsHero) {
    return (
      <section className="panel sim-controls">
        <p className="muted" data-output-id="sim.hero.waiting">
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
        <p className="muted" data-output-id="sim.hero.waiting">
          Hero auto-play is on. Turn it off in the toolbar to act manually.
        </p>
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
  const heroStack = replay.seats[heroId]?.stack ?? hand.seats[heroId].stack;
  const raiseAdditional = Math.max(0, raiseAmount - committed);
  const quickBets = [1 / 3, 1 / 2, 3 / 4, 1];
  const quickRaise = [1 / 3, 1 / 2, 3 / 4, 1];

  return (
    <section className="panel sim-controls">
      <div className="panel-head">
        <h2>Your action</h2>
        <span className="badge" data-output-id="sim.hero.badge">
          {hand.seats[heroId].label}
        </span>
      </div>
      <div className="sim-action-buttons">
        {legal.some((action) => action.kind === 'fold') && (
          <button
            type="button"
            className="button"
            data-control-id="sim.hero.fold"
            onClick={() => onAction({ kind: 'fold' })}
          >
            Fold
          </button>
        )}
        {legal.some((action) => action.kind === 'check') && (
          <button
            type="button"
            className="button"
            data-control-id="sim.hero.check"
            onClick={() => onAction({ kind: 'check' })}
          >
            Check
          </button>
        )}
        {call && call.kind === 'call' && (
          <button
            type="button"
            className="button"
            data-control-id="sim.hero.call"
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
              data-control-id="sim.hero.bet-slider"
              onChange={(event) => setBetAmount(Number(event.target.value))}
              aria-label="Bet amount"
              aria-controls="sim-hero-bet-chart"
            />
          )}
          <SizingChart
            id="sim-hero-bet-chart"
            outputId="sim.hero.bet-chart"
            title="Bet size"
            additional={betAmount}
            maxAdditional={betAction.max}
            remaining={Math.max(0, heroStack - betAmount)}
            stack={heroStack}
            pot={pot}
          />
          <div className="head-actions">
            {quickBets.map((fraction) => {
              const amount = clamp(Math.round(pot * fraction), betAction.min, betAction.max);
              return (
                <button
                  type="button"
                  key={fraction}
                  className="button ghost small"
                  data-control-id="sim.hero.bet-fraction"
                  data-fraction={fraction}
                  onClick={() => setBetAmount(amount)}
                >
                  {fraction === 1 ? 'Pot' : `${Math.round(fraction * 100)}%`}
                </button>
              );
            })}
            <button
              type="button"
              className="button ghost small"
              data-control-id="sim.hero.bet-allin"
              onClick={() => setBetAmount(betAction.max)}
            >
              All-in
            </button>
            <button
              type="button"
              className="button primary"
              data-control-id="sim.hero.bet-confirm"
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
              data-control-id="sim.hero.raise-slider"
              onChange={(event) => setRaiseAmount(Number(event.target.value))}
              aria-label="Raise-to amount"
              aria-controls="sim-hero-raise-chart"
            />
          )}
          <SizingChart
            id="sim-hero-raise-chart"
            outputId="sim.hero.raise-chart"
            title="Raise to"
            additional={raiseAdditional}
            maxAdditional={Math.max(1, raiseAction.maxRaiseTo - committed)}
            remaining={Math.max(0, heroStack - raiseAdditional)}
            stack={heroStack}
            pot={pot}
          />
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
                  data-control-id="sim.hero.raise-fraction"
                  data-fraction={fraction}
                  onClick={() => setRaiseAmount(target)}
                >
                  {fraction === 1 ? 'Pot' : `${Math.round(fraction * 100)}%`}
                </button>
              );
            })}
            <button
              type="button"
              className="button ghost small"
              data-control-id="sim.hero.raise-allin"
              onClick={() => setRaiseAmount(raiseAction.maxRaiseTo)}
            >
              All-in
            </button>
            <button
              type="button"
              className="button primary"
              data-control-id="sim.hero.raise-confirm"
              onClick={() => onAction({ kind: 'raise', raiseTo: raiseAmount })}
            >
              Raise to {raiseAmount}
            </button>
          </div>
        </div>
      )}

      {committed > 0 && (
        <p className="muted small" data-output-id="sim.hero.committed">
          You have {committed} committed this street.
        </p>
      )}
    </section>
  );
}
