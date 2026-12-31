/**
 * Combat Motion Transition Layer
 * Iron Boxing 2.3.1
 *
 * NEW FILE ONLY. This module does not modify existing game files.
 * It provides smooth, reusable weights for blending footwork, punch loading,
 * punch extension, recovery, and return-to-guard motion.
 *
 * Integration note:
 * Import this module from the fighter pose update pipeline and feed its
 * returned weights into the existing pose evaluator. Merely adding this file
 * to the repository does not activate it until that integration is made.
 */

export type CombatPunchType = 'jab' | 'cross' | 'hook' | 'uppercut';
export type CombatMotionPhase =
  | 'footwork'
  | 'load'
  | 'strike'
  | 'recovery'
  | 'guard';

export interface CombatMotionInput {
  /** 0..1, normalized progress of the current punch. */
  punchProgress: number;
  /** Whether a punch is currently active. */
  punching: boolean;
  /** Current punch type. */
  punchType: CombatPunchType | null;
  /** Actual planar movement speed in meters per second. */
  moveSpeed: number;
  /** Forward movement relative to the boxer's facing direction, -1..1. */
  moveForward: number;
  /** Side movement relative to the boxer's facing direction, -1..1. */
  moveStrafe: number;
  /** Frame delta in seconds. */
  deltaTime: number;
}

export interface CombatMotionWeights {
  footwork: number;
  load: number;
  strike: number;
  recovery: number;
  guard: number;
  /** Smooth weight transfer from rear side to lead side, -1..1. */
  weightTransfer: number;
  /** Amount of coordinated hip/torso rotation, 0..1. */
  rotationDrive: number;
  /** How strongly the stance should settle after a punch, 0..1. */
  stanceSettle: number;
  phase: CombatMotionPhase;
}

export interface CombatMotionConfig {
  /** Speed at which animation weights approach their target. */
  blendSharpness: number;
  /** Normalization speed for footwork weight. */
  referenceMoveSpeed: number;
  /** Start of punch extension as a fraction of punch progress. */
  strikeStart: number;
  /** End of the strongest extension window. */
  strikePeakEnd: number;
  /** Start of recovery as a fraction of punch progress. */
  recoveryStart: number;
}

export const DEFAULT_COMBAT_MOTION_CONFIG: Readonly<CombatMotionConfig> = {
  blendSharpness: 13,
  referenceMoveSpeed: 2.25,
  strikeStart: 0.15,
  strikePeakEnd: 0.5,
  recoveryStart: 0.5,
};

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));
const clamp11 = (value: number): number => Math.max(-1, Math.min(1, value));

/** Cubic smoothstep with stable endpoints. */
export function smoothStep01(value: number): number {
  const x = clamp01(value);
  return x * x * (3 - 2 * x);
}

/** Smoothly approaches a target without depending on frame rate. */
export function dampWeight(
  current: number,
  target: number,
  sharpness: number,
  deltaTime: number,
): number {
  const dt = Math.max(0, Math.min(deltaTime, 0.05));
  const alpha = 1 - Math.exp(-Math.max(0, sharpness) * dt);
  return current + (target - current) * alpha;
}

function pulse(progress: number, start: number, peakEnd: number, end: number): number {
  if (progress <= start || progress >= end) return 0;
  if (progress < peakEnd) {
    return smoothStep01((progress - start) / Math.max(0.0001, peakEnd - start));
  }
  return 1 - smoothStep01((progress - peakEnd) / Math.max(0.0001, end - peakEnd));
}

/**
 * Creates a coherent set of motion blend weights for the current frame.
 * The function is pure: it does not mutate the input or any game object.
 */
