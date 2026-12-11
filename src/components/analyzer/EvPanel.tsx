import { useState } from 'react';
import type { ConditioningResult } from '../../engine/belief/conditioning';
import type { CandidateEvReport, HeroCandidate } from '../../engine/ev/candidateEv';
import { bettingRulesOf, betUnitForStreet } from '../../engine/hand/betting';
import { firstToActOnNewStreet, getLegalActions } from '../../engine/hand/replay';
import { nextStreet } from '../../engine/hand/positions';
import { variantSpec } from '../../engine/variant/registry';
import type { LegalAction, Replay, Street } from '../../engine/hand/types';
import { randomSeed } from '../../engine/rng';
import type { WorkerJobState } from '../../hooks/useEquityWorker';
import { elapsed, pct } from '../../lib/format';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { toHandState } from '../../state/analyzerReducer';
import type { SerializedEvConfig } from '../../workers/protocol';

const FRACTIONS = [1 / 3, 1 / 2, 3 / 4, 1];

function isEvReport(result: unknown): result is CandidateEvReport {
  return (
    typeof result === 'object' &&
    result !== null &&
    'candidates' in result &&
    Array.isArray((result as CandidateEvReport).candidates)
  );
}

function boardHasStreet(state: AnalyzerState, street: Street): boolean {
  if (street === 'flop') return state.board.flop.length === 3;
  if (street === 'turn') return state.board.turn !== null;
  if (street === 'river') return state.board.river !== null;
  return true;
}

interface Decision {
  street: Street;
  currentBet: number;
  committedStreet: number[];
  legal: LegalAction[];
}

function buildDecision(
  state: AnalyzerState,
  replay: Replay,
): { decision: Decision | null; hint: string } {
  if (replay.errors.length > 0) {
    return { decision: null, hint: 'Fix the action line before running EV.' };
  }
  if (replay.handOver) return { decision: null, hint: 'The hand is over.' };
  const hand = toHandState(state);

  if (!replay.roundClosed) {
    if (replay.toAct !== 0) {
      const label = replay.toAct !== null ? state.seats[replay.toAct]?.label : 'the next player';
      return { decision: null, hint: `It is ${label}'s turn. Record their action first.` };
    }
    return {
      decision: {
        street: replay.street,
        currentBet: replay.currentBet,
        committedStreet: replay.seats.map((seat) => seat.committedStreet),
        legal: getLegalActions(hand, replay, 0),
      },
      hint: '',
    };
  }

  if (replay.street === 'river') {
    return { decision: null, hint: 'Betting is complete on the river.' };
  }
  const next = nextStreet(replay.street);
  if (!boardHasStreet(state, next)) {
    return { decision: null, hint: `Deal the ${next} before running EV.` };
  }
  const seatId = firstToActOnNewStreet(replay, state.buttonSeatId);
  if (seatId !== 0) {
    const label = seatId !== null ? state.seats[seatId]?.label : 'another player';
    return { decision: null, hint: `The ${next} action starts with ${label}.` };
  }
  const seat = replay.seats[0];
  const rules = bettingRulesOf(hand);
  const spec = variantSpec(state.variant);
  let legal: LegalAction[] = [];
  if (seat.stack > 0) {
    if (rules.structure === 'fixed-limit') {
      const amount = Math.min(betUnitForStreet(spec, next, rules), seat.stack);
      legal =
        amount > 0
          ? [{ kind: 'check' }, { kind: 'bet', min: amount, max: amount }]
          : [{ kind: 'check' }];
    } else {
      const pot = replay.contributions.reduce((sum, chips) => sum + chips, 0);
      const max = rules.structure === 'pot-limit' ? Math.min(seat.stack, pot) : seat.stack;
      legal =
        max > 0
          ? [{ kind: 'check' }, { kind: 'bet', min: Math.min(state.bigBlind, max), max }]
          : [{ kind: 'check' }];
    }
  }
  return {
    decision: {
      street: next,
      currentBet: 0,
      committedStreet: replay.seats.map(() => 0),
      legal,
    },
    hint: '',
  };
}

