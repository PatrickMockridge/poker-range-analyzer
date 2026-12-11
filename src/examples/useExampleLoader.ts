import { useCallback, useEffect, useRef, useState, type Dispatch } from 'react';
import type { AnalyzerAction } from '../state/analyzerReducer';
import { scenarioById } from './index';
import {
  compileScenario,
  exampleHref,
  parseExampleId,
  parsePresentationOverrides,
} from './scenario';
import type { PresentationOverrides } from './scenario';

export interface ExampleLoader {
  error: string | null;
  load: (id: string) => boolean;
  dismiss: () => void;
}

/**
 * Load a bundled book scenario from `?example=<id>`, or from the header picker.
 *
 * Design: only known ids are accepted; the compiled state is dispatched as one `LOAD_SCENARIO`
 * action, exactly once on mount from the URL, and the URL changes only on explicit loads.
 *
 * @spec L-LOAD, P-REIFY
 */
export function useExampleLoader(dispatch: Dispatch<AnalyzerAction>): ExampleLoader {
  const [error, setError] = useState<string | null>(null);
  const initialised = useRef(false);

  const load = useCallback(
    (id: string, overrides: PresentationOverrides = {}, updateUrl = true): boolean => {
      const definition = scenarioById(id);
      if (!definition) {
        setError(`Unknown example "${id}". Open the book to choose a hand.`);
        return false;
      }
      const result = compileScenario(definition);
      if (!result.state) {
        setError(
          result.errors.length > 0
            ? `This example could not be loaded: ${result.errors[0]}`
            : 'This example could not be loaded.',
        );
        return false;
      }
      if (overrides.tab) result.state.ui.tab = overrides.tab;
      if (overrides.setupOpen !== undefined) result.state.setupOpen = overrides.setupOpen;
      dispatch({ type: 'LOAD_SCENARIO', scenarioId: definition.id, state: result.state });
      setError(null);
      if (updateUrl && typeof window !== 'undefined') {
        try {
          window.history.replaceState(null, '', exampleHref(id));
        } catch {
          // A blocked history update must not prevent the scenario from loading.
        }
      }
      return true;
    },
    [dispatch],
  );

  useEffect(() => {
    if (initialised.current || typeof window === 'undefined') return;
    initialised.current = true;
    const id = parseExampleId(window.location.search);
    if (!id) return;
    load(id, parsePresentationOverrides(window.location.search), false);
  }, [load]);

  const dismiss = useCallback(() => setError(null), []);

  return { error, load, dismiss };
}
