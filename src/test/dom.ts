import { within } from '@testing-library/react';

/**
 * Query helpers for the spec control/output attributes.
 *
 * Design: tests target stable family ids, not CSS classes or text, so markup changes do not
 * silently weaken control coverage.
 */
export function control(id: string, root: ParentNode = document): HTMLElement {
  const element = root.querySelector<HTMLElement>(`[data-control-id="${id}"]`);
  if (!element) throw new Error(`Missing control: ${id}`);
  return element;
}

export function controls(id: string, root: ParentNode = document): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(`[data-control-id="${id}"]`));
}

export function output(id: string, root: ParentNode = document): HTMLElement {
  const element = root.querySelector<HTMLElement>(`[data-output-id="${id}"]`);
  if (!element) throw new Error(`Missing output: ${id}`);
  return element;
}

export function outputs(id: string, root: ParentNode = document): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(`[data-output-id="${id}"]`));
}

export { within };
