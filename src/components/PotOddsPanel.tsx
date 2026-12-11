import { evaluatePotOdds } from '../engine/potOdds';
import { pct } from '../lib/format';

export function PotOddsPanel({
  pot,
  bet,
  heroEquity,
  stale = false,
  onPot,
  onBet,
}: {
  pot: number;
  bet: number;
  heroEquity: number | null;
  stale?: boolean;
  onPot: (value: number) => void;
  onBet: (value: number) => void;
}) {
  const odds = heroEquity !== null ? evaluatePotOdds(pot, bet, heroEquity) : null;

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Pot odds</h2>
        <div className="head-actions">
          {stale && <span className="badge warn">Hero equity is stale — rerun</span>}
          <span className="muted small">Main pot only; ignores side pots and future betting</span>
        </div>
      </div>
      <div className="pot-inputs">
        <label className="field">
          <span className="field-label">Pot before villain&apos;s bet</span>
          <input
            className="input"
            type="number"
            min={0}
            step={1}
            value={pot}
            onChange={(event) => onPot(Number(event.target.value))}
          />
        </label>
        <label className="field">
          <span className="field-label">Villain bet / hero call</span>
          <input
            className="input"
            type="number"
            min={0}
            step={1}
            value={bet}
            onChange={(event) => onBet(Number(event.target.value))}
          />
        </label>
      </div>
      {odds ? (
        <div className="pot-results">
          <div className="stat-grid">
            <div className="stat">
              <span className="stat-label">Required equity</span>
              <span className="stat-value">{pct(odds.requiredEquity)}</span>
            </div>
            <div className="stat">
              <span className="stat-label">Hero equity</span>
              <span className="stat-value">{pct(odds.equity)}</span>
            </div>
            <div className="stat">
              <span className="stat-label">Margin</span>
              <span className="stat-value">
                {odds.margin >= 0 ? '+' : ''}
                {(odds.margin * 100).toFixed(1)}pp
              </span>
            </div>
            <div className="stat">
              <span className="stat-label">EV of call</span>
              <span className="stat-value">{odds.evCall.toFixed(1)}</span>
            </div>
          </div>
          <span className={`verdict ${odds.verdict}`}>{odds.verdict.toUpperCase()}</span>
        </div>
      ) : (
        <p className="muted small">
          Run an equity calculation to compare hero equity with the price.
        </p>
      )}
    </section>
  );
}
