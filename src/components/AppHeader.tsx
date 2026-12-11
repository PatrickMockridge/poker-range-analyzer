import type { Precision } from '../state/analyzerReducer';
import { SCENARIOS } from '../examples';

export type AppMode = 'analyzer' | 'simulator';

export interface AppHeaderProps {
  subtitle: string;
  badges: string[];
  precision: Precision;
  onPrecision: (precision: Precision) => void;
  mode?: AppMode;
  onMode?: (mode: AppMode) => void;
  showExamples?: boolean;
  loadedExample: string | null;
  onLoadExample: (id: string) => void;
  exampleError: string | null;
  onDismissExampleError: () => void;
}

export function AppHeader({
  subtitle,
  badges,
  precision,
  onPrecision,
  mode = 'analyzer',
  onMode,
  showExamples = true,
  loadedExample,
  onLoadExample,
  exampleError,
  onDismissExampleError,
}: AppHeaderProps) {
  const knownExample = SCENARIOS.some((scenario) => scenario.id === loadedExample);
  return (
    <>
      <header className="app-header">
        <div>
          <h1>Poker Range Analyzer</h1>
          <p className="muted">{subtitle}</p>
        </div>
        <div className="header-status">
          {onMode && (
            <div className="mode-nav" role="group" aria-label="App mode">
              <button
                type="button"
                className={`header-link${mode === 'analyzer' ? ' active' : ''}`}
                aria-pressed={mode === 'analyzer'}
                onClick={() => onMode('analyzer')}
              >
                Analyzer
              </button>
              <button
                type="button"
                className={`header-link${mode === 'simulator' ? ' active' : ''}`}
                aria-pressed={mode === 'simulator'}
                onClick={() => onMode('simulator')}
              >
                Simulator
              </button>
            </div>
          )}
          {badges.map((badge) => (
            <span className="badge" key={badge}>
              {badge}
            </span>
          ))}
          {showExamples && (
            <select
              className="select compact examples-select"
              value={knownExample ? (loadedExample ?? '') : ''}
              aria-label="Book examples"
              onChange={(event) => {
                if (event.target.value) onLoadExample(event.target.value);
              }}
            >
              <option value="">Load example…</option>
              {SCENARIOS.map((scenario) => (
                <option value={scenario.id} key={scenario.id}>
                  {scenario.title}
                </option>
              ))}
            </select>
          )}
          <select
            className="select compact"
            value={precision}
            aria-label="Simulation precision"
            onChange={(event) => onPrecision(event.target.value as Precision)}
          >
            <option value="fast">Fast</option>
            <option value="standard">Standard</option>
            <option value="precise">Precise</option>
          </select>
          <a
            className="header-link"
            href={`${import.meta.env.BASE_URL}book/`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open the strategy book in a new tab"
          >
            Book
          </a>
        </div>
      </header>
      {exampleError && (
        <div className="notice error example-notice" role="alert">
          <span>{exampleError}</span>
          <button
            type="button"
            className="link-button"
            onClick={onDismissExampleError}
            aria-label="Dismiss example error"
          >
            Dismiss
          </button>
        </div>
      )}
    </>
  );
}
