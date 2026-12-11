import { BUCKET, type Bucket } from '../../engine/belief/buckets';
import type { PolicyProfile } from '../../engine/belief/policy';
import { pct } from '../../lib/format';
import type { AnalyzerSeatState, AnalyzerState } from '../../state/analyzerReducer';

const BUCKETS: Bucket[] = [BUCKET.VALUE, BUCKET.MEDIUM, BUCKET.DRAW, BUCKET.AIR];
const BUCKET_SHORT = ['Value', 'Medium', 'Draw', 'Air'];

/**
 * Betting-profile editor: profile choice, trust, and sixteen frequency sliders.
 *
 * Design: a pure projection of the selected profile. Frequency edits clamp and normalize in
 * the reducer (`L-PROFILE`); trust is an analyzer UI value (`L-UI`).
 *
 * @spec U-CONTROL, U-DISPATCH, L-PROFILE, L-UI
 * @control policy.profile, policy.trust, policy.frequency, policy.trust-readout,
 * policy.description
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
  const field = (bucket: Bucket, name: 'bet' | 'fold' | 'call' | 'raise', value: number) => (
    <label className="frequency">
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={Math.round(value * 100)}
        aria-label={`${BUCKET_SHORT[bucket]} ${name} frequency`}
        data-control-id="policy.frequency"
        data-bucket={bucket}
        data-field={name}
        onChange={(event) =>
          onProfileField(profile.id, bucket, name, Number(event.target.value) / 100)
        }
      />
      <span>{pct(value, 0)}</span>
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
            data-control-id="policy.trust"
            onChange={(event) => onTrust(Number(event.target.value) / 100)}
          />
          <span className="muted small">
            0 keeps the prior; 100 fully applies the profile likelihoods.
          </span>
        </label>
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
