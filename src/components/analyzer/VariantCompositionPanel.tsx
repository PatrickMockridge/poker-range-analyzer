import type { DrawBeliefNode, DrawComposition } from '../../engine/belief/conditioningDraw';
import type { OmahaComposition } from '../../engine/belief/omahaComposition';
import type { VariantBeliefNode } from '../../engine/belief/conditioningVariant';
import { classLabel } from '../../engine/variant/classes';
import type { VariantId } from '../../engine/variant/types';
import { compositionColor } from '../../lib/colors';
import { pct } from '../../lib/format';

type AnyNode = VariantBeliefNode | DrawBeliefNode;
type AnyComposition = OmahaComposition | DrawComposition;

function isOmaha(composition: AnyComposition): composition is OmahaComposition {
  return 'highValue' in composition;
}

function ShareRow({
  label,
  before,
  after,
  color,
  showBefore,
}: {
  label: string;
  before: number;
  after: number;
  color: string;
  showBefore: boolean;
}) {
  return (
    <div className="composition-row">
      <span className="composition-label">{label}</span>
      <div className="composition-track">
        {showBefore && (
          <div
            className="composition-before"
            style={{ width: `${before * 100}%` }}
            title={`Prior ${pct(before)}`}
          />
        )}
        <div
          className="composition-after"
          style={{ width: `${after * 100}%`, background: color }}
          title={`After ${pct(after)}`}
        />
      </div>
      <span className="composition-value">{pct(after)}</span>
    </div>
  );
}

/**
 * Variant composition: Omaha high/low halves or draw buckets, before and after.
 *
 * Design: a pure projection of the selected variant node; no controls.
 *
 * @spec U-OUTPUT, L-PROJ, L-PROFILE
 * @control variant.composition.empty, variant.composition.combos,
 * variant.composition.bars, variant.composition.draw-counts,
 * variant.composition.observed-draw-count, variant.composition.two-way,
 * variant.composition.assumption, variant.composition.kept,
 * variant.composition.dropped, variant.composition.warnings
 */
