import { useState } from 'react';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { parseSpot, serializeSpot } from '../../state/spotFormat';

/**
 * Export/import a complete analyzer spot as versioned JSON.
 *
 * Design: the file format is local and versioned; import validates before replacing state, and
 * the component owns only the transient error message.
 *
 * @spec U-CONTROL, U-DISPATCH, U-OUTPUT, L-LOAD
 * @control analyzer.spot.export, analyzer.spot.import, analyzer.spot.error
 */
export function SpotControls({
  state,
  onLoad,
}: {
  state: AnalyzerState;
  onLoad: (state: AnalyzerState) => void;
}) {
  const [error, setError] = useState<string | null>(null);

  const exportSpot = (): void => {
    const blob = new Blob([serializeSpot(state)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'poker-spot.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const importSpot = async (event: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      onLoad(parseSpot(await file.text()));
      setError(null);
    } catch (caught) {
      setError((caught as Error).message);
    }
  };

  return (
    <div className="spot-controls">
      <button
        type="button"
        className="button ghost small"
        data-control-id="analyzer.spot.export"
        onClick={exportSpot}
      >
        Export spot
      </button>
      <label className="button ghost small spot-import">
        Import spot
        <input
          type="file"
          accept="application/json,.json"
          data-control-id="analyzer.spot.import"
          onChange={(event) => void importSpot(event)}
        />
      </label>
      {error && (
        <span className="notice error small" role="alert" data-output-id="analyzer.spot.error">
          {error}
        </span>
      )}
    </div>
  );
}
