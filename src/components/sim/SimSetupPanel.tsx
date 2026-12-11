import { useEffect, useRef, useState } from 'react';
import { randomSeed } from '../../engine/rng';
import { variantSpec } from '../../engine/variant/registry';
import type { BettingStructure, VariantId } from '../../engine/variant/types';
import { defaultSeatConfig, defaultFixedLimit } from '../../sim/defaults';
import { maxSimSeats } from '../../sim/deal';
import { validateTableConfig } from '../../sim/session';
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  SIM_STYLES,
  type SimSeatConfig,
  type SimTableConfig,
} from '../../sim/types';
import { profileById } from '../../engine/belief/policy';

const VARIANTS: Array<{ id: VariantId; label: string }> = [
  { id: 'holdem', label: "Texas Hold'em" },
  { id: 'omaha-hilo', label: 'Omaha Hi-Lo' },
  { id: 'five-card-draw', label: '5-card draw' },
];

function seatDefaults(index: number, heroSeatId: number | null): SimSeatConfig {
  return defaultSeatConfig(index, heroSeatId);
}

/**
 * Simulator setup: table config draft, seat styles/difficulties, and start.
 *
 * Design: all edits update a local draft until Start commits one `START_SESSION`; validation
 * runs on the draft (`validateTableConfig`) and Start is disabled while errors exist. The draft
 * resets only when the panel transitions from closed to open (`U-LOCAL`).
 *
 * @spec U-CONTROL, U-DISPATCH, U-DISABLED, U-LOCAL, S-REDUCE
 * @control sim.setup.toggle, sim.setup.variant, sim.setup.betting, sim.setup.seats,
 * sim.setup.hero, sim.setup.blinds, sim.setup.button, sim.setup.seed,
 * sim.setup.seed-random, sim.setup.fixed-limit, sim.setup.seat-label,
 * sim.setup.seat-stack, sim.setup.seat-style, sim.setup.seat-difficulty,
 * sim.setup.start, sim.setup.errors
 */
