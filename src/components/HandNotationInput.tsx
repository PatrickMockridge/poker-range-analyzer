import { useState } from 'react';
import { formatRange, parseRange, type ParseError } from '../engine/notation';
import type { RangeWeights } from '../engine/range';

/**
 * Hand-notation editor with import, merge, and clipboard export.
 *
 * Design: text, parse errors, merge, and status are draft cells; a successful import emits one
 * `SET_STARTING_RANGE`. The component never parses in the reducer.
 *
 * @spec U-CONTROL, U-DISPATCH, U-LOCAL
 * @control notation.text, notation.import, notation.copy, notation.merge, notation.status,
 * notation.errors
 */
export function HandNotationInput({
  weights,
  onImport,
}: {
  weights: RangeWeights;
  onImport: (weights: RangeWeights) => void;
}) {
  const [text, setText] = useState(() => formatRange(weights));
  const [errors, setErrors] = useState<ParseError[]>([]);
  const [merge, setMerge] = useState(false);
  const [status, setStatus] = useState('');

  const importRange = (): void => {
    const result = parseRange(text, { mode: merge ? 'merge' : 'replace', base: weights });
    setErrors(result.errors);
    if (result.errors.length === 0) {
      onImport(result.weights);
      setText(formatRange(result.weights));
      setStatus('Imported');
    } else {
      setStatus('');
    }
  };

  const copy = async (): Promise<void> => {
    const notation = formatRange(weights);
    setText(notation);
    try {
      await navigator.clipboard.writeText(notation);
      setStatus('Copied to clipboard');
    } catch {
      setStatus('Copy the text below');
    }
  };

  return (
    <div className="notation">
      <label className="field-label" htmlFor="notation-input">
        Hand notation
      </label>
      <textarea
        id="notation-input"
        className="notation-input"
        value={text}
        rows={3}
        spellCheck={false}
        data-control-id="notation.text"
        onChange={(event) => setText(event.target.value)}
        placeholder="e.g. 22+, A2s+, KTo+, A5s-A2s:50"
      />
      <div className="notation-actions">
        <button
          type="button"
          className="button small"
          data-control-id="notation.import"
          onClick={importRange}
        >
          Import
        </button>
        <button
          type="button"
          className="button ghost small"
          data-control-id="notation.copy"
          onClick={copy}
        >
          Export / copy
        </button>
        <label className="check">
          <input
            type="checkbox"
            checked={merge}
            data-control-id="notation.merge"
            onChange={(event) => setMerge(event.target.checked)}
          />
          Merge
        </label>
        {status && (
          <span className="muted small" data-output-id="notation.status">
            {status}
          </span>
        )}
      </div>
      {errors.length > 0 && (
        <ul className="error-list" data-output-id="notation.errors">
          {errors.map((error) => (
            <li key={`${error.token}-${error.offset}`}>
              Token {error.token + 1} (“{error.text}”): {error.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
