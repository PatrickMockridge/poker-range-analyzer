import {
  VariantEquityError,
  type VariantEquityConfig,
  type VariantEquityResult,
  type VariantPlayerEquity,
} from '../equity/variantEquity';
import type { WasmCore } from '../../wasm/core';

type WasmSession = InstanceType<WasmCore['WasmVariantEquitySession']>;

type VariantErrorCode = VariantEquityError['code'];

function toVariantError(error: unknown): never {
  const text =
    typeof error === 'string' ? error : error instanceof Error ? error.message : String(error);
  const [code, message] = text.split('|');
  throw new VariantEquityError(message || text, (code || 'INVALID_PLAYERS') as VariantErrorCode);
}

export class WasmVariantEquityEngine {
  readonly target: number;
  readonly totalPot: number;
  readonly playerIds: number[];
  readonly labels: string[];
  readonly variant: VariantEquityConfig['variant'];
  readonly hiLo: boolean;

  private readonly session: WasmSession;
  private readonly layerCount: number;
  private readonly seed: number;
  private disposed = false;

  constructor(config: VariantEquityConfig, core: WasmCore) {
    const omaha = config.variant === 'omaha-hilo';
    const holeSize = omaha ? 4 : 5;
    const players = config.players;
    const count = players.length;
    this.layerCount = config.potLayers.length;
    this.playerIds = players.map((player) => player.id);
    this.labels = players.map((player) => player.label);
    this.variant = config.variant;
    this.hiLo = omaha;
    this.seed = config.seed >>> 0;

    const ids = new Set<number>();
    for (const player of players) {
      if (ids.has(player.id)) {
        throw new VariantEquityError(`Duplicate player id ${player.id}`, 'INVALID_PLAYERS');
      }
      ids.add(player.id);
      if (player.belief && player.belief.holeSize !== holeSize) {
        throw new VariantEquityError(
          `Player ${player.id} belief has ${player.belief.holeSize} cards; expected ${holeSize}`,
          'INVALID_BELIEF',
        );
      }
    }

    const folded = new Uint8Array(count);
    const hasBelief = new Uint8Array(count);
    const fixed = new Int8Array(count * holeSize).fill(-1);
    const beliefOffsets = new Uint32Array(count + 1);
    const comboIds: number[] = [];
    const weights: number[] = [];

    players.forEach((player, index) => {
      if (player.folded) folded[index] = 1;
      if (player.belief) {
        hasBelief[index] = 1;
        for (let entry = 0; entry < player.belief.comboIds.length; entry++) {
          comboIds.push(player.belief.comboIds[entry]);
          weights.push(player.belief.weights[entry]);
        }
      }
      if (player.fixedHand) {
        for (let slot = 0; slot < holeSize; slot++) {
          fixed[index * holeSize + slot] = player.fixedHand[slot] ?? -1;
        }
      }
      beliefOffsets[index + 1] = comboIds.length;
    });

    const indexById = new Map(players.map((player, index) => [player.id, index]));
    const layerAmounts = new Float64Array(config.potLayers.length);
    const layerOffsets = new Uint32Array(config.potLayers.length + 1);
    const layerPlayers: number[] = [];
    config.potLayers.forEach((layer, index) => {
      layerAmounts[index] = layer.amount;
      layerOffsets[index] = layerPlayers.length;
      for (const id of layer.eligiblePlayerIds) {
        const playerIndex = indexById.get(id);
        if (playerIndex === undefined) {
          throw new VariantEquityError(`Unknown player id ${id} in a pot layer`, 'INVALID_LAYER');
        }
        if (players[playerIndex].folded) {
          throw new VariantEquityError(
            `Folded player ${id} cannot be eligible for a layer`,
            'INVALID_LAYER',
          );
        }
        layerPlayers.push(playerIndex);
      }
    });
    layerOffsets[config.potLayers.length] = layerPlayers.length;

    try {
      this.session = new core.WasmVariantEquitySession(
        omaha,
        holeSize,
        beliefOffsets,
        Uint32Array.from(comboIds),
        Float32Array.from(weights),
        fixed,
        folded,
        hasBelief,
        Uint8Array.from(config.board),
        Uint8Array.from(config.deadCards ?? []),
        layerAmounts,
        layerOffsets,
        Uint32Array.from(layerPlayers),
        Math.max(1, Math.floor(config.trials)),
        this.seed,
      );
    } catch (error) {
      toVariantError(error);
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

  get attempts(): number {
    return this.session.accepted();
  }

  get failedTrials(): number {
    return this.session.failed();
  }

  step(maxAttempts: number): void {
    try {
      this.session.step(maxAttempts);
    } catch (error) {
      toVariantError(error);
    }
  }

  snapshot(): VariantPlayerEquity[] {
    const equities = this.session.snapshot();
    return this.playerIds.map((id, index) => ({
      id,
      label: this.labels[index],
      equity: equities[index] ?? 0,
      chipsEv: 0,
      win: 0,
      tie: 0,
      ci95: 0,
      highEquity: 0,
      lowEquity: 0,
      scoop: 0,
      quartered: 0,
      byLayer: [],
    }));
  }

  result(): VariantEquityResult {
    let packet: Float64Array;
    try {
      packet = this.session.finish();
    } catch (error) {
      toVariantError(error);
    }
    const stride = 9 + this.layerCount;
    const players: VariantPlayerEquity[] = this.playerIds.map((id, index) => {
      const offset = index * stride;
      const byLayer: number[] = [];
      for (let layer = 0; layer < this.layerCount; layer++) {
        byLayer.push(packet[offset + 9 + layer]);
      }
      return {
        id,
        label: this.labels[index],
        equity: packet[offset],
        chipsEv: packet[offset + 1],
        win: packet[offset + 2],
        tie: packet[offset + 3],
        ci95: packet[offset + 4],
        highEquity: packet[offset + 5],
        lowEquity: packet[offset + 6],
        scoop: packet[offset + 7],
        quartered: packet[offset + 8],
        byLayer,
      };
    });
    const notes: string[] = [];
    if (this.hiLo) {
      notes.push('Hi-lo equities include high and low halves and quartering.');
    }
    notes.push('Monte Carlo estimate; the 95% interval is shown per player.');
    const result: VariantEquityResult = {
      variant: this.variant,
      players,
      totalPot: this.totalPot,
      trials: this.accepted,
      seed: this.seed,
      hiLo: this.hiLo,
      notes,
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