export function SimSetupPanel({
  config,
  open,
  hasHand,
  onToggle,
  onStart,
}: {
  config: SimTableConfig;
  open: boolean;
  hasHand: boolean;
  onToggle: () => void;
  onStart: (config: SimTableConfig) => void;
}) {
  const [draft, setDraft] = useState<SimTableConfig>(config);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current) setDraft(config);
    wasOpen.current = open;
  }, [open, config]);
  const errors = validateTableConfig(draft);
  const maxSeats = maxSimSeats(draft.variant);

  const patch = (next: Partial<SimTableConfig>): void => {
    setDraft((current) => ({ ...current, ...next }));
  };

  const setVariant = (variant: VariantId): void => {
    const spec = variantSpec(variant);
    const max = maxSimSeats(variant);
    const seats = draft.seats.slice(0, max);
    while (seats.length < Math.min(2, max))
      seats.push(seatDefaults(seats.length, draft.heroSeatId));
    const heroSeatId =
      draft.heroSeatId !== null && draft.heroSeatId < seats.length ? draft.heroSeatId : 0;
    const initialButtonSeatId = Math.min(draft.initialButtonSeatId, seats.length - 1);
    setDraft({
      ...draft,
      variant,
      betting: spec.defaultStructure,
      fixedLimit: defaultFixedLimit(draft.bigBlind),
      seats,
      heroSeatId,
      initialButtonSeatId,
    });
  };

  const setSeatCount = (count: number): void => {
    const next = Math.max(2, Math.min(maxSeats, count));
    const seats = draft.seats.slice(0, next);
    while (seats.length < next) seats.push(seatDefaults(seats.length, draft.heroSeatId));
    setDraft({
      ...draft,
      seats,
      heroSeatId: draft.heroSeatId !== null && draft.heroSeatId >= next ? 0 : draft.heroSeatId,
      initialButtonSeatId: Math.min(draft.initialButtonSeatId, next - 1),
    });
  };

  const setSeat = (index: number, next: Partial<SimSeatConfig>): void => {
    setDraft((current) => ({
      ...current,
      seats: current.seats.map((seat, seatIndex) =>
        seatIndex === index ? { ...seat, ...next } : seat,
      ),
    }));
  };

  const setHero = (value: string): void => {
    const heroSeatId = value === 'spectate' ? null : Number(value);
    setDraft((current) => ({
      ...current,
      heroSeatId,
      seats: current.seats.map((seat, index) => ({
        ...seat,
        label:
          heroSeatId === null
            ? `Seat ${index + 1}`
            : index === heroSeatId
              ? 'You'
              : `Opponent ${index}`,
      })),
    }));
  };

  return (
    <section className="panel sim-setup">
      <div className="panel-head">
        <div>
          <h2>Simulator setup</h2>
          <p className="muted small">
            Engine-driven opponents use the same ranges, profiles, and equity engine as the
            analyzer. Five-card draw is capped at five seats.
          </p>
        </div>
        <div className="head-actions">
          <button
            type="button"
            className="button ghost small"
            data-control-id="sim.setup.toggle"
            onClick={onToggle}
            disabled={!hasHand}
          >
            {!hasHand ? 'Setup' : open ? 'Hide setup' : 'Show setup'}
          </button>
        </div>
      </div>

      {open && (
        <>
          <div className="sim-setup-grid">
            <label className="field">
              <span className="field-label">Game</span>
              <select
                className="select"
                data-control-id="sim.setup.variant"
                value={draft.variant}
                onChange={(event) => setVariant(event.target.value as VariantId)}
              >
                {VARIANTS.map((variant) => (
                  <option key={variant.id} value={variant.id}>
                    {variant.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Betting</span>
              <select
                className="select"
                data-control-id="sim.setup.betting"
                value={draft.betting}
                onChange={(event) => patch({ betting: event.target.value as BettingStructure })}
              >
                <option value="no-limit">No-limit</option>
                <option value="pot-limit">Pot-limit</option>
                <option value="fixed-limit">Fixed-limit</option>
              </select>
            </label>
            <label className="field">
              <span className="field-label">Seats</span>
              <input
                className="input"
                type="number"
                min={2}
                max={maxSeats}
                data-control-id="sim.setup.seats"
                value={draft.seats.length}
                onChange={(event) => setSeatCount(Number(event.target.value))}
              />
            </label>
            <label className="field">
              <span className="field-label">Hero</span>
              <select
                className="select"
                data-control-id="sim.setup.hero"
                value={draft.heroSeatId === null ? 'spectate' : String(draft.heroSeatId)}
                onChange={(event) => setHero(event.target.value)}
              >
                <option value="spectate">Spectate (all AI)</option>
                {draft.seats.map((seat, index) => (
                  <option key={index} value={index}>
                    {seat.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Small blind</span>
              <input
                className="input"
                type="number"
                min={1}
                data-control-id="sim.setup.blinds"
                value={draft.smallBlind}
                onChange={(event) => patch({ smallBlind: Number(event.target.value) })}
              />
            </label>
            <label className="field">
              <span className="field-label">Big blind</span>
              <input
                className="input"
                type="number"
                min={1}
                data-control-id="sim.setup.blinds"
                value={draft.bigBlind}
                onChange={(event) => patch({ bigBlind: Number(event.target.value) })}
              />
            </label>
            <label className="field">
              <span className="field-label">Ante</span>
              <input
                className="input"
                type="number"
                min={0}
                data-control-id="sim.setup.blinds"
                value={draft.ante}
                onChange={(event) => patch({ ante: Number(event.target.value) })}
              />
            </label>
            <label className="field">
              <span className="field-label">Button</span>
              <select
                className="select"
                data-control-id="sim.setup.button"
                value={draft.initialButtonSeatId}
                onChange={(event) => patch({ initialButtonSeatId: Number(event.target.value) })}
              >
                {draft.seats.map((seat, index) => (
                  <option key={index} value={index}>
                    {seat.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Seed</span>
              <span className="sim-seed-row">
                <input
                  className="input"
                  type="number"
                  data-control-id="sim.setup.seed"
                  value={draft.seed}
                  onChange={(event) => patch({ seed: Number(event.target.value) })}
                />
                <button
                  type="button"
                  className="button ghost small"
                  data-control-id="sim.setup.seed-random"
                  onClick={() => patch({ seed: randomSeed() })}
                >
                  Randomize
                </button>
              </span>
            </label>
            {draft.betting === 'fixed-limit' && (
              <>
                <label className="field">
                  <span className="field-label">Small bet</span>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    data-control-id="sim.setup.fixed-limit"
                    value={draft.fixedLimit.smallBet}
                    onChange={(event) =>
                      patch({
                        fixedLimit: {
                          ...draft.fixedLimit,
                          smallBet: Number(event.target.value),
                        },
                      })
                    }
                  />
                </label>
                <label className="field">
                  <span className="field-label">Big bet</span>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    data-control-id="sim.setup.fixed-limit"
                    value={draft.fixedLimit.bigBet}
                    onChange={(event) =>
                      patch({
                        fixedLimit: {
                          ...draft.fixedLimit,
                          bigBet: Number(event.target.value),
                        },
                      })
                    }
                  />
                </label>
                <label className="field">
                  <span className="field-label">Raise cap</span>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    data-control-id="sim.setup.fixed-limit"
                    value={draft.fixedLimit.raiseCap}
                    onChange={(event) =>
                      patch({
                        fixedLimit: {
                          ...draft.fixedLimit,
                          raiseCap: Number(event.target.value),
                        },
                      })
                    }
                  />
                </label>
              </>
            )}
          </div>

          <div className="sim-seat-config" role="table" aria-label="Seat configuration">
            <div className="sim-seat-config-row sim-seat-config-head" role="row">
              <span>Seat</span>
              <span>Stack</span>
              <span>Style</span>
              <span>Difficulty</span>
            </div>
            {draft.seats.map((seat, index) => (
              <div className="sim-seat-config-row" role="row" key={index}>
                <label className="field">
                  <span className="sr-only">Seat label</span>
                  <input
                    className="input"
                    data-control-id="sim.setup.seat-label"
                    data-seat-id={index}
                    value={seat.label}
                    onChange={(event) => setSeat(index, { label: event.target.value })}
                  />
                </label>
                <label className="field">
                  <span className="sr-only">Starting stack</span>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    data-control-id="sim.setup.seat-stack"
                    data-seat-id={index}
                    value={seat.startingStack}
                    onChange={(event) =>
                      setSeat(index, { startingStack: Number(event.target.value) })
                    }
                  />
                </label>
                <label className="field">
                  <span className="sr-only">Style</span>
                  <select
                    className="select"
                    data-control-id="sim.setup.seat-style"
                    data-seat-id={index}
                    value={seat.style}
                    onChange={(event) =>
                      setSeat(index, { style: event.target.value as SimSeatConfig['style'] })
                    }
                  >
                    {SIM_STYLES.map((style) => (
                      <option key={style} value={style}>
                        {profileById(style).label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span className="sr-only">Difficulty</span>
                  <select
                    className="select"
                    data-control-id="sim.setup.seat-difficulty"
                    data-seat-id={index}
                    value={seat.difficulty}
                    onChange={(event) =>
                      setSeat(index, {
                        difficulty: event.target.value as SimSeatConfig['difficulty'],
                      })
                    }
                  >
                    {DIFFICULTIES.map((difficulty) => (
                      <option key={difficulty} value={difficulty}>
                        {DIFFICULTY_LABELS[difficulty]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ))}
          </div>

          {errors.length > 0 && (
            <div className="notice error" role="alert" data-output-id="sim.setup.errors">
              {errors[0]}
            </div>
          )}

          <div className="sim-setup-actions">
            <button
              type="button"
              className="button primary"
              data-control-id="sim.setup.start"
              disabled={errors.length > 0}
              onClick={() => onStart(draft)}
            >
              {hasHand ? 'Start new session' : 'Deal first hand'}
            </button>
            <span className="muted small">
              Hero auto-play is controlled from the table toolbar.
            </span>
          </div>
        </>
      )}
    </section>
  );
}
