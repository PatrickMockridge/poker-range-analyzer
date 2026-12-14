import { useEffect, useState } from 'react';
import { bettingRulesOf, betUnitForStreet } from '../../engine/hand/betting';
import { firstToActOnNewStreet, getLegalActions } from '../../engine/hand/replay';
import { nextStreet as nextStreetOf } from '../../engine/hand/positions';
import { variantSpec } from '../../engine/variant/registry';
import type {
  ActionKind,
  ActionRangeState,
  LegalAction,
  RangeSource,
  Replay,
  Street,
} from '../../engine/hand/types';
import { PRESETS } from '../../engine/presets';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { toHandState } from '../../state/analyzerReducer';
import { presetIdForPosition } from '../../state/prior';

const SIZE_FRACTIONS = [
  { label: '⅓', value: 1 / 3 },
  { label: '½', value: 1 / 2 },
  { label: '¾', value: 3 / 4 },
  { label: 'Pot', value: 1 },
];

function boardHasStreet(state: AnalyzerState, street: Street): boolean {
  if (street === 'flop') return state.board.flop.length === 3;
  if (street === 'turn') return state.board.turn !== null;
  if (street === 'river') return state.board.river !== null;
  return true;
}

export interface AddedAction {
  street: Street;
  seatId: number;
  kind: ActionKind;
  amount?: number;
  raiseTo?: number;
  range: ActionRangeState;
}

/**
 * Entry form for the next analyzer action.
 *
 * Design: legal actions come from `getLegalActions` (or the next street's synthesized checks).
 * Source, preset, amount, and raise-to are draft cells; one `ADD_ACTION` commits them and resets
 * the amounts. Confirm buttons are disabled unless the pending size is legal (`U-DISABLED`).
 *
 * @spec U-CONTROL, U-DISPATCH, U-DISABLED, U-LOCAL, L-AID
 * @control analyzer.entry.source, analyzer.entry.preset, analyzer.entry.check,
 * analyzer.entry.call, analyzer.entry.fold, analyzer.entry.bet-fraction,
 * analyzer.entry.bet-input, analyzer.entry.bet-confirm, analyzer.entry.raise-fraction,
 * analyzer.entry.raise-input, analyzer.entry.raise-confirm, analyzer.entry.all-in,
 * analyzer.entry.head, analyzer.entry.call-price, analyzer.entry.break-even
 */