export function evaluateCombatMotionWeights(
  input: CombatMotionInput,
  config: Readonly<CombatMotionConfig> = DEFAULT_COMBAT_MOTION_CONFIG,
): CombatMotionWeights {
  const progress = clamp01(input.punchProgress);
  const moving = clamp01(input.moveSpeed / Math.max(0.01, config.referenceMoveSpeed));
  const hasPunch = input.punching && input.punchType !== null;

  let load = 0;
  let strike = 0;
  let recovery = 0;

  if (hasPunch) {
    load = 1 - smoothStep01(progress / 0.24);
    strike = pulse(progress, config.strikeStart, config.strikePeakEnd, 0.88);
    recovery = smoothStep01((progress - config.recoveryStart) /
      Math.max(0.01, 1 - config.recoveryStart));
  }

  // Keep a little footwork alive during a punch so the body does not freeze.
  const footworkTarget = hasPunch
    ? moving * 0.22 * (1 - recovery * 0.35)
    : moving;

  // Guard remains the destination pose, especially during the final recovery.
  const guardTarget = hasPunch
    ? Math.max(0.12, recovery)
    : 1 - moving * 0.48;

  const total = Math.max(0.0001, footworkTarget + load + strike + recovery + guardTarget);
  const footwork = footworkTarget / total;
  const loadWeight = load / total;
  const strikeWeight = strike / total;
  const recoveryWeight = recovery / total;
  const guard = guardTarget / total;

  const forward = clamp11(input.moveForward);
  const strafe = clamp11(input.moveStrafe);

  // Forward travel supports the lead-side drive; lateral movement adds a small
  // counterbalance. Punch-specific rotation is handled by the pose evaluator.
  const weightTransfer = clamp11(
    (hasPunch ? 0.58 : 0.18) * (strikeWeight + loadWeight * 0.45) +
    forward * footwork * 0.42 -
    strafe * footwork * 0.12,
  );

  const rotationDrive = hasPunch
    ? clamp01(loadWeight * 0.35 + strikeWeight * 0.95 + recoveryWeight * 0.2)
    : clamp01(Math.abs(strafe) * footwork * 0.22);

  const stanceSettle = hasPunch
    ? smoothStep01((progress - 0.62) / 0.38)
    : 1 - moving * 0.25;

  let phase: CombatMotionPhase = 'footwork';
  if (hasPunch) {
    if (progress < 0.24) phase = 'load';
    else if (progress < config.recoveryStart) phase = 'strike';
    else phase = 'recovery';
  } else if (moving < 0.06) {
    phase = 'guard';
  }

  return {
    footwork,
    load: loadWeight,
    strike: strikeWeight,
    recovery: recoveryWeight,
    guard,
    weightTransfer,
    rotationDrive,
    stanceSettle,
    phase,
  };
}

/**
 * Stateful wrapper for callers that want smoothed blend weights.
 * Create one instance per fighter, not once per frame.
 */
export class CombatMotionTransition {
  private weights: CombatMotionWeights = {
    footwork: 1,
    load: 0,
    strike: 0,
    recovery: 0,
    guard: 0,
    weightTransfer: 0,
    rotationDrive: 0,
    stanceSettle: 1,
    phase: 'footwork',
  };

  constructor(
    private readonly config: Readonly<CombatMotionConfig> = DEFAULT_COMBAT_MOTION_CONFIG,
  ) {}

  update(input: CombatMotionInput): CombatMotionWeights {
    const target = evaluateCombatMotionWeights(input, this.config);
    const sharpness = this.config.blendSharpness;
    const dt = input.deltaTime;

    this.weights = {
      footwork: dampWeight(this.weights.footwork, target.footwork, sharpness, dt),
      load: dampWeight(this.weights.load, target.load, sharpness, dt),
      strike: dampWeight(this.weights.strike, target.strike, sharpness, dt),
      recovery: dampWeight(this.weights.recovery, target.recovery, sharpness, dt),
      guard: dampWeight(this.weights.guard, target.guard, sharpness, dt),
      weightTransfer: dampWeight(this.weights.weightTransfer, target.weightTransfer, sharpness, dt),
      rotationDrive: dampWeight(this.weights.rotationDrive, target.rotationDrive, sharpness, dt),
      stanceSettle: dampWeight(this.weights.stanceSettle, target.stanceSettle, sharpness, dt),
      phase: target.phase,
    };

    return { ...this.weights };
  }

  reset(): void {
    this.weights = {
      footwork: 1,
      load: 0,
      strike: 0,
      recovery: 0,
      guard: 0,
      weightTransfer: 0,
      rotationDrive: 0,
      stanceSettle: 1,
      phase: 'footwork',
    };
  }
}
