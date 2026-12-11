import {
  EquityError,
  type EquityConfig,
  type EquityErrorCode,
  type EquityResult,
  type PlayerEquity,
} from '../equity';
import type { WasmCore } from '../../wasm/core';
import { CLASS_COUNT } from '../cards';

type WasmEquitySession = InstanceType<WasmCore['WasmEquitySession']>;

function toEquityError(error: unknown): never {
  const text =
    typeof error === 'string' ? error : error instanceof Error ? error.message : String(error);
  const [code, message, index] = text.split('|');
  throw new EquityError(
    (code || 'INTERNAL') as EquityErrorCode,
    message || text,
    index !== undefined && index !== '' ? Number(index) : undefined,
  );
}

/**
 * WASM-backed equivalent of `MonteCarloEngine`. The trial loop lives in Rust;
 * this adapter packs the config once and materializes the same result shape.
 */
export class WasmEquityEngine {
  readonly method = 'monte-carlo' as const;
  readonly labels: string[];
  readonly target: number;
  readonly seed: number;

  private readonly session: WasmEquitySession;
  private readonly startedAt = Date.now();
  private disposed = false;

  constructor(config: EquityConfig, core: WasmCore) {
    const count = config.players.length;
    this.labels = config.players.map((player) => player.label);
    this.seed = config.seed >>> 0;
    const weights = new Uint8Array(count * CLASS_COUNT);
    const fixed = new Int16Array(count * 2).fill(-1);
    config.players.forEach((player, index) => {
      weights.set(player.weights, index * CLASS_COUNT);
      if (player.fixedHand) {
        fixed[index * 2] = player.fixedHand[0];
        fixed[index * 2 + 1] = player.fixedHand[1];
      }
    });
    try {
      this.session = new core.WasmEquitySession(
        weights,
        fixed,
        Uint8Array.from(config.board),
        Math.max(1, Math.floor(config.trials)),
        this.seed,
      );
    } catch (error) {
      toEquityError(error);
    }
    this.target = this.session.target();
  }

  get done(): boolean {
    return this.session.done();
  }

  get accepted(): number {
    return this.session.accepted();
  }

  get failedTrials(): number {
    return this.session.failed();
  }

  step(maxAttempts: number): void {
    try {
      this.session.step(maxAttempts);
    } catch (error) {
      toEquityError(error);
    }
  }

  snapshot(): PlayerEquity[] {
    const equities = this.session.snapshot();
    return this.labels.map((label, index) => ({
      label,
      equity: equities[index] ?? 0,
      win: 0,
      tie: 0,
      ci95: 0,
    }));
  }

  result(): EquityResult {
    let packet: Float64Array;
    try {
      packet = this.session.finish();
    } catch (error) {
      toEquityError(error);
    }
    const players: PlayerEquity[] = this.labels.map((label, index) => ({
      label,
      equity: packet[index * 4],
      win: packet[index * 4 + 1],
      tie: packet[index * 4 + 2],
      ci95: packet[index * 4 + 3],
    }));
    const sum = players.reduce((acc, player) => acc + player.equity, 0);
    const warnings: string[] = [];
    if (this.accepted > 0 && Math.abs(sum - 1) > 1e-6) {
      warnings.push(`Equities sum to ${sum.toFixed(9)} instead of 1`);
    }
    const result: EquityResult = {
      method: 'monte-carlo',
      trials: this.accepted,
      elapsedMs: Date.now() - this.startedAt,
      seed: this.seed,
      players,
      warnings,
    };
    this.dispose();
    return result;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.session.free();
  }
}