export function ActionEntry({
  state,
  replay,
  onAdd,
}: {
  state: AnalyzerState;
  replay: Replay;
  onAdd: (action: AddedAction) => void;
}) {
  const [source, setSource] = useState<RangeSource>(
    replay.street === 'preflop' ? 'carry' : 'model',
  );
  const [presetId, setPresetId] = useState(() =>
    presetIdForPosition(replay.seats[replay.toAct ?? 0]?.position ?? 'BTN'),
  );
  const [amount, setAmount] = useState(0);
  const [raiseTo, setRaiseTo] = useState(0);

  const anticipatedStreet: Street =
    replay.roundClosed && replay.street !== 'river' ? nextStreetOf(replay.street) : replay.street;
  const anticipatedSeatId =
    replay.roundClosed && replay.street !== 'river'
      ? firstToActOnNewStreet(replay, state.buttonSeatId)
      : replay.toAct;
  const requestedPreset = presetIdForPosition(
    replay.seats[anticipatedSeatId ?? 0]?.position ?? 'BTN',
  );
  useEffect(() => {
    setSource(anticipatedStreet === 'preflop' ? 'carry' : 'model');
  }, [anticipatedStreet]);
  useEffect(() => {
    setPresetId(requestedPreset);
  }, [requestedPreset]);

  if (replay.errors.length > 0) {
    return (
      <section className="panel action-entry">
        <div className="panel-head">
          <h2>Next action</h2>
        </div>
        <div className="notice error" role="alert">
          <strong>{replay.errors[0].code}</strong>
          <span>{replay.errors[0].message}</span>
          <span className="muted small">Fix the action line or board before continuing.</span>
        </div>
      </section>
    );
  }

  if (replay.handOver) {
    return (
      <section className="panel action-entry">
        <div className="panel-head">
          <h2>Next action</h2>
        </div>
        <p className="muted small">The hand is over. Run equity or EV from the inspector.</p>
      </section>
    );
  }

  const currentStreet = replay.street;
  let targetStreet: Street | null = currentStreet;
  let targetSeatId: number | null = replay.toAct;
  let currentBet = replay.currentBet;

  if (replay.roundClosed) {
    if (currentStreet === 'river') {
      return (
        <section className="panel action-entry">
          <div className="panel-head">
            <h2>Next action</h2>
          </div>
          <p className="muted small">
            Betting is complete. Run equity, EV, or inspect the side-pot breakdown.
          </p>
        </section>
      );
    }
    const next = nextStreetOf(currentStreet);
    if (!boardHasStreet(state, next)) {
      return (
        <section className="panel action-entry">
          <div className="panel-head">
            <h2>Next action</h2>
          </div>
          <p className="muted small">
            The {currentStreet} betting round is closed. Add the {next} cards in the board editor to
            continue.
          </p>
        </section>
      );
    }
    targetStreet = next;
    targetSeatId = firstToActOnNewStreet(replay, state.buttonSeatId);
    currentBet = 0;
    if (targetSeatId === null) {
      return (
        <section className="panel action-entry">
          <div className="panel-head">
            <h2>Next action</h2>
          </div>
          <p className="muted small">
            All live players are all-in. Deal the remaining board, then run equity or EV.
          </p>
        </section>
      );
    }
  }

  if (targetStreet === null || targetSeatId === null) {
    return null;
  }

  const hand = toHandState(state);
  const legal: LegalAction[] =
    targetStreet === currentStreet
      ? getLegalActions(hand, replay, targetSeatId)
      : (() => {
          const seat = replay.seats[targetSeatId];
          if (seat.stack <= 0) return [];
          const rules = bettingRulesOf(hand);
          if (rules.structure === 'fixed-limit') {
            const amount = Math.min(
              betUnitForStreet(variantSpec(state.variant), targetStreet, rules),
              seat.stack,
            );
            return amount > 0
              ? [{ kind: 'check' }, { kind: 'bet', min: amount, max: amount }]
              : [{ kind: 'check' }];
          }
          const pot = replay.contributions.reduce((sum, chips) => sum + chips, 0);
          const max = rules.structure === 'pot-limit' ? Math.min(seat.stack, pot) : seat.stack;
          return max > 0
            ? [{ kind: 'check' }, { kind: 'bet', min: Math.min(state.bigBlind, max), max }]
            : [{ kind: 'check' }];
        })();
  const check = legal.find((action) => action.kind === 'check');
  const call = legal.find((action) => action.kind === 'call');
  const bet = legal.find((action) => action.kind === 'bet');
  const raise = legal.find((action) => action.kind === 'raise');
  const canFold = legal.some((action) => action.kind === 'fold');
  const potBefore = replay.contributions.reduce((sum, chips) => sum + chips, 0);
  const targetSeat = state.seats[targetSeatId];
  const targetReplaySeat = replay.seats[targetSeatId];
  const toCall = Math.max(0, currentBet - targetReplaySeat.committedStreet);

  const sourceSelector = (
    <div className="action-source">
      <label className="field">
        <span className="field-label">Range source</span>
        <select
          className="select compact"
          data-control-id="analyzer.entry.source"
          value={source}
          onChange={(event) => setSource(event.target.value as RangeSource)}
        >
          <option value="model">Model (reweight by profile)</option>
          <option value="carry">Carry (no reweighting)</option>
          <option value="preset">Preset chart</option>
        </select>
      </label>
      {source === 'preset' && (
        <select
          className="select compact"
          value={presetId}
          data-control-id="analyzer.entry.preset"
          onChange={(event) => setPresetId(event.target.value)}
          aria-label="Preset chart"
        >
          {PRESETS.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.label}
            </option>
          ))}
        </select>
      )}
    </div>
  );

  const add = (kind: ActionKind, fields: { amount?: number; raiseTo?: number } = {}): void => {
    const range: ActionRangeState =
      source === 'preset'
        ? { kind: 'chart', presetId }
        : { kind: source === 'model' ? 'model' : 'carry' };
    onAdd({
      street: targetStreet!,
      seatId: targetSeatId!,
      kind,
      amount: fields.amount,
      raiseTo: fields.raiseTo,
      range,
    });
    setAmount(0);
    setRaiseTo(0);
  };

  const betMin = bet && bet.kind === 'bet' ? bet.min : 0;
  const betMax = bet && bet.kind === 'bet' ? bet.max : targetReplaySeat.stack;
  const effectiveBet = amount > 0 ? Math.min(Math.max(amount, betMin), betMax) : betMin;
  const raiseMin = raise && raise.kind === 'raise' ? raise.minRaiseTo : 0;
  const raiseMax = raise && raise.kind === 'raise' ? raise.maxRaiseTo : 0;
  const effectiveRaise = raiseTo > 0 ? Math.min(Math.max(raiseTo, raiseMin), raiseMax) : raiseMin;
  const potForSizing =
    targetStreet === currentStreet ? potBefore : replay.contributions.reduce((a, b) => a + b, 0);

  return (
    <section className="panel action-entry">
      <div className="panel-head">
        <h2>Next action</h2>
        <span className="muted small" data-output-id="analyzer.entry.head">
          {targetStreet} · {targetSeat?.label} · pot {potForSizing}
          {toCall > 0 ? ` · to call ${Math.min(toCall, targetReplaySeat.stack)}` : ''}
        </span>
      </div>
      <div className="action-entry-controls">
        {check && (
          <button
            type="button"
            className="button small"
            data-control-id="analyzer.entry.check"
            onClick={() => add('check')}
          >
            Check
          </button>
        )}
        {call && (
          <button
            type="button"
            className="button small"
            data-control-id="analyzer.entry.call"
            onClick={() => add('call', { amount: call.amount })}
          >
            Call {call.amount}
          </button>
        )}
        {canFold && (
          <button
            type="button"
            className="button ghost small"
            data-control-id="analyzer.entry.fold"
            onClick={() => add('fold')}
          >
            Fold
          </button>
        )}
        {bet && (
          <div className="action-size">
            <span className="field-label">Bet</span>
            {SIZE_FRACTIONS.map((fraction) => (
              <button
                key={fraction.label}
                type="button"
                className="brush-button"
                data-control-id="analyzer.entry.bet-fraction"
                data-fraction={fraction.label}
                onClick={() =>
                  setAmount(
                    Math.min(betMax, Math.max(betMin, Math.round(potForSizing * fraction.value))),
                  )
                }
              >
                {fraction.label}
              </button>
            ))}
            <input
              className="input compact-input"
              type="number"
              min={betMin}
              max={betMax}
              value={effectiveBet}
              data-control-id="analyzer.entry.bet-input"
              onChange={(event) => setAmount(Number(event.target.value))}
              aria-label="Bet amount"
            />
            <button
              type="button"
              className="button primary small"
              data-control-id="analyzer.entry.bet-confirm"
              onClick={() => add('bet', { amount: effectiveBet })}
            >
              Bet {effectiveBet}
            </button>
          </div>
        )}
        {raise && (
          <div className="action-size">
            <span className="field-label">Raise to</span>
            {SIZE_FRACTIONS.map((fraction) => (
              <button
                key={fraction.label}
                type="button"
                className="brush-button"
                data-control-id="analyzer.entry.raise-fraction"
                data-fraction={fraction.label}
                onClick={() =>
                  setRaiseTo(
                    Math.min(
                      raiseMax,
                      Math.max(raiseMin, currentBet + Math.round(potForSizing * fraction.value)),
                    ),
                  )
                }
              >
                {fraction.label}
              </button>
            ))}
            <input
              className="input compact-input"
              type="number"
              min={raiseMin}
              max={raiseMax}
              value={effectiveRaise}
              data-control-id="analyzer.entry.raise-input"
              onChange={(event) => setRaiseTo(Number(event.target.value))}
              aria-label="Raise-to amount"
            />
            <button
              type="button"
              className="button primary small"
              data-control-id="analyzer.entry.raise-confirm"
              onClick={() => add('raise', { raiseTo: effectiveRaise })}
            >
              Raise to {effectiveRaise}
            </button>
          </div>
        )}
        {targetReplaySeat.stack > 0 && (
          <button
            type="button"
            className="button ghost small"
            data-control-id="analyzer.entry.all-in"
            onClick={() => {
              if (raise && raiseMax > 0) add('raise', { raiseTo: raiseMax });
              else if (bet) add('bet', { amount: betMax });
              else if (call) add('call', { amount: call.amount });
            }}
          >
            All-in
          </button>
        )}
        {toCall > 0 && (
          <span className="muted small" data-output-id="analyzer.entry.call-price">
            Call price: {((toCall / Math.max(1, potForSizing + toCall)) * 100).toFixed(1)}% required
            equity
          </span>
        )}
      </div>
      {sourceSelector}
      {call && (
        <p className="muted small" data-output-id="analyzer.entry.break-even">
          Break-even equity for calling {call.amount}:{' '}
          {((call.amount / Math.max(1, potForSizing + call.amount)) * 100).toFixed(1)}% (final pot{' '}
          {potForSizing + call.amount})
        </p>
      )}
    </section>
  );
}
