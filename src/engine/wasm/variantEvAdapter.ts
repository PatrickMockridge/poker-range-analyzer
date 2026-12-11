import { BUCKET } from '../belief/buckets';
import { DEFAULT_PROFILES, defaultProfile, type PolicyProfile } from '../belief/policy';
import {
  VariantEvError,
  type VariantCandidateKind,
  type VariantCandidateResult,
  type VariantEvConfig,
  type VariantEvReport,
} from '../ev/variantCandidateEv';
import type { WasmCore } from '../../wasm/core';

type WasmSession = InstanceType<WasmCore['WasmVariantEvSession']>;
type VariantEvCode = VariantEvError['code'];

const KIND: Record<VariantCandidateKind, number> = {
  fold: 0,
  check: 1,
  call: 2,
  bet: 3,
  raise: 4,
};

const BUCKETS = [BUCKET.VALUE, BUCKET.MEDIUM, BUCKET.DRAW, BUCKET.AIR];

function toVariantEvError(error: unknown): never {
  const text =
    typeof error === 'string' ? error : error instanceof Error ? error.message : String(error);
  const [code, message] = text.split('|');
  throw new VariantEvError(message || text, (code || 'INVALID_PLAYERS') as VariantEvCode);
}

export class WasmVariantEvEngine {
  readonly target: number;
  readonly totalPot: number;
  readonly hiLo: boolean;
  readonly variant: VariantEvConfig['variant'];
  readonly heroId: number;

  private readonly session: WasmSession;
  private readonly config: VariantEvConfig;
  private readonly seed: number;
  private disposed = false;

  constructor(config: VariantEvConfig, core: WasmCore) {
    this.config = config;
    this.seed = config.seed >>> 0;
    const omaha = config.variant === 'omaha-hilo';
    const holeSize = omaha ? 4 : 5;
    this.variant = config.variant;
    this.hiLo = omaha;

    const players = config.players;
    const count = players.length;
    const heroIndex = players.findIndex((player) => player.id === config.heroId);
    if (heroIndex < 0) {
      throw new VariantEvError('Hero is not in the player list', 'INVALID_PLAYERS');
    }
    this.heroId = config.heroId;

    const ids = new Set<number>();
    for (const player of players) {
      if (ids.has(player.id)) {
        throw new VariantEvError(`Duplicate player id ${player.id}`, 'INVALID_PLAYERS');
      }
      ids.add(player.id);
      if (player.belief && player.belief.holeSize !== holeSize) {
        throw new VariantEvError(
          `Player ${player.id} belief has ${player.belief.holeSize} cards; expected ${holeSize}`,
          'INVALID_BELIEF',
        );
      }
    }

    const stack = new Float64Array(count);
    const totalCommitted = new Float64Array(count);
    const committedStreet = new Float64Array(count);
    const allIn = new Uint8Array(count);
    const folded = new Uint8Array(count);
    const hasBelief = new Uint8Array(count);
    const fixed = new Int8Array(count * holeSize).fill(-1);
    const beliefOffsets = new Uint32Array(count + 1);
    const comboIds: number[] = [];
    const weights: number[] = [];
    const profileIndex = new Uint16Array(count);

    const profileIndexById = new Map<string, number>();
    const profiles: number[] = [];
    const profileMap = config.profiles ?? DEFAULT_PROFILES;
    players.forEach((player, index) => {
      const profile = profileMap.get(player.profileId) ?? defaultProfile();
      let profileOffset = profileIndexById.get(profile.id);
      if (profileOffset === undefined) {
        profileOffset = profiles.length / 12;
        profileIndexById.set(profile.id, profileOffset);
        profiles.push(...flattenProfile(profile));
      }
      profileIndex[index] = profileOffset;

      stack[index] = player.stack;
      totalCommitted[index] = player.totalCommitted;
      committedStreet[index] = player.committedStreet;
      if (player.allIn) allIn[index] = 1;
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

    const kinds = new Uint8Array(config.candidates.length);
    const amounts = new Float64Array(config.candidates.length);
    const raiseTos = new Float64Array(config.candidates.length);
    config.candidates.forEach((candidate, index) => {
      kinds[index] = KIND[candidate.kind];
      amounts[index] = candidate.amount;
      raiseTos[index] = candidate.raiseTo ?? -1;
    });

    try {
      this.session = new core.WasmVariantEvSession(
        omaha,
        heroIndex,
        stack,
        totalCommitted,
        committedStreet,
        allIn,
        folded,
        hasBelief,
        beliefOffsets,
        Uint32Array.from(comboIds),
        Float32Array.from(weights),
        fixed,
        profileIndex,
        Float64Array.from(profiles),
        Uint8Array.from(config.board),
        Uint8Array.from(config.deadCards ?? []),
        config.currentBet,
        kinds,
        amounts,
        raiseTos,
        Math.max(1, Math.floor(config.trials)),
        this.seed,
      );
    } catch (error) {
      toVariantEvError(error);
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

  get attempts(): number {
    return this.session.accepted();
  }

  step(maxAttempts: number): void {
    try {
      this.session.step(maxAttempts);
    } catch (error) {
      toVariantEvError(error);
    }
  }

  result(): VariantEvReport {
    let packet: Float64Array;
    try {
      packet = this.session.finish();
    } catch (error) {
      toVariantEvError(error);
    }
    const candidates: VariantCandidateResult[] = this.config.candidates.map((candidate, index) => {
      const offset = index * 9;
      const required = packet[offset + 6];
      return {
        id: candidate.id,
        label: candidate.label,
        kind: candidate.kind,
        ev: packet[offset],
        ci95: packet[offset + 1],
        foldEquity: packet[offset + 2],
        foldEv: packet[offset + 3],
        calledEv: packet[offset + 4],
        callProbability: packet[offset + 5],
        requiredEquity: required >= 0 ? required : undefined,
        heroHighShare: packet[offset + 7],
        heroLowShare: packet[offset + 8],
      };
    });
    const notes = ['One-street EV: no future betting and no re-raises; opponents fold or call.'];
    if (this.hiLo) notes.push('Showdown shares include Omaha high and low halves.');
    if (this.variant === 'five-card-draw') {
      notes.push('Post-draw EV only; pre-draw decisions need the draw and a second betting round.');
    }
    const report: VariantEvReport = {
      variant: this.variant,
      heroId: this.heroId,
      candidates,
      trials: this.accepted,
      seed: this.seed,
      hiLo: this.hiLo,
      notes,
    };
    this.dispose();
    return report;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.session.free();
  }
}

function flattenProfile(profile: PolicyProfile): number[] {
  const out: number[] = [];
  for (const bucket of BUCKETS) {
    const facing = profile.facingFreq[bucket];
    out.push(facing.fold, facing.call, facing.raise);
  }
  return out;
}
