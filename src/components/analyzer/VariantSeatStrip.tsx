import { variantSpec } from '../../engine/variant/registry';
import { sparseEquivalentCombos } from '../../engine/variant/sparseRange';
import type { SparseBelief } from '../../engine/variant/types';
import type { Replay } from '../../engine/hand/types';
import { compositionColor, seatColor } from '../../lib/colors';
import { pct } from '../../lib/format';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { CardView } from '../CardView';

export interface SeatComposition {
  value: number;
  medium: number;
  draw: number;
  air: number;
}

/**
 * Variant seat strip: selection, add/remove, and per-seat sparse-belief summaries.
 *
 * Design: mirrors the Hold'em strip but uses sparse equivalent combos. Revealed cards are
 * display-only (`L-REVEAL`); seat changes require an empty action line (`L-SEAT`).
 *
 * @spec U-CONTROL, U-OUTPUT, L-SEAT, L-PROJ, L-REVEAL
 * @control variant.seat.select, variant.seat.remove, variant.seat.add, variant.seat.badges,
 * variant.seat.combos, variant.seat.equity, variant.seat.revealed, variant.seat.composition,
 * variant.seat.count
 */
export function VariantSeatStrip({
  state,
  replay,
  beliefs,
  compositions,
  equities,
  onSelect,
  onAdd,
  onRemove,
}: {
  state: AnalyzerState;
  replay: Replay;
  beliefs: SparseBelief[];
  compositions: SeatComposition[];
  equities?: readonly number[];
  onSelect: (seatId: number) => void;
  onAdd: () => void;
  onRemove: (seatId: number) => void;
}) {
  const canRemove = state.actions.length === 0 && state.seats.length > 2;
  const maxPlayers = variantSpec(state.variant).maxPlayers;
  return (
    <section className="seat-strip analyzer-seats" aria-label="Players">
      <div className="seat-chips">
        {state.seats.map((seat, index) => {
          const replaySeat = replay.seats[index];
          const belief = beliefs[index];
          const composition = compositions[index];
          const equity = equities?.[index];
          return (
            <div
              key={seat.id}
              className={`analyzer-seat${state.ui.selectedSeatId === index ? ' selected' : ''}${
                replaySeat?.folded ? ' folded' : ''
              }`}
            >
              <button
                type="button"
                className="analyzer-seat-main"
                data-control-id="variant.seat.select"
                data-seat-id={seat.id}
                onClick={() => onSelect(index)}
                aria-pressed={state.ui.selectedSeatId === index}
              >
                <span className="analyzer-seat-top" data-output-id="variant.seat.badges">
                  <span
                    className="seat-dot"
                    style={{ background: seatColor(index) }}
                    aria-hidden="true"
                  />
                  <strong>{seat.label}</strong>
                  <span className="badge tiny">{replaySeat?.position ?? '—'}</span>
                  {replaySeat?.folded && <span className="badge tiny muted">folded</span>}
                  {replaySeat?.allIn && <span className="badge tiny warn">all-in</span>}
                  <span className="analyzer-seat-stack">{replaySeat?.stack ?? 0}</span>
                </span>
                <span className="analyzer-seat-meta" data-output-id="variant.seat.combos">
                  {seat.fixedHand
                    ? 'known hand'
                    : `${belief ? sparseEquivalentCombos(belief).toFixed(0) : 0} combos`}
                  {equity !== undefined ? (
                    <span data-output-id="variant.seat.equity"> · {pct(equity)} equity</span>
                  ) : null}
                </span>
                {seat.revealedHand && (
                  <span
                    className="analyzer-seat-hand"
                    aria-label="Revealed hole cards"
                    data-output-id="variant.seat.revealed"
                  >
                    {seat.revealedHand.map((card) => (
                      <CardView key={card} card={card} />
                    ))}
                    <span className="badge tiny">revealed</span>
                  </span>
                )}
                {composition && (
                  <span
                    className="mini-composition"
                    data-output-id="variant.seat.composition"
                    aria-label={`Value ${pct(composition.value, 0)}, medium ${pct(
                      composition.medium,
                      0,
                    )}, draw ${pct(composition.draw, 0)}, air ${pct(composition.air, 0)}`}
                  >
                    {[composition.value, composition.medium, composition.draw, composition.air].map(
                      (share, bucket) =>
                        share > 0 ? (
                          <span
                            key={bucket}
                            style={{
                              width: `${share * 100}%`,
                              background: compositionColor(bucket),
                            }}
                          />
                        ) : null,
                    )}
                  </span>
                )}
              </button>
              {index > 0 && (
                <button
                  type="button"
                  className="seat-remove"
                  data-control-id="variant.seat.remove"
                  data-seat-id={seat.id}
                  aria-label={`Remove ${seat.label}`}
                  disabled={!canRemove}
                  title={
                    canRemove ? 'Remove player' : 'Clear the action line before removing seats'
                  }
                  onClick={() => onRemove(index)}
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
        <button
          type="button"
          className="button ghost seat-add"
          data-control-id="variant.seat.add"
          onClick={onAdd}
          disabled={state.seats.length >= maxPlayers || state.actions.length > 0}
          title={
            state.actions.length > 0 ? 'Clear the action line before adding players' : 'Add player'
          }
        >
          + Add player
        </button>
      </div>
      <span className="muted small" data-output-id="variant.seat.count">
        {state.seats.length} of {maxPlayers} players
        {state.actions.length === 0 ? '' : ' · clear the action line to change seats'}
      </span>
    </section>
  );
}
