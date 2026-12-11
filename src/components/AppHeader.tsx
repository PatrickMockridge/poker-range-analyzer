import type { Precision } from '../state/analyzerReducer';
import { SCENARIOS, isDrillScenario } from '../examples';
import { bookHrefFor } from '../examples/bookChapters';
import { ThemeMenu } from './ThemeMenu';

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

/**
 * Shared header: mode navigation, book examples, precision, badges, and the book link.
 *
 * Design: the header is a pure projection of props and emits callback events only; it owns no
 * analyzer state. The mode buttons are navigation (`App.mode`), the examples and precision
 * selectors dispatch analyzer actions through their callbacks.
 *
 * @spec U-CONTROL, U-DISPATCH, U-LOCAL
 * @control app.mode, app.example-select, app.example-book, app.precision, app.book-link,
 * app.badges, app.example-error, app.example-error.dismiss
 */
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
  const worked = SCENARIOS.filter((scenario) => !isDrillScenario(scenario.id));
  const drills = SCENARIOS.filter((scenario) => isDrillScenario(scenario.id));
  const bookHref = knownExample ? bookHrefFor(loadedExample) : null;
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
                data-control-id="app.mode"
                onClick={() => onMode('analyzer')}
              >
                Analyzer
              </button>
              <button
                type="button"
                className={`header-link${mode === 'simulator' ? ' active' : ''}`}
                aria-pressed={mode === 'simulator'}
                data-control-id="app.mode"
                onClick={() => onMode('simulator')}
              >
                Simulator
              </button>
            </div>
          )}
          {badges.map((badge) => (
            <span className="badge" data-output-id="app.badges" key={badge}>
              {badge}
            </span>
          ))}
          {showExamples && (
            <select
              className="select compact examples-select"
              value={knownExample ? (loadedExample ?? '') : ''}
              aria-label="Book examples"
              data-control-id="app.example-select"
              onChange={(event) => {
                if (event.target.value) onLoadExample(event.target.value);
              }}
            >
              <option value="">Load example…</option>
              <optgroup label="Worked examples">
                {worked.map((scenario) => (
                  <option value={scenario.id} key={scenario.id}>
                    {scenario.title}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Drills">
                {drills.map((scenario) => (
                  <option value={scenario.id} key={scenario.id}>
                    {scenario.title}
                  </option>
                ))}
              </optgroup>
            </select>
          )}
          {showExamples && bookHref && (
            <a
              className="header-link example-book-link"
              href={bookHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open this example's chapter in the strategy book"
              data-control-id="app.example-book"
            >
              Open in book ↗
            </a>
          )}
          <select
            className="select compact"
            value={precision}
            aria-label="Simulation precision"
            data-control-id="app.precision"
            onChange={(event) => onPrecision(event.target.value as Precision)}
          >
            <option value="fast">Fast</option>
            <option value="standard">Standard</option>
            <option value="precise">Precise</option>
          </select>
          <ThemeMenu />
          <a
            className="header-link"
            href={`${import.meta.env.BASE_URL}book/`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open the strategy book in a new tab"
            data-control-id="app.book-link"
          >
            Book
          </a>
        </div>
      </header>
      {exampleError && (
        <div
          className="notice error example-notice"
          role="alert"
          data-output-id="app.example-error"
        >
          <span>{exampleError}</span>
          <button
            type="button"
            className="link-button"
            data-control-id="app.example-error.dismiss"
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
