import type { LocalCellSpec, TestLocator } from './types';

function testFor(owner: string): string {
  if (owner === 'App' || owner === 'VariantApp') return 'src/App.integration.test.tsx';
  if (owner === 'useEquityWorker') return 'src/hooks/useEquityWorker.test.tsx';
  if (owner === 'useExampleLoader') return 'src/examples/useExampleLoader.test.tsx';
  const directories: Record<string, string> = {
    CardPicker: 'src/components',
    AppHeader: 'src/components',
    ThemeMenu: 'src/components',
    HeroHandPicker: 'src/components',
    RangeGrid: 'src/components',
    HandNotationInput: 'src/components',
    SpotControls: 'src/components/analyzer',
    RangeInspector: 'src/components/analyzer',
    VariantInspector: 'src/components/analyzer',
    Inspector: 'src/components/analyzer',
    ActionEntry: 'src/components/analyzer',
    VariantActionEntry: 'src/components/analyzer',
    VariantRangePanel: 'src/components/analyzer',
    SimDrawPicker: 'src/components/sim',
    SimHeroControls: 'src/components/sim',
    SimSetupPanel: 'src/components/sim',
    SimulatorApp: 'src/components/sim',
  };
  const directory = directories[owner] ?? 'src/components';
  return `${directory}/${owner}.test.tsx`;
}

function locator(owner: string): TestLocator {
  return { file: testFor(owner), contains: '' };
}

function state(
  owner: string,
  file: string,
  cell: string,
  reset: string,
  purpose: string,
): LocalCellSpec {
  return {
    id: `${owner}.${cell}`,
    file,
    cell,
    kind: 'state',
    reset,
    purpose,
    tests: [locator(owner)],
  };
}

function ref(
  owner: string,
  file: string,
  cell: string,
  reset: string,
  purpose: string,
): LocalCellSpec {
  return {
    id: `${owner}.${cell}`,
    file,
    cell,
    kind: 'ref',
    reset,
    purpose,
    tests: [locator(owner)],
  };
}

/**
 * Every non-reducer local cell in the live application.
 *
 * Design: drafts, transient errors, navigation, and imperative DOM refs are the only local
 * state allowed (`U-LOCAL`). Domain data lives in the analyzer, simulator, or job reducers.
 * The traceability audit compares this list with every `useState`/`useRef` declaration in the
 * live source in both directions.
 */