function buildCandidates(replay: Replay, decision: Decision): HeroCandidate[] {
  const hero = replay.seats[0];
  const committed = decision.committedStreet[0] ?? 0;
  const maxRaiseTo = committed + hero.stack;
  const pot = replay.contributions.reduce((sum, chips) => sum + chips, 0);
  const legal = decision.legal;
  const candidates: HeroCandidate[] = [];
  const has = (kind: LegalAction['kind']): boolean => legal.some((entry) => entry.kind === kind);

  if (has('fold')) candidates.push({ kind: 'fold', label: 'Fold' });
  if (has('check')) candidates.push({ kind: 'check', label: 'Check' });
  const call = legal.find((entry) => entry.kind === 'call');
  if (call && call.kind === 'call') {
    candidates.push({ kind: 'call', label: `Call ${call.amount}` });
  }

  const seen = new Set<string>();
  const addAggressive = (kind: 'bet' | 'raise', amount: number): void => {
    if (amount <= 0 || amount > maxRaiseTo) return;
    if (kind === 'raise' && amount <= decision.currentBet) return;
    const key = `${kind}:${amount}`;
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push({
      kind,
      amount,
      label: `${kind === 'bet' ? 'Bet' : 'Raise to'} ${amount}`,
    });
  };

  const bet = legal.find((entry) => entry.kind === 'bet');
  if (bet && bet.kind === 'bet') {
    for (const fraction of FRACTIONS) {
      addAggressive('bet', Math.min(bet.max, Math.max(bet.min, Math.round(pot * fraction))));
    }
    addAggressive('bet', bet.max);
  }
  const raise = legal.find((entry) => entry.kind === 'raise');
  if (raise && raise.kind === 'raise') {
    for (const fraction of FRACTIONS) {
      addAggressive(
        'raise',
        Math.min(
          raise.maxRaiseTo,
          Math.max(raise.minRaiseTo, decision.currentBet + Math.round(pot * fraction)),
        ),
      );
    }
    addAggressive('raise', raise.maxRaiseTo);
  }
  return candidates;
}

function trialsFor(precision: 'fast' | 'standard' | 'precise', live: number): number {
  if (precision === 'fast') return 3000;
  if (precision === 'precise') return 50_000;
  return live <= 4 ? 10_000 : 6000;
}

