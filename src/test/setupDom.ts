import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

/**
 * Minimal worker stub so components that warm the equity pool do not touch a real Worker.
 * Tests that exercise the protocol inject their own fake workers instead.
 */
class StubWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  postMessage(): void {}
  terminate(): void {}
}

Object.defineProperty(globalThis, 'Worker', {
  value: StubWorker,
  configurable: true,
  writable: true,
});

Object.defineProperty(navigator, 'clipboard', {
  value: { writeText: vi.fn(async () => undefined) },
  configurable: true,
});

if (!window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    value: () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }),
    configurable: true,
  });
}

if (!('ResizeObserver' in globalThis)) {
  Object.defineProperty(globalThis, 'ResizeObserver', {
    value: class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    },
    configurable: true,
  });
}

window.confirm = () => true;