export function VariantCompositionPanel({
  variant,
  node,
  profileLabel,
  trust,
}: {
  variant: VariantId;
  node: AnyNode | null;
  profileLabel?: string;
  trust?: number;
}) {
  if (!node) {
    return (
      <p className="muted small" data-output-id="variant.composition.empty">
        Select a player or action to see its range composition.
      </p>
    );
  }
  const before = node.compositionBefore;
  const after = node.compositionAfter;
  const showBefore = node.actionId !== null;

  return (
    <div className="composition-panel">
      <div className="inspector-subhead">
        <div>
          <h3>
            {node.actionId === null ? 'Starting range composition' : 'What this action implies'}
          </h3>
          <p className="muted small">
            {node.actionId === null
              ? 'The prior range before any recorded action.'
              : `Prior (outline) versus posterior after the action. Source: ${node.source}.`}
          </p>
        </div>
        <span
          className="badge"
          data-output-id="variant.composition.combos"
          title="Equivalent combos: distinct five-card hands after weighting."
        >
          {after.equivalentCombos.toFixed(1)} combos
        </span>
      </div>

      {variant === 'omaha-hilo' && isOmaha(after) ? (
        <>
          <h4>High half</h4>
          <div className="composition-bars" data-output-id="variant.composition.bars">
            <ShareRow
              label="Value"
              before={(before as OmahaComposition).highValue}
              after={after.highValue}
              color={compositionColor(0)}
              showBefore={showBefore}
            />
            <ShareRow
              label="Medium"
              before={(before as OmahaComposition).highMedium}
              after={after.highMedium}
              color={compositionColor(1)}
              showBefore={showBefore}
            />
            <ShareRow
              label="Draw"
              before={(before as OmahaComposition).highDraw}
              after={after.highDraw}
              color={compositionColor(2)}
              showBefore={showBefore}
            />
            <ShareRow
              label="Air"
              before={(before as OmahaComposition).highAir}
              after={after.highAir}
              color={compositionColor(3)}
              showBefore={showBefore}
            />
          </div>
          <h4>Low half</h4>
          <div className="composition-bars" data-output-id="variant.composition.bars">
            <ShareRow
              label="Made low"
              before={(before as OmahaComposition).lowMade}
              after={after.lowMade}
              color={compositionColor(0)}
              showBefore={showBefore}
            />
            <ShareRow
              label="Low draw"
              before={(before as OmahaComposition).lowDraw}
              after={after.lowDraw}
              color={compositionColor(2)}
              showBefore={showBefore}
            />
            <ShareRow
              label="No low"
              before={(before as OmahaComposition).lowNone}
              after={after.lowNone}
              color={compositionColor(3)}
              showBefore={showBefore}
            />
          </div>
          <p className="muted small" data-output-id="variant.composition.two-way">
            Two-way hands (high and low potential): <strong>{pct(after.twoWay)}</strong>
          </p>
        </>
      ) : (
        <>
          <div className="composition-bars" data-output-id="variant.composition.bars">
            <ShareRow
              label="Value"
              before={(before as DrawComposition).value}
              after={(after as DrawComposition).value}
              color={compositionColor(0)}
              showBefore={showBefore}
            />
            <ShareRow
              label="Medium"
              before={(before as DrawComposition).medium}
              after={(after as DrawComposition).medium}
              color={compositionColor(1)}
              showBefore={showBefore}
            />
            <ShareRow
              label="Draw"
              before={(before as DrawComposition).draw}
              after={(after as DrawComposition).draw}
              color={compositionColor(2)}
              showBefore={showBefore}
            />
            <ShareRow
              label="Air"
              before={(before as DrawComposition).air}
              after={(after as DrawComposition).air}
              color={compositionColor(3)}
              showBefore={showBefore}
            />
          </div>
          <h4>Draw-count distribution</h4>
          <div className="composition-bars" data-output-id="variant.composition.draw-counts">
            {(after as DrawComposition).drawCounts.map((share, count) => (
              <ShareRow
                key={count}
                label={count === 0 ? 'Stand pat' : `Draw ${count}`}
                before={(before as DrawComposition).drawCounts[count] ?? 0}
                after={share}
                color={compositionColor(2)}
                showBefore={showBefore}
              />
            ))}
          </div>
          <p className="muted small" data-output-id="variant.composition.observed-draw-count">
            Model-implied draw-count mix for this range.
            {(node as DrawBeliefNode).drawCount !== undefined
              ? ` Observed public draw count: ${(node as DrawBeliefNode).drawCount}.`
              : ''}
          </p>
        </>
      )}

      {(profileLabel || trust !== undefined) && (
        <p className="muted small" data-output-id="variant.composition.assumption">
          {profileLabel ? (
            <>
              Assumption: <strong>{profileLabel}</strong>
            </>
          ) : null}
          {trust !== undefined ? ` · trust ${(trust * 100).toFixed(0)}%` : null}
        </p>
      )}

      {node.actionId !== null && (
        <>
          <p className="muted small">
            Kept and dropped compare each hand class with the prior. A positive delta means the
            recorded action made that class more likely.
          </p>
          <div className="explain-grid">
            <div data-output-id="variant.composition.kept">
              <h4>Kept more of</h4>
              {node.kept.length === 0 ? (
                <p className="muted small">No class increased.</p>
              ) : (
                <ul className="delta-list">
                  {node.kept.map((entry) => (
                    <li key={entry.classKey}>
                      <span>{classLabel(entry.classKey)}</span>
                      <span className="delta up">+{(entry.delta * 100).toFixed(1)}pp</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div data-output-id="variant.composition.dropped">
              <h4>Dropped more of</h4>
              {node.dropped.length === 0 ? (
                <p className="muted small">No class decreased.</p>
              ) : (
                <ul className="delta-list">
                  {node.dropped.map((entry) => (
                    <li key={entry.classKey}>
                      <span>{classLabel(entry.classKey)}</span>
                      <span className="delta down">{(entry.delta * 100).toFixed(1)}pp</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}

      {node.warnings.length > 0 && (
        <ul className="note-list" data-output-id="variant.composition.warnings">
          {node.warnings.map((warning) => (
            <li className="muted small" key={warning}>
              {warning}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