export const LOCAL_CELLS: readonly LocalCellSpec[] = [
  state(
    'App',
    'src/App.tsx',
    'mode',
    'Initialized from the URL; changed by mode navigation.',
    'Which app shell (analyzer or simulator) is rendered.',
  ),
  state(
    'App',
    'src/App.tsx',
    'review',
    'Cleared when an example loads; replaced by a new review.',
    'The simulated hand being reviewed, if any.',
  ),
  ref(
    'App',
    'src/App.tsx',
    'coverageKeyRef',
    'Never reset; updated when a coverage request is issued.',
    'Deduplicates the coverage effect so the same signature launches one job.',
  ),
  state(
    'AppHeader',
    'src/components/AppHeader.tsx',
    'seedError',
    'Cleared on a valid seed; set on an invalid seed.',
    'Validation message for the seed input.',
  ),
  state(
    'CardPicker',
    'src/components/CardPicker.tsx',
    'open',
    'Closed on pick, Escape, outside pointer, or host remount.',
    'Whether the 52-card popover is open.',
  ),
  ref(
    'CardPicker',
    'src/components/CardPicker.tsx',
    'rootRef',
    'Assigned by the mounted root element.',
    'Click-outside containment for the popover.',
  ),
  ref(
    'CardPicker',
    'src/components/CardPicker.tsx',
    'triggerRef',
    'Assigned by the mounted trigger button.',
    'Returns focus to the trigger on close.',
  ),
  ref(
    'CardPicker',
    'src/components/CardPicker.tsx',
    'dialogRef',
    'Assigned by the mounted dialog.',
    'Initial focus and arrow-key traversal of the card grid.',
  ),
  state(
    'ThemeMenu',
    'src/components/ThemeMenu.tsx',
    'open',
    'Closed on select, Escape, or outside pointer.',
    'Whether the appearance menu is open.',
  ),
  state(
    'ThemeMenu',
    'src/components/ThemeMenu.tsx',
    'active',
    'Synced to the stored choice whenever the menu opens.',
    'Roving focus index inside the theme radiogroup.',
  ),
  ref(
    'ThemeMenu',
    'src/components/ThemeMenu.tsx',
    'triggerRef',
    'Assigned by the mounted trigger.',
    'Focus return target for the menu.',
  ),
  ref(
    'ThemeMenu',
    'src/components/ThemeMenu.tsx',
    'rootRef',
    'Assigned by the mounted root.',
    'Click-outside containment for the menu.',
  ),
  ref(
    'ThemeMenu',
    'src/components/ThemeMenu.tsx',
    'optionRefs',
    'Assigned by mounted option buttons.',
    'Focus movement across theme options.',
  ),
  state(
    'HeroHandPicker',
    'src/components/HeroHandPicker.tsx',
    'pending',
    'Cleared when the hand completes, slots shrink, or Unlock is clicked.',
    'Partial hole-card draft before a complete hand is committed.',
  ),
  ref(
    'RangeGrid',
    'src/components/RangeGrid.tsx',
    'painting',
    'Set on pointer down; cleared on pointer up/cancel.',
    'Whether a drag-paint gesture is active.',
  ),
  ref(
    'RangeGrid',
    'src/components/RangeGrid.tsx',
    'erasing',
    'Set on each pointer down; read during the gesture.',
    'Whether the active drag paints or erases.',
  ),
  state(
    'HandNotationInput',
    'src/components/HandNotationInput.tsx',
    'text',
    'Initialized from weights and reset on import/export.',
    'Editable notation draft.',
  ),
  state(
    'HandNotationInput',
    'src/components/HandNotationInput.tsx',
    'errors',
    'Replaced by each import parse.',
    'Parse errors for the last import attempt.',
  ),
  state(
    'HandNotationInput',
    'src/components/HandNotationInput.tsx',
    'merge',
    'User toggles the checkbox.',
    'Whether import merges with or replaces the current range.',
  ),
  state(
    'HandNotationInput',
    'src/components/HandNotationInput.tsx',
    'status',
    'Replaced by import and copy actions.',
    'Transient import/copy status message.',
  ),
  state(
    'SpotControls',
    'src/components/analyzer/SpotControls.tsx',
    'error',
    'Cleared on successful import; set on parse failure.',
    'Import validation error for the spot file.',
  ),
  state(
    'ActionEntry',
    'src/components/analyzer/ActionEntry.tsx',
    'source',
    'Reset when the anticipated street changes.',
    'Draft range source for the next action.',
  ),
  state(
    'ActionEntry',
    'src/components/analyzer/ActionEntry.tsx',
    'presetId',
    'Reset when the anticipated actor position changes.',
    'Draft chart id for a preset action range.',
  ),
  state(
    'ActionEntry',
    'src/components/analyzer/ActionEntry.tsx',
    'amount',
    'Reset after each commit and when the street changes.',
    'Draft bet amount in chips.',
  ),
  state(
    'ActionEntry',
    'src/components/analyzer/ActionEntry.tsx',
    'raiseTo',
    'Reset after each commit and when the street changes.',
    'Draft raise-to amount in chips.',
  ),
  state(
    'RangeInspector',
    'src/components/analyzer/RangeInspector.tsx',
    'selectedClassId',
    'Reset when seat, action, starting mode, grid mode, or editability changes.',
    'Selected hand class for brush preview and readout.',
  ),
  ref(
    'Inspector',
    'src/components/analyzer/Inspector.tsx',
    'tabRefs',
    'Assigned by mounted tab buttons.',
    'Roving focus origin for keyboard tab navigation.',
  ),
  state(
    'VariantActionEntry',
    'src/components/analyzer/VariantActionEntry.tsx',
    'source',
    'Reset when the anticipated street or actor changes.',
    'Draft range source for the next variant action.',
  ),
  state(
    'VariantActionEntry',
    'src/components/analyzer/VariantActionEntry.tsx',
    'presetId',
    'Initialized to the first chart for the variant.',
    'Draft chart id for a variant preset action range.',
  ),
  state(
    'VariantActionEntry',
    'src/components/analyzer/VariantActionEntry.tsx',
    'betAmount',
    'Reset when the anticipated street or actor changes and after commit.',
    'Draft bet amount for the variant entry form.',
  ),
  state(
    'VariantActionEntry',
    'src/components/analyzer/VariantActionEntry.tsx',
    'raiseAmount',
    'Reset when the anticipated street or actor changes and after commit.',
    'Draft raise-to amount for the variant entry form.',
  ),
  state(
    'VariantActionEntry',
    'src/components/analyzer/VariantActionEntry.tsx',
    'discards',
    'Reset when the anticipated street or actor changes.',
    'Draft discard selection for an exact known-hand draw.',
  ),
  state(
    'VariantActionEntry',
    'src/components/analyzer/VariantActionEntry.tsx',
    'replacements',
    'Reset when the anticipated street or actor changes.',
    'Draft replacement cards for an exact draw.',
  ),
  state(
    'VariantActionEntry',
    'src/components/analyzer/VariantActionEntry.tsx',
    'drawError',
    'Cleared on edit and reset when the street or actor changes.',
    'Validation message for an inconsistent draw record.',
  ),
  ref(
    'VariantActionEntry',
    'src/components/analyzer/VariantActionEntry.tsx',
    'actorRef',
    'Assigned by the next-actor badge.',
    'Focus target after a committed action.',
  ),
  ref(
    'VariantActionEntry',
    'src/components/analyzer/VariantActionEntry.tsx',
    'focusAfterCommit',
    'Set before commit; cleared when focus is restored.',
    'Requests focus restoration after the next render.',
  ),
  state(
    'VariantRangePanel',
    'src/components/analyzer/VariantRangePanel.tsx',
    'notation',
    'Synced to the current variant range.',
    'Editable starting-range notation draft.',
  ),
  state(
    'VariantRangePanel',
    'src/components/analyzer/VariantRangePanel.tsx',
    'manualNotation',
    'Cleared when seat, mode, or hole size changes.',
    'Editable posterior-pin notation draft.',
  ),
  state(
    'VariantRangePanel',
    'src/components/analyzer/VariantRangePanel.tsx',
    'errors',
    'Cleared or replaced by notation imports and reset on seat/mode change.',
    'Parse errors for variant notation input.',
  ),
  state(
    'VariantRangePanel',
    'src/components/analyzer/VariantRangePanel.tsx',
    'builderRanks',
    'Reset to default ranks when seat, mode, or hole size changes.',
    'Draft rank slots for the add-pattern builder.',
  ),
  state(
    'VariantRangePanel',
    'src/components/analyzer/VariantRangePanel.tsx',
    'builderShape',
    'Cleared when seat, mode, or hole size changes.',
    'Draft suit shape for the add-pattern builder.',
  ),
  state(
    'VariantRangePanel',
    'src/components/analyzer/VariantRangePanel.tsx',
    'builderError',
    'Cleared on a valid add and reset on seat/mode change.',
    'Validation message for an invalid builder pattern.',
  ),
  ref(
    'VariantInspector',
    'src/components/analyzer/VariantInspector.tsx',
    'tabRefs',
    'Assigned by mounted tab buttons.',
    'Roving focus origin for keyboard tab navigation.',
  ),
  state(
    'VariantApp',
    'src/components/analyzer/VariantApp.tsx',
    'liveMessage',
    'Replaced when a variant notice is announced.',
    'Polite live-region announcement text.',
  ),
  ref(
    'VariantApp',
    'src/components/analyzer/VariantApp.tsx',
    'lastNonceRef',
    'Updated after each nonce change is announced.',
    'Suppresses repeated variant-switch announcements.',
  ),
  ref(
    'VariantApp',
    'src/components/analyzer/VariantApp.tsx',
    'coverageKeyRef',
    'Never reset; updated when a coverage request is issued.',
    'Deduplicates the coverage effect so the same signature launches one job.',
  ),
  state(
    'SimulatorApp',
    'src/components/sim/SimulatorApp.tsx',
    'setupOpen',
    'Opened when there is no hand; toggled or closed by starting a session.',
    'Whether the simulator setup panel is open.',
  ),
  state(
    'SimHeroControls',
    'src/components/sim/SimHeroControls.tsx',
    'betAmount',
    'Reset when the pending bet action changes.',
    'Draft bet amount for the hero action controls.',
  ),
  state(
    'SimHeroControls',
    'src/components/sim/SimHeroControls.tsx',
    'raiseAmount',
    'Reset when the pending raise action changes.',
    'Draft raise-to amount for the hero action controls.',
  ),
  state(
    'SimDrawPicker',
    'src/components/sim/SimDrawPicker.tsx',
    'selected',
    'Reset when the pending draw changes.',
    'Selected discard indices for the draw picker.',
  ),
  state(
    'SimSetupPanel',
    'src/components/sim/SimSetupPanel.tsx',
    'draft',
    'Reset from the live config when the panel opens.',
    'Editable table configuration draft before Start.',
  ),
  ref(
    'SimSetupPanel',
    'src/components/sim/SimSetupPanel.tsx',
    'wasOpen',
    'Updated on each open-state change.',
    'Detects the closed-to-open transition that resets the draft.',
  ),
  state(
    'useExampleLoader',
    'src/examples/useExampleLoader.ts',
    'error',
    'Cleared on dismiss or successful load; set on failure.',
    'Last example-load error message.',
  ),
  ref(
    'useExampleLoader',
    'src/examples/useExampleLoader.ts',
    'initialised',
    'Set once on first mount.',
    'Guarantees the URL example loads only once.',
  ),
  ref(
    'useEquityWorker',
    'src/hooks/useEquityWorker.ts',
    'clientRef',
    'Created on first run; disposed on unmount.',
    'Imperative worker-pool client handle.',
  ),
];

export const LOCAL_CELL_IDS: ReadonlySet<string> = new Set(LOCAL_CELLS.map((cell) => cell.id));
