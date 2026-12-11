import { COMBO_COUNT } from '../cards';
import {
  SidePotEquityError,
  type SidePotErrorCode,
  type SidePotEquityConfig,
  type SidePotEquityResult,
  type SidePotPlayerEquity,
} from '../equity/sidePotEquity';
import type { WasmCore } from '../../wasm/core';

type WasmSession = InstanceType<WasmCore['WasmSidePotSession']>;

function toSidePotError(error: unknown): never {
  const text =
    typeof error === 'string' ? error : error instanceof Error ? error.message : String(error);
  const [code, message] = text.split('|');
  throw new SidePotEquityError((code || 'INVALID_PLAYER') as SidePotErrorCode, message || text);
}

export class WasmSidePotEngine {
  readonly method = 'monte-carlo' as const;
  readonly target: number;
  readonly totalPot: number;
  readonly playerIds: number[];
  readonly labels: string[];

  private readonly session: WasmSession;
  private readonly startedAt = Date.now();
  private readonly layerCount: number;
  private disposed = false;

  constructor(config: SidePotEquityConfig, core: WasmCore) {
    const players = config.players;
    const count = players.length;
    const ids = new Set<number>();
    for (const player of players) {
      if (ids.has(player.id)) {
        throw new SidePotEquityError('INVALID_PLAYER', 'Duplicate player id');
      }
      ids.add(player.id);
    }
    this.layerCount = config.potLayers.length;
    this.playerIds = players.map((player) => player.id);
    this.labels = players.map((player) => player.label);

    const hasBelief = new Uint8Array(count);
    const beliefs = new Float32Array(count * COMBO_COUNT);
    const fixed = new Int16Array(count * 2).fill(-1);
    players.forEach((player, index) => {
      if (player.belief) {
        hasBelief[index] = 1;
        beliefs.set(player.belief, index * COMBO_COUNT);
      }
      if (player.fixedHand) {
        fixed[index * 2] = player.fixedHand[0];
        fixed[index * 2 + 1] = player.fixedHand[1];
      }
    });

    const indexById = new Map(players.map((player, index) => [player.id, index]));
    const layerAmounts = new Float64Array(config.potLayers.length);
    const layerOffsets = new Uint32Array(config.potLayers.length + 1);
    const layerPlayers: number[] = [];
    config.potLayers.forEach((layer, index) => {
      layerAmounts[index] = layer.amount;
      layerOffsets[index] = layerPlayers.length;
      const seen = new Set<number>();
      for (const id of layer.eligiblePlayerIds) {
        const playerIndex = indexById.get(id);
        if (playerIndex === undefined) {
          throw new SidePotEquityError('INVALID_LAYER', `Layer references unknown player id ${id}`);
        }
        if (seen.has(playerIndex)) continue;
        seen.add(playerIndex);
        layerPlayers.push(playerIndex);
      }
    });
    layerOffsets[config.potLayers.length] = layerPlayers.length;

    try {
      this.session = new core.WasmSidePotSession(
        hasBelief,
        beliefs,
        fixed,
        Uint8Array.from(config.board),
        Uint8Array.from(config.deadCards ?? []),
        layerAmounts,
        layerOffsets,
        Uint32Array.from(layerPlayers),
        Math.max(1, Math.floor(config.trials)),
        config.seed >>> 0,
      );
    } catch (error) {
      toSidePotError(error);
    }
    this.target = this.session.target();
    this.totalPot = this.session.total_pot();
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
      toSidePotError(error);
    }
  }

  snapshot(): SidePotPlayerEquity[] {
    const equities = this.session.snapshot();
    return this.playerIds.map((id, index) => ({
      id,
      label: this.labels[index],
      equity: equities[index] ?? 0,
      chipsEv: 0,
      win: 0,
      tie: 0,
      ci95: 0,
      byLayer: [],
    }));
  }

  result(): SidePotEquityResult {
    let packet: Float64Array;
    try {
      packet = this.session.finish();
    } catch (error) {
      toSidePotError(error);
    }
    const stride = 5 + this.layerCount;
    const players: SidePotPlayerEquity[] = this.playerIds.map((id, index) => {
      const offset = index * stride;
      const byLayer: number[] = [];
      for (let layer = 0; layer < this.layerCount; layer++) {
        byLayer.push(packet[offset + 5 + layer]);
      }
      return {
        id,
        label: this.labels[index],
        equity: packet[offset],
        chipsEv: packet[offset + 1],
        win: packet[offset + 2],
        tie: packet[offset + 3],
        ci95: packet[offset + 4],
        byLayer,
      };
    });
    const sum = players.reduce((acc, player) => acc + player.equity, 0);
    const warnings: string[] = [];
    if (this.accepted > 0 && Math.abs(sum - 1) > 1e-6) {
      warnings.push(`Equities sum to ${sum.toFixed(9)} instead of 1`);
    }
    const result: SidePotEquityResult = {
      method: 'monte-carlo',
      trials: this.accepted,
      totalPot: this.totalPot,
      seed: configSeed(this.session),
      elapsedMs: Date.now() - this.startedAt,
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

function configSeed(session: WasmSession): number {
  return session.seed();
}
