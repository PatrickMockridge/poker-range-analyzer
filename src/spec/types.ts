/**
 * Types for the executable specification registry.
 *
 * Design: the registry is TypeScript so the audit can import it and the compiler checks the
 * shapes. Nothing here runs in the app; `src/spec` is test-only and tree-shaken from the bundle.
 */

export type SpecCalculus = 'lambda' | 'sim' | 'pi' | 'ui' | 'meta';

/** Where a clause is witnessed: a file plus a literal the audit must find inside it. */
export interface TestLocator {
  readonly file: string;
  readonly contains: string;
}

export interface SpecClause {
  readonly id: string;
  readonly calculus: SpecCalculus;
  readonly title: string;
  readonly statement: string;
  readonly invariants: readonly string[];
  readonly tests: readonly TestLocator[];
}

export type ControlKind =
  | 'button'
  | 'slider'
  | 'select'
  | 'number'
  | 'text'
  | 'checkbox'
  | 'link'
  | 'card-picker'
  | 'range-grid'
  | 'display'
  | 'output';

export type ControlSurface = 'shared' | 'analyzer' | 'variant' | 'simulator';

/**
 * One control or output family.
 *
 * Design: a family is a stable id shared by every rendered instance (169 grid cells, 52 cards,
 * 16 frequency sliders). `projection` names the state read, `dispatches` names the domain
 * actions, and `localState` names a declared local cell. `tests` is the executable witness.
 */
export interface ControlSpec {
  readonly id: string;
  readonly kind: ControlKind;
  readonly surface: ControlSurface;
  readonly components: readonly string[];
  readonly selector: string;
  readonly multiplicity?: string;
  readonly projection: string;
  readonly dispatches: readonly string[];
  readonly localState?: string;
  /** Non-state effect invoked imperatively (clipboard, download, worker cancel, link). */
  readonly command?: string;
  /** User job answered by this control family (`U-PURPOSE`). */
  readonly purpose?: string;
  /** When the family is rendered and when it is available. */
  readonly visibility?: string;
  /** Why this family is not redundant with another family. */
  readonly justification?: string;
  /** Sliders only: registered ids that must visibly change when this control moves. */
  readonly response?: readonly string[];
  readonly clauses: readonly string[];
  readonly tests: readonly TestLocator[];
}

export interface ControlIntent {
  readonly purpose: string;
  readonly visibility: string;
  readonly justification: string;
}

/** A non-reducer local cell declared by `U-LOCAL`. */
export interface LocalCellSpec {
  readonly id: string;
  readonly file: string;
  readonly cell: string;
  readonly kind: 'state' | 'ref';
  readonly reset: string;
  readonly purpose: string;
  readonly tests: readonly TestLocator[];
}

/** A hook or scheduler that dispatches actions without rendering a control. */
export interface InternalProcess {
  readonly id: string;
  readonly dispatches: readonly string[];
  readonly tests: readonly TestLocator[];
}

/** A component that exists but is unreachable from the live tree; audited, not documented. */
export interface LegacyUnused {
  readonly file: string;
  readonly reason: string;
}