export function EvPanel({
  state,
  replay,
  conditioning,
  signature,
  jobState,
  onRun,
  onCancel,
}: {
  state: AnalyzerState;
  replay: Replay;
  conditioning: ConditioningResult;
  signature: string;
  jobState: WorkerJobState;
  onRun: (config: SerializedEvConfig) => void;
  onCancel: () => void;
}) {
  const [lastSignature, setLastSignature] = useState<string | null>(null);
  const { decision, hint } = buildDecision(state, replay);
  const running = jobState.status === 'running';
  const result = isEvReport(jobState.result) ? jobState.result : null;
  const liveSeats = replay.seats.filter((seat) => !seat.folded);
  const liveCount = liveSeats.length;
  const anyAllIn = liveSeats.some((seat) => seat.allIn);
  const grossPot = replay.contributions.reduce((sum, chips) => sum + chips, 0);
  const currentLayers = anyAllIn
    ? replay.pot.layers.map((layer) => ({
        amount: layer.amount,
        eligiblePlayerIds: layer.eligibleSeatIds,
      }))
    : [
        {
          amount: grossPot,
          eligiblePlayerIds: liveSeats.map((seat) => seat.id),
        },
      ];

  const run = (): void => {
    if (!decision) return;
    const board = [
      ...state.board.flop,
      ...(state.board.turn !== null ? [state.board.turn] : []),
      ...(state.board.river !== null ? [state.board.river] : []),
    ];
    const players = state.seats.map((seat, index) => {
      const replaySeat = replay.seats[index];
      const timeline = conditioning.seats[index];
      const fixedHand = seat.fixedHand
        ? ([seat.fixedHand[0], seat.fixedHand[1]] as [number, number])
        : undefined;
      return {
        id: index,
        label: seat.label,
        profileId: seat.profileId,
        belief:
          replaySeat.folded || fixedHand
            ? undefined
            : (timeline?.current ?? new Float32Array(1326)),
        fixedHand,
        stack: replaySeat.stack,
        totalCommitted: replay.contributions[index],
        committedStreet: decision.committedStreet[index] ?? replaySeat.committedStreet,
        allIn: replaySeat.allIn,
        folded: replaySeat.folded,
      };
    });
    setLastSignature(signature);
    onRun({
      heroId: 0,
      players,
      board,
      deadCards: [],
      currentPotLayers: currentLayers,
      currentBet: decision.currentBet,
      profiles: Object.values(state.profiles),
      candidates: buildCandidates(replay, decision),
      trials: trialsFor(state.ui.precision, liveCount),
      seed: randomSeed(),
    });
  };

  const stale = result !== null && lastSignature !== null && lastSignature !== signature;
  const bestEv =
    result && result.candidates.length > 0
      ? Math.max(...result.candidates.map((candidate) => candidate.ev))
      : null;

  return (
    <div className="ev-panel">
      <div className="inspector-subhead">
        <div>
          <h3>Your EV and fold equity</h3>
          <p className="muted small">
            One-street showdown model: opponents may only fold or call. Future betting and re-raises
            are excluded.
          </p>
        </div>
        <div className="head-actions">
          {running ? (
            <button type="button" className="button ghost small" onClick={onCancel}>
              Cancel
            </button>
          ) : (
            <button
              type="button"
              className="button primary small"
              onClick={run}
              disabled={!decision}
            >
              Run EV
            </button>
          )}
        </div>
      </div>

      {!decision && <p className="muted small">{hint}</p>}

      {decision && (
        <p className="muted small">
          Decision: {decision.street} · pot{' '}
          {replay.contributions.reduce((sum, chips) => sum + chips, 0)} · {decision.legal.length}{' '}
          legal options
        </p>
      )}

      {running && (
        <div className="progress">
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${
                  jobState.progress
                    ? (jobState.progress.done / Math.max(1, jobState.progress.total)) * 100
                    : 0
                }%`,
              }}
            />
          </div>
          <span className="muted small">
            {jobState.progress
              ? `${jobState.progress.done.toLocaleString()} / ${jobState.progress.total.toLocaleString()} trials · ${elapsed(jobState.progress.elapsedMs)}`
              : 'Starting…'}
          </span>
        </div>
      )}

      {jobState.status === 'error' && (
        <div className="notice error" role="alert">
          <strong>{jobState.error?.code}</strong>
          <span>{jobState.error?.message}</span>
        </div>
      )}

      {result && (
        <>
          <table className="data-table">
            <thead>
              <tr>
                <th>Action</th>
                <th>EV</th>
                <th>Fold equity</th>
                <th>Called EV</th>
                <th>Required</th>
                <th>±95%</th>
              </tr>
            </thead>
            <tbody>
              {result.candidates.map((candidate, index) => (
                <tr
                  key={`${candidate.candidate.kind}-${candidate.candidate.amount ?? index}`}
                  className={candidate.ev === bestEv ? 'best-row' : ''}
                >
                  <td>
                    {candidate.candidate.label ??
                      `${candidate.candidate.kind} ${candidate.candidate.amount ?? ''}`}
                  </td>
                  <td>{candidate.ev.toFixed(1)}</td>
                  <td>{pct(candidate.foldEquity, 1)}</td>
                  <td>{candidate.calledEv.toFixed(1)}</td>
                  <td>
                    {candidate.requiredEquity !== undefined
                      ? pct(candidate.requiredEquity, 1)
                      : '—'}
                  </td>
                  <td>{(candidate.ci95 * 100).toFixed(1)}pp</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="meta-row">
            <span className="badge">{result.trials.toLocaleString()} trials</span>
            <span className="badge">{elapsed(result.elapsedMs)}</span>
            <span className="badge">seed {result.seed}</span>
            {state.seats[0].fixedHand ? (
              <span className="badge">your exact hand</span>
            ) : (
              <span className="badge">averaged over your range</span>
            )}
            {stale && <span className="badge warn">Inputs changed — rerun</span>}
          </div>
          {result.warnings.map((warning) => (
            <p className="muted small" key={warning}>
              {warning}
            </p>
          ))}
          {result.candidates
            .filter((candidate) => candidate.breakdown.length > 0)
            .slice(0, 1)
            .map((candidate) => (
              <div className="ev-breakdown" key={candidate.candidate.kind}>
                <h4>{candidate.candidate.label ?? candidate.candidate.kind}</h4>
                {candidate.breakdown.map((entry) => (
                  <p className="muted small" key={entry.outcome}>
                    {entry.outcome}: {pct(entry.probability, 1)} · avg{' '}
                    {entry.averagePayoff.toFixed(1)} chips
                  </p>
                ))}
              </div>
            ))}
          <p className="muted small">
            Seat colors are only identities; EV numbers are in chips from the decision point.
          </p>
        </>
      )}

      {!result && !running && (
        <p className="muted small">
          Run EV when it is your turn. Fold equity comes from the selected opponents&apos; profiles
          and their sampled hands.
        </p>
      )}
    </div>
  );
}
