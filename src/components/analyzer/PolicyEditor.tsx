import { Fragment } from 'react';
import { BUCKET, type Bucket } from '../../engine/belief/buckets';
import type { PolicyProfile } from '../../engine/belief/policy';
import { compositionColor } from '../../lib/colors';
import { pct } from '../../lib/format';
import type { AnalyzerSeatState, AnalyzerState } from '../../state/analyzerReducer';

const BUCKETS: Bucket[] = [BUCKET.VALUE, BUCKET.MEDIUM, BUCKET.DRAW, BUCKET.AIR];
const BUCKET_SHORT = ['Value', 'Medium', 'Draw', 'Air'];
type PolicyField = 'bet' | 'fold' | 'call' | 'raise';
const FIELDS: readonly { field: PolicyField; label: string }[] = [
  { field: 'bet', label: 'Bet' },
  { field: 'fold', label: 'Fold' },
  { field: 'call', label: 'Call' },
  { field: 'raise', label: 'Raise' },
];

/**
 * Betting-profile editor: profile choice, trust, and sixteen frequency sliders.
 *
 * Design: a pure projection of the selected profile. Frequency edits clamp and normalize in
 * the reducer (`L-PROFILE`); trust is an analyzer UI value (`L-UI`). The response chart shows
 * the raw profile frequency and the weight retained after the trust blend, so every frequency
 * and trust slider has a rendered response in the same tab (`U-RESPONSE`).
 *
 * @spec U-CONTROL, U-DISPATCH, U-RESPONSE, L-PROFILE, L-UI
 * @control policy.profile, policy.trust, policy.frequency, policy.trust-readout,
 * policy.response-chart, policy.frequency-readout, policy.description
 */
export function PolicyEditor({
  state,
  seat,
  profile,
  onProfileChange,
  onProfileField,
  onTrust,
}: {
  state: AnalyzerState;
  seat: AnalyzerSeatState;
  profile: PolicyProfile;
  onProfileChange: (seatId: number, profileId: string) => void;
  onProfileField: (
    profileId: string,
    bucket: Bucket,
    field: 'bet' | 'fold' | 'call' | 'raise',
    value: number,
  ) => void;
  onTrust: (trust: number) => void;
}) {
  const frequencyOf = (bucket: Bucket, name: PolicyField): number =>
    name === 'bet' ? profile.betFreq[bucket] : profile.facingFreq[bucket][name];

  const field = (bucket: Bucket, name: PolicyField, value: number) => (
    <label className="frequency">
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={Math.round(value * 100)}
        aria-label={`${BUCKET_SHORT[bucket]} ${name} frequency`}
        aria-controls="policy-response-chart"
        data-control-id="policy.frequency"
        data-bucket={bucket}
        data-field={name}
        onChange={(event) =>
          onProfileField(profile.id, bucket, name, Number(event.target.value) / 100)
        }
      />
      <span data-output-id="policy.frequency-readout">{pct(value, 0)}</span>
    </label>
  );

  return (
    <div className="policy-editor">
      <div className="inspector-subhead">
        <div>
          <h3>Betting profile</h3>
          <p className="muted small">
            The model assumes this player takes each action with these frequencies. Facing
            fold/call/raise values are normalized. A profile is only an assumption, never GTO.
          </p>
        </div>
      </div>

      <div className="policy-controls">
        <label className="field">
          <span className="field-label">{seat.label}&apos;s profile</span>
          <select
            className="select"
            data-control-id="policy.profile"
            value={seat.profileId}
            onChange={(event) => onProfileChange(seat.id, event.target.value)}
          >
            {Object.values(state.profiles).map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field trust-field">
          <span className="field-label">
            Trust the model (
            <span data-output-id="policy.trust-readout">{pct(state.trust, 0)}</span>)
          </span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(state.trust * 100)}
            aria-label="Model trust"
            aria-controls="policy-response-chart"
            data-control-id="policy.trust"
            onChange={(event) => onTrust(Number(event.target.value) / 100)}
          />
          <span className="muted small">
            0 keeps the prior; 100 fully applies the profile likelihoods.
          </span>
        </label>
      </div>

      <div
        className="policy-response-chart"
        id="policy-response-chart"
        data-output-id="policy.response-chart"
        aria-label={`Profile response at ${pct(state.trust, 0)} trust`}
      >
        <div className="policy-response-grid">
          <span />
          {FIELDS.map(({ field, label }) => (
            <span key={field} className="policy-response-head">
              {label}
            </span>
          ))}
          {BUCKETS.map((bucket) => (
            <Fragment key={bucket}>
              <span className="policy-response-row-label">{BUCKET_SHORT[bucket]}</span>
              {FIELDS.map(({ field, label }) => {
                const frequency = frequencyOf(bucket, field);
                const retained = 1 - state.trust + state.trust * frequency;
                const title = `${BUCKET_SHORT[bucket]} ${label}: ${pct(
                  frequency,
                  0,
                )} frequency; retains ${pct(retained, 0)} of the weight at ${pct(
                  state.trust,
                  0,
                )} trust`;
                return (
                  <span
                    key={field}
                    className="policy-bar"
                    role="img"
                    aria-label={title}
                    title={title}
                    data-bucket={bucket}
                    data-field={field}
                    data-frequency={frequency.toFixed(3)}
                    data-retained={retained.toFixed(3)}
                  >
                    <span
                      className="policy-bar-fill"
                      style={{
                        width: `${(frequency * 100).toFixed(2)}%`,
                        background: compositionColor(bucket),
                      }}
                    />
                    <span
                      className="policy-bar-retained"
                      style={{ left: `${(retained * 100).toFixed(2)}%` }}
                    />
                  </span>
                );
              })}
            </Fragment>
          ))}
        </div>
        <p className="muted small">
          Bars = profile frequency. Marker = weight retained at {pct(state.trust, 0)} trust (1 −
          trust + trust × frequency). In-hand blocker and draw adjustments are not shown.
        </p>
      </div>

      <table className="policy-table">
        <thead>
          <tr>
            <th>Hand bucket</th>
            <th>Bet if checked to</th>
            <th>Fold facing bet</th>
            <th>Call facing bet</th>
            <th>Raise facing bet</th>
          </tr>
        </thead>
        <tbody>
          {BUCKETS.map((bucket) => (
            <tr key={bucket}>
              <td>{BUCKET_SHORT[bucket]}</td>
              <td>{field(bucket, 'bet', profile.betFreq[bucket])}</td>
              <td>{field(bucket, 'fold', profile.facingFreq[bucket].fold)}</td>
              <td>{field(bucket, 'call', profile.facingFreq[bucket].call)}</td>
              <td>{field(bucket, 'raise', profile.facingFreq[bucket].raise)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small" data-output-id="policy.description">
        {profile.description} Size mixes use built-in defaults in this version.
      </p>
    </div>
  );
}
