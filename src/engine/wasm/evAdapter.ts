import { BUCKET } from '../belief/buckets';
import { defaultProfile, type PolicyProfile } from '../belief/policy';
import { COMBO_COUNT } from '../cards';
import {
  EvError,
  type CandidateEv,
  type CandidateEvConfig,
  type CandidateEvReport,
  type CandidateKind,
  type OutcomeBreakdown,
} from '../ev/candidateEv';
import type { WasmCore } from '../../wasm/core';

type WasmSession = InstanceType<WasmCore['WasmEvSession']>;

const KIND: Record<CandidateKind, number> = {
  fold: 0,
  check: 1,
  call: 2,
  bet: 3,
  raise: 4,
};

const BUCKETS = [BUCKET.VALUE, BUCKET.MEDIUM, BUCKET.DRAW, BUCKET.AIR];

const ASSUMPTIONS = [
  'No future betting',
  'Opponents may only fold or call against a bet/raise',
  'Fold probability comes from the profile bucket, not the bet size',
  'Posterior ranges and profiles are assumptions, not GTO',
];

const WARNINGS = [
  'EV is a one-street showdown estimate; re-raises and future streets are excluded',
  'Bet size changes the pot math, but opponent fold probability is bucket-based in this version',
];

function toEvError(error: unknown): never {
  const text =
    typeof error === 'string' ? error : error instanceof Error ? error.message : String(error);
  const [code, message] = text.split('|');
  throw new EvError((code || 'INVALID_PLAYER') as EvError['code'], message || text);
}

export class WasmEvEngine {
  readonly target: number;
  readonly totalPot: number;

  private readonly session: WasmSession;
  private readonly config: CandidateEvConfig;
  private readonly startedAt = Date.now();
  private readonly seed: number;
  private disposed = false;

  constructor(config: CandidateEvConfig, core: WasmCore) {
    this.config = config;
    this.seed = config.seed >>> 0;
    const players = config.players;
    const count = players.length;
    const heroIndex = players.findIndex((player) => player.id === config.heroId);
    if (heroIndex < 0) {
      throw new EvError('INVALID_PLAYER', 'Hero is not in the player list');
    }

    const ids = new Set<number>();
    for (const player of players) {
      if (ids.has(player.id)) throw new EvError('INVALID_PLAYER', 'Duplicate player id');
      ids.add(player.id);
    }

    const stack = new Float64Array(count);
    const totalCommitted = new Float64Array(count);
    const committedStreet = new Float64Array(count);
    const allIn = new Uint8Array(count);
    const folded = new Uint8Array(count);
    const hasBelief = new Uint8Array(count);
    const beliefs = new Float32Array(count * COMBO_COUNT);
    const fixed = new Int16Array(count * 2).fill(-1);
    const profileIndex = new Uint16Array(count);

    const profileIndexById = new Map<string, number>();
    const profiles: number[] = [];
    players.forEach((player, index) => {
      const profile = config.profiles.get(player.profileId) ?? defaultProfile();
      let profileOffset = profileIndexById.get(profile.id);
      if (profileOffset === undefined) {
        profileOffset = profiles.length / 12;
        profileIndexById.set(profile.id, profileOffset);
        profiles.push(...flattenProfile(profile));
      }
      profileIndex[index] = profileOffset;
    });

    players.forEach((player, index) => {
      stack[index] = player.stack;
      totalCommitted[index] = player.totalCommitted;
      committedStreet[index] = player.committedStreet;
      if (player.allIn) allIn[index] = 1;
      if (player.folded) folded[index] = 1;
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
    const layerAmounts = new Float64Array(config.currentPotLayers.length);
    const layerOffsets = new Uint32Array(config.currentPotLayers.length + 1);
    const layerPlayers: number[] = [];
    config.currentPotLayers.forEach((layer, index) => {
      layerAmounts[index] = layer.amount;
      layerOffsets[index] = layerPlayers.length;
      const seen = new Set<number>();
      for (const id of layer.eligiblePlayerIds) {
        const playerIndex = indexById.get(id);
        if (playerIndex === undefined) {
          throw new EvError('INVALID_LAYER', `Unknown eligible id ${id}`);
        }
        if (players[playerIndex].folded) {
          throw new EvError('INVALID_LAYER', `Folded player ${id} cannot be eligible`);
        }
        if (seen.has(playerIndex)) continue;
        seen.add(playerIndex);
        layerPlayers.push(playerIndex);
      }
    });
    layerOffsets[config.currentPotLayers.length] = layerPlayers.length;

    const kinds = new Uint8Array(config.candidates.length);
    const amounts = new Float64Array(config.candidates.length);
    config.candidates.forEach((candidate, index) => {
      kinds[index] = KIND[candidate.kind];
      amounts[index] = candidate.amount ?? 0;
    });

    try {
      this.session = new core.WasmEvSession(
        heroIndex,
        stack,
        totalCommitted,
        committedStreet,
        allIn,
        folded,
        hasBelief,
        beliefs,
        fixed,
        profileIndex,
        Float64Array.from(profiles),
        Uint8Array.from(config.board),
        Uint8Array.from(config.deadCards ?? []),
        config.currentBet,
        layerAmounts,
        layerOffsets,
        Uint32Array.from(layerPlayers),
        kinds,
        amounts,
        Math.max(1, Math.floor(config.trials)),
        this.seed,
      );
    } catch (error) {
      toEvError(error);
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
      toEvError(error);
    }
  }

  result(): CandidateEvReport {
    let packet: Float64Array;
    try {
      packet = this.session.finish();
    } catch (error) {
      toEvError(error);
    }
    const grossPot = this.config.players.reduce((sum, player) => sum + player.totalCommitted, 0);
    const candidates: CandidateEv[] = this.config.candidates.map((candidate, index) => {
      const offset = index * 6;
      const ev = packet[offset];
      const ci95 = packet[offset + 1];
      const foldEquity = packet[offset + 2];
      const calledEv = packet[offset + 3];
      const callProbability = packet[offset + 4];
      const showdownShare = packet[offset + 5] >= 0 ? packet[offset + 5] : undefined;
      const aggressive = candidate.kind === 'bet' || candidate.kind === 'raise';
      const breakdown: OutcomeBreakdown[] = aggressive
        ? [
            {
              outcome: 'all-fold',
              probability: 1 - callProbability,
              averagePayoff: this.totalPot,
            },
            { outcome: 'called', probability: callProbability, averagePayoff: calledEv },
          ]
        : [];
      const callAmount =
        candidate.kind === 'call'
          ? Math.min(
              this.config.currentBet -
                (this.config.players.find((player) => player.id === this.config.heroId)
                  ?.committedStreet ?? 0),
              this.config.players.find((player) => player.id === this.config.heroId)?.stack ?? 0,
            )
          : 0;
      return {
        candidate,
        ev,
        ci95,
        foldEquity,
        foldEv: foldEquity * this.totalPot,
        calledEv,
        callProbability,
        requiredEquity:
          candidate.kind === 'call' && callAmount > 0
            ? callAmount / Math.max(1, grossPot + callAmount)
            : undefined,
        showdownShare,
        breakdown,
        assumptions: ASSUMPTIONS,
      };
    });
    const report: CandidateEvReport = {
      totalPot: this.totalPot,
      trials: this.accepted,
      seed: this.seed,
      elapsedMs: Date.now() - this.startedAt,
      candidates,
      warnings: WARNINGS,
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
