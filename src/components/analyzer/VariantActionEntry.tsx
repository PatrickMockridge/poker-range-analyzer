import { useEffect, useState } from 'react';
import { formatCard, type Card } from '../../engine/cards';
import { bettingRulesOf, betUnitForStreet } from '../../engine/hand/betting';
import { boardSizeForStreet, nextStreetFor } from '../../engine/hand/positions';
import { firstToActOnNewStreet, getLegalActions } from '../../engine/hand/replay';
import type {
  ActionKind,
  ActionRecord,
  LegalAction,
  RangeSource,
  Replay,
  Street,
} from '../../engine/hand/types';
import { variantPresetsFor } from '../../engine/variant/presets';
import { variantSpec } from '../../engine/variant/registry';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { toHandState } from '../../state/analyzerReducer';
import { CardPicker } from '../CardPicker';
import { CardView } from '../CardView';

export interface AddedVariantAction {
  street: Street;
  seatId: number;
  kind: ActionKind;
  amount?: number;
  raiseTo?: number;
  source?: RangeSource;
  presetId?: string;
  draw?: ActionRecord['draw'];
}

function boardCards(state: AnalyzerState): Card[] {
  return [
    ...state.board.flop,
    ...(state.board.turn !== null ? [state.board.turn] : []),
    ...(state.board.river !== null ? [state.board.river] : []),
  ];
}

function knownCards(state: AnalyzerState): Card[] {
  const cards: Card[] = boardCards(state);
  for (const seat of state.seats) {
    if (seat.fixedHand) cards.push(...seat.fixedHand);
  }
  for (const action of state.actions) {
    if (!action.draw) continue;
    cards.push(...(action.draw.discards ?? []), ...(action.draw.replacements ?? []));
  }
  return cards;
}

function newStreetLegal(
  state: AnalyzerState,
  replay: Replay,
  seatId: number,
  street: Street,
): LegalAction[] {
  const seat = replay.seats[seatId];
  if (!seat || seat.folded || seat.allIn || seat.stack <= 0) return [];
  const spec = variantSpec(state.variant);
  const rules = bettingRulesOf(toHandState(state));
  const actions: LegalAction[] = [{ kind: 'check' }];
  if (rules.structure === 'fixed-limit') {
    const amount = Math.min(betUnitForStreet(spec, street, rules), seat.stack);
    if (amount > 0) actions.push({ kind: 'bet', min: amount, max: amount });
  } else {
    const pot = replay.contributions.reduce((sum, chips) => sum + chips, 0);
    const max = rules.structure === 'pot-limit' ? Math.min(seat.stack, pot) : seat.stack;
    if (max > 0) actions.push({ kind: 'bet', min: Math.min(state.bigBlind, max), max });
  }
  return actions;
}

function quickSizes(min: number, max: number, pot: number, toCall = 0): number[] {
  const values = new Set<number>();
  values.add(min);
  values.add(max);
  for (const fraction of [1 / 3, 1 / 2, 3 / 4, 1]) {
    const target = Math.round((pot + toCall) * fraction);
    values.add(Math.max(min, Math.min(max, target)));
  }
  return [...values].sort((a, b) => a - b);
}

/**
 * Entry form for the next Omaha or draw action.
 *
 * Design: betting actions come from `getLegalActions` (or synthesized next-street checks);
 * draw actions record a public count and optional exact discards/replacements for a known hand.
 * Draft cells are source, preset, bet/raise amounts, discards, and replacements; one
 * `ADD_ACTION` commits them (`U-LOCAL`, `U-DISABLED`).
 *
 * @spec U-CONTROL, U-DISPATCH, U-DISABLED, U-LOCAL, L-AID
 * @control variant.entry.source, variant.entry.chart, variant.entry.fold,
 * variant.entry.check, variant.entry.call, variant.entry.bet-size,
 * variant.entry.bet-input, variant.entry.bet-confirm, variant.entry.raise-size,
 * variant.entry.raise-input, variant.entry.raise-confirm, variant.entry.draw-stand,
 * variant.entry.draw-count, variant.entry.discard-toggle,
 * variant.entry.replacement-pick, variant.entry.draw-exact, variant.entry.draw-hidden,
 * variant.entry.head
 */
