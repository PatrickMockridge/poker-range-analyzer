import type { BeliefNode } from '../../engine/belief/conditioning';
import { BUCKET_LABELS } from '../../engine/belief/buckets';
import type { PolicyProfile } from '../../engine/belief/policy';
import { classLabel } from '../../engine/range';
import { compositionColor } from '../../lib/colors';
import { pct } from '../../lib/format';

function CompositionBar({
  bucket,
  before,
  after,
  showBefore,
}: {
  bucket: number;
  before: number;
  after: number;
  showBefore: boolean;
}) {
  return (
    <div className="composition-row">
      <span className="composition-label">{BUCKET_LABELS[bucket]}</span>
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
          style={{ width: `${after * 100}%`, background: compositionColor(bucket) }}
          title={`After ${pct(after)}`}
        />
      </div>
      <span className="composition-value">{pct(after)}</span>
    </div>
  );
}

/**
 * Range composition before and after the selected action.
 *
 * Design: a pure projection of a belief node, its profile assumption, and trust. It has no
 * controls; every output is derived from the selected node.
 *
 * @spec U-OUTPUT, L-PROJ, L-PROFILE
 * @control analyzer.composition.empty, analyzer.composition.combos,
 * analyzer.composition.bars, analyzer.composition.assumption, analyzer.composition.kept,
 * analyzer.composition.dropped, analyzer.composition.warnings
 */
export function CompositionPanel({
  node,
  profile,
  trust,
}: {
  node: BeliefNode | null;
  profile: PolicyProfile;
  trust: number;
}) {
  if (!node) {
    return (
      <p className="muted small" data-output-id="analyzer.composition.empty">
        Select a player or action to see its range composition.
      </p>
    );
  }
  const before = node.compositionBefore;
  const after = node.compositionAfter;
  const showBefore = node.actionId !== null;
  const buckets = [before.value, before.medium, before.draw, before.air];
  const afterBuckets = [after.value, after.medium, after.draw, after.air];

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
        <span className="badge" data-output-id="analyzer.composition.combos">
          {after.equivalentCombos.toFixed(1)} combos
        </span>
      </div>

      <div className="composition-bars" data-output-id="analyzer.composition.bars">
        {buckets.map((value, bucket) => (
          <CompositionBar
            key={bucket}
            bucket={bucket}
            before={value}
            after={afterBuckets[bucket]}
            showBefore={showBefore}
          />
        ))}
      </div>

      <p className="muted small" data-output-id="analyzer.composition.assumption">
        Assumption for model updates: <strong>{profile.label}</strong> profile · trust{' '}
        {(trust * 100).toFixed(0)}%. {profile.description}
      </p>

      {node.actionId !== null && (
        <div className="explain-grid">
          <div data-output-id="analyzer.composition.kept">
            <h4>Kept more of</h4>
            {node.kept.length === 0 ? (
              <p className="muted small">No class increased.</p>
            ) : (
              <ul className="delta-list">
                {node.kept.map((entry) => (
                  <li key={entry.classId}>
                    <span>{classLabel(entry.classId)}</span>
                    <span className="delta up">+{(entry.delta * 100).toFixed(1)}pp</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div data-output-id="analyzer.composition.dropped">
            <h4>Dropped more of</h4>
            {node.dropped.length === 0 ? (
              <p className="muted small">No class decreased.</p>
            ) : (
              <ul className="delta-list">
                {node.dropped.map((entry) => (
                  <li key={entry.classId}>
                    <span>{classLabel(entry.classId)}</span>
                    <span className="delta down">{(entry.delta * 100).toFixed(1)}pp</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {node.warnings.length > 0 && (
        <ul className="note-list" data-output-id="analyzer.composition.warnings">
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
