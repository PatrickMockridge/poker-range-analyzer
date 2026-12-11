import type { SimPrecision, Difficulty } from '../types';

export interface DifficultyConfig {
  /** How much opponent range information the NPC uses. */
  beliefMode: 'none' | 'full';
  /** Monte Carlo trials for an equity estimate; 0 disables sampling. */
  equityTrials: number;
  /** Use the candidate-EV engine for aggressive actions. */
  candidateEv: boolean;
  /** Probability of ignoring the EV/profile decision and sampling the profile. */
  noise: number;
  /** Maximum number of aggressive size candidates. */
  sizeChoices: number;
  /** Use required-equity adjustments for calls and folds. */
  potOdds: boolean;
  /** Samples per draw in the post-draw belief model. */
  drawSamples: number;
}

const BASE: Record<Difficulty, DifficultyConfig> = {
  beginner: {
    beliefMode: 'none',
    equityTrials: 0,
    candidateEv: false,
    noise: 0.35,
    sizeChoices: 2,
    potOdds: false,
    drawSamples: 80,
  },
  intermediate: {
    beliefMode: 'none',
    equityTrials: 0,
    candidateEv: false,
    noise: 0.15,
    sizeChoices: 3,
    potOdds: true,
    drawSamples: 120,
  },
  advanced: {
    beliefMode: 'full',
    equityTrials: 400,
    candidateEv: false,
    noise: 0.05,
    sizeChoices: 4,
    potOdds: true,
    drawSamples: 200,
  },
  pro: {
    beliefMode: 'full',
    equityTrials: 1000,
    candidateEv: true,
    noise: 0.02,
    sizeChoices: 5,
    potOdds: true,
    drawSamples: 400,
  },
};

/**
 * Resolve a difficulty tier into concrete policy budgets for a precision tier.
 *
 * Design: a pure lookup plus fixed precision scaling, so difficulty and precision always map to
 * the same deterministic configuration.
 *
 * @spec S-DET
 */
export function difficultyConfig(
  difficulty: Difficulty,
  precision: SimPrecision,
): DifficultyConfig {
  const base = BASE[difficulty];
  const scale = precision === 'fast' ? 0.5 : precision === 'precise' ? 2 : 1;
  return {
    ...base,
    equityTrials: Math.round(base.equityTrials * scale),
    drawSamples: Math.max(40, Math.round(base.drawSamples * scale)),
  };
}

/**
 * Return the human-readable label for a difficulty tier.
 *
 * Design: a total switch with no ambient state, keeping UI copy deterministic and exhaustive.
 *
 * @spec S-DET
 */
export function difficultyLabel(difficulty: Difficulty): string {
  switch (difficulty) {
    case 'beginner':
      return 'Beginner';
    case 'intermediate':
      return 'Intermediate';
    case 'advanced':
      return 'Advanced';
    case 'pro':
      return 'Pro';
  }
}