export function VariantActionEntry({
  state,
  replay,
  onAdd,
}: {
  state: AnalyzerState;
  replay: Replay;
  onAdd: (action: AddedVariantAction) => void;
}) {
  const spec = variantSpec(state.variant);
  const lastStreet = spec.streets[spec.streets.length - 1];
  const anticipated: Street =
    replay.roundClosed && replay.street !== lastStreet
      ? nextStreetFor(spec, replay.street)
      : replay.street;
  const targetSeat = replay.roundClosed
    ? firstToActOnNewStreet(replay, state.buttonSeatId)
    : replay.toAct;

  const presets = variantPresetsFor(state.variant);
  const [source, setSource] = useState<RangeSource>(
    anticipated === 'preflop' || anticipated === 'predraw' ? 'carry' : 'model',
  );
  const [presetId, setPresetId] = useState(presets[0]?.id ?? '');
  const [betAmount, setBetAmount] = useState(0);
  const [raiseAmount, setRaiseAmount] = useState(0);
  const [discards, setDiscards] = useState<Card[]>([]);
  const [replacements, setReplacements] = useState<Card[]>([]);

  useEffect(() => {
    setSource(anticipated === 'preflop' || anticipated === 'predraw' ? 'carry' : 'model');
    setBetAmount(0);
    setRaiseAmount(0);
    setDiscards([]);
    setReplacements([]);
  }, [anticipated, targetSeat]);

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
  if (replay.roundClosed && replay.street === lastStreet) {
    return (
      <section className="panel action-entry">
        <div className="panel-head">
          <h2>Next action</h2>
        </div>
        <p className="muted small">
          Betting is complete. Run equity or EV, or inspect the pot breakdown.
        </p>
      </section>
    );
  }

  const boardNeed = boardSizeForStreet(spec, anticipated);
  const boardHave = boardCards(state).length;
  if (spec.boardCards > 0 && boardNeed > boardHave) {
    return (
      <section className="panel action-entry">
        <div className="panel-head">
          <h2>Next action</h2>
        </div>
        <p className="muted small">
          Add the {anticipated} cards in the board editor before continuing.
        </p>
      </section>
    );
  }

  if (targetSeat === null) {
    return (
      <section className="panel action-entry">
        <div className="panel-head">
          <h2>Next action</h2>
        </div>
        <p className="muted small">
          All live players are all-in or the round has no eligible actor. Run equity or EV.
        </p>
      </section>
    );
  }

  const targetLabel = state.seats[targetSeat]?.label ?? `Seat ${targetSeat}`;

  if (anticipated === 'draw') {
    const fixed = state.seats[targetSeat]?.fixedHand ?? null;
    const used = new Set(knownCards(state));
    for (const card of discards) used.add(card);
    for (const card of replacements) used.add(card);
    const exactReady = replacements.length === 0 || replacements.length === discards.length;
    const addDraw = (discardCount: number, exact: boolean): void => {
      onAdd({
        street: 'draw',
        seatId: targetSeat,
        kind: 'draw',
        amount: 0,
        source: 'carry',
        draw: {
          discardCount,
          discards: exact && discards.length === discardCount ? discards.slice() : undefined,
          replacements:
            exact && discards.length === discardCount && replacements.length === discardCount
              ? replacements.slice()
              : undefined,
        },
      });
    };
    return (
      <section className="panel action-entry">
        <div className="panel-head">
          <h2>Draw round</h2>
          <span className="badge">{targetLabel}</span>
        </div>
        <p className="muted small">
          Record how many cards this player draws. Exact discards and replacements are optional and
          only available for a known hand.
        </p>
        <div className="draw-counts">
          <button
            type="button"
            className="button small"
            data-control-id="variant.entry.draw-stand"
            onClick={() => addDraw(0, false)}
          >
            Stand pat
          </button>
          {[1, 2, 3, 4, 5].map((count) => (
            <button
              key={count}
              type="button"
              className="button ghost small"
              data-control-id="variant.entry.draw-count"
              data-count={count}
              onClick={() => addDraw(count, fixed !== null && discards.length === count)}
            >
              Draw {count}
            </button>
          ))}
        </div>
        {fixed && (
          <div className="draw-exact">
            <h4>Known hand: pick discards</h4>
            <div className="hand-row">
              {fixed.map((card) => (
                <button
                  key={card}
                  type="button"
                  className={`card-toggle${discards.includes(card) ? ' selected' : ''}`}
                  data-control-id="variant.entry.discard-toggle"
                  data-card={card}
                  onClick={() =>
                    setDiscards((current) =>
                      current.includes(card)
                        ? current.filter((entry) => entry !== card)
                        : [...current, card],
                    )
                  }
                >
                  {formatCard(card)}
                </button>
              ))}
            </div>
            {discards.length > 0 && (
              <>
                <h4>Replacements (optional)</h4>
                <div className="hand-row">
                  {discards.map((_, index) =>
                    replacements[index] !== undefined ? (
                      <CardView
                        key={index}
                        card={replacements[index]}
                        removeControlId="variant.entry.replacement-pick"
                        onRemove={() =>
                          setReplacements((current) =>
                            current.filter((__, entry) => entry !== index),
                          )
                        }
                      />
                    ) : (
                      <CardPicker
                        key={index}
                        used={used}
                        controlId="variant.entry.replacement-pick"
                        label={`Replacement ${index + 1}`}
                        onPick={(card) =>
                          setReplacements((current) => {
                            const next = current.slice();
                            next[index] = card;
                            return next;
                          })
                        }
                      />
                    ),
                  )}
                </div>
                <div className="head-actions">
                  <button
                    type="button"
                    className="button primary small"
                    data-control-id="variant.entry.draw-exact"
                    disabled={!exactReady}
                    onClick={() => addDraw(discards.length, true)}
                  >
                    Draw {discards.length} with exact cards
                  </button>
                  <button
                    type="button"
                    className="button ghost small"
                    data-control-id="variant.entry.draw-hidden"
                    onClick={() =>
                      onAdd({
                        street: 'draw',
                        seatId: targetSeat,
                        kind: 'draw',
                        amount: 0,
                        source: 'carry',
                        draw: {
                          discardCount: discards.length,
                          discards: discards.slice(),
                        },
                      })
                    }
                  >
                    Draw {discards.length} with hidden replacements
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </section>
    );
  }

  const hand = toHandState(state);
  const legal = replay.roundClosed
    ? newStreetLegal(state, replay, targetSeat, anticipated)
    : getLegalActions(hand, replay, targetSeat);
  const has = (kind: LegalAction['kind']): boolean => legal.some((entry) => entry.kind === kind);
  const call = legal.find((entry) => entry.kind === 'call');
  const bet = legal.find((entry) => entry.kind === 'bet');
  const raise = legal.find((entry) => entry.kind === 'raise');
  const pot = replay.contributions.reduce((sum, chips) => sum + chips, 0);
  const actor = replay.seats[targetSeat];
  const add = (kind: ActionKind, amount?: number, raiseTo?: number): void =>
    onAdd({
      street: anticipated,
      seatId: targetSeat,
      kind,
      amount,
      raiseTo,
      source: source === 'preset' ? 'preset' : source,
      presetId: source === 'preset' ? presetId : undefined,
    });

  return (
    <section className="panel action-entry">
      <div className="panel-head">
        <h2>Next action</h2>
        <span className="badge" data-output-id="variant.entry.head">
          {targetLabel} · {anticipated}
        </span>
      </div>
      <div className="source-controls">
        <label className="field">
          <span className="field-label">Range source</span>
          <select
            className="select compact"
            data-control-id="variant.entry.source"
            value={source}
            onChange={(event) => setSource(event.target.value as RangeSource)}
          >
            <option value="model">Model (profile)</option>
            <option value="carry">Carry</option>
            <option value="preset">Chart</option>
          </select>
        </label>
        {source === 'preset' && (
          <label className="field">
            <span className="field-label">Chart</span>
            <select
              className="select compact"
              data-control-id="variant.entry.chart"
              value={presetId}
              onChange={(event) => setPresetId(event.target.value)}
            >
              {presets.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="action-buttons">
        {has('fold') && (
          <button
            type="button"
            className="button small"
            data-control-id="variant.entry.fold"
            onClick={() => add('fold')}
          >
            Fold
          </button>
        )}
        {has('check') && (
          <button
            type="button"
            className="button small"
            data-control-id="variant.entry.check"
            onClick={() => add('check')}
          >
            Check
          </button>
        )}
        {call && call.kind === 'call' && (
          <button
            type="button"
            className="button primary small"
            data-control-id="variant.entry.call"
            onClick={() => add('call', call.amount)}
          >
            Call {call.amount}
          </button>
        )}
      </div>

      {bet && bet.kind === 'bet' && (
        <div className="quick-sizes">
          <span className="field-label">Bet</span>
          {quickSizes(bet.min, bet.max, pot).map((size) => (
            <button
              key={size}
              type="button"
              className="button ghost small"
              data-control-id="variant.entry.bet-size"
              data-size={size}
              onClick={() => add('bet', size)}
            >
              {actor && size === bet.max && bet.max === actor.stack
                ? `All-in ${size}`
                : `Bet ${size}`}
            </button>
          ))}
          <input
            className="input compact-input"
            type="number"
            min={bet.min}
            max={bet.max}
            value={betAmount || ''}
            placeholder={`${bet.min}-${bet.max}`}
            data-control-id="variant.entry.bet-input"
            onChange={(event) => setBetAmount(Number(event.target.value))}
          />
          <button
            type="button"
            className="button small"
            data-control-id="variant.entry.bet-confirm"
            disabled={betAmount < bet.min || betAmount > bet.max}
            onClick={() => add('bet', betAmount)}
          >
            Add bet
          </button>
        </div>
      )}

      {raise && raise.kind === 'raise' && (
        <div className="quick-sizes">
          <span className="field-label">Raise to</span>
          {quickSizes(
            raise.minRaiseTo,
            raise.maxRaiseTo,
            Math.max(0, pot - replay.currentBet),
            replay.currentBet,
          ).map((size) => (
            <button
              key={size}
              type="button"
              className="button ghost small"
              data-control-id="variant.entry.raise-size"
              data-size={size}
              onClick={() => add('raise', 0, size)}
            >
              {actor &&
              size === raise.maxRaiseTo &&
              raise.maxRaiseTo === actor.committedStreet + actor.stack
                ? `All-in ${size}`
                : `Raise to ${size}`}
            </button>
          ))}
          <input
            className="input compact-input"
            type="number"
            min={raise.minRaiseTo}
            max={raise.maxRaiseTo}
            value={raiseAmount || ''}
            placeholder={`${raise.minRaiseTo}-${raise.maxRaiseTo}`}
            data-control-id="variant.entry.raise-input"
            onChange={(event) => setRaiseAmount(Number(event.target.value))}
          />
          <button
            type="button"
            className="button small"
            data-control-id="variant.entry.raise-confirm"
            disabled={raiseAmount < raise.minRaiseTo || raiseAmount > raise.maxRaiseTo}
            onClick={() => add('raise', 0, raiseAmount)}
          >
            Add raise
          </button>
        </div>
      )}
    </section>
  );
}
