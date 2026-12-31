/**
 * Discrete Boxing Footwork Controller
 * Iron Boxing 2.3.1
 *
 * NEW FILE ONLY. Does not modify existing game files.
 *
 * Usage:
 *   const footwork = new BoxingFootworkController();
 *   footwork.requestStep('forward'); // exactly one step
 *   footwork.requestStep('backward'); // exactly one step
 *   footwork.requestDash('forward'); // two quicker steps
 *   const pose = footwork.update(deltaTime);
 *
 * Feed pose.rootForward, pose.rootSide, pose.leftFootLift,
 * pose.rightFootLift, pose.bodyBob and pose.weightShift into the
 * existing fighter movement/pose rig. A request is edge-triggered:
 * holding a direction does not continuously queue steps.
 */

export type FootworkDirection = 'forward' | 'backward' | 'left' | 'right';
export type FootworkPhase = 'idle' | 'step' | 'settle' | 'dash';

export interface BoxingFootworkConfig {
  /** Duration of one ordinary step, in seconds. */
  normalStepDuration: number;
  /** Pause after a normal step before another request is accepted. */
  normalPause: number;
  /** Duration of each dash step, in seconds. */
  dashStepDuration: number;
  /** Short pause between the two dash steps. */
  dashBetweenSteps: number;
  /** Distance travelled by one normal step, in world units. */
  normalStepDistance: number;
  /** Distance travelled by each dash step, in world units. */
  dashStepDistance: number;
  /** Maximum foot lift during the swing phase. */
  footLiftHeight: number;
  /** How quickly the stance settles after landing. */
  settleDuration: number;
}

export const DEFAULT_BOXING_FOOTWORK_CONFIG: Readonly<BoxingFootworkConfig> = {
  normalStepDuration: 0.62,
  normalPause: 0.22,
  dashStepDuration: 0.31,
  dashBetweenSteps: 0.06,
  normalStepDistance: 0.42,
  dashStepDistance: 0.58,
  footLiftHeight: 0.105,
  settleDuration: 0.18,
};

export interface BoxingFootworkPose {
  phase: FootworkPhase;
  /** Accumulated forward/backward root displacement. */
  rootForward: number;
  /** Accumulated lateral root displacement. */
  rootSide: number;
  leftFootLift: number;
  rightFootLift: number;
  /** Smooth body rise/fall during a step. */
  bodyBob: number;
  /** -1..1: gradual balance transfer between the feet. */
  weightShift: number;
  /** 0..1, useful for blending footwork with punch/guard poses. */
  movementWeight: number;
  /** True only on the frame a step lands. */
  landed: boolean;
}

interface StepJob {
  direction: FootworkDirection;
  duration: number;
  distance: number;
  dash: boolean;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const smooth = (v: number): number => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};

export class BoxingFootworkController {
  private readonly config: Readonly<BoxingFootworkConfig>;
  private queue: StepJob[] = [];
  private active: StepJob | null = null;
  private elapsed = 0;
  private pauseLeft = 0;
  private settleLeft = 0;
  private stepIndex = 0;
  private forward = 0;
  private side = 0;
  private previousForward = 0;
  private previousSide = 0;
  private landedThisFrame = false;

  constructor(config: Readonly<BoxingFootworkConfig> = DEFAULT_BOXING_FOOTWORK_CONFIG) {
    this.config = config;
  }

  /** Queues exactly one measured step. Repeated calls are separate steps. */
  requestStep(direction: FootworkDirection): boolean {
    if (this.active || this.queue.length > 0 || this.pauseLeft > 0 || this.settleLeft > 0) {
      return false;
    }

    this.queue.push({
      direction,
      duration: this.config.normalStepDuration,
      distance: this.config.normalStepDistance,
      dash: false,
    });
    return true;
  }

  /** Queues exactly two faster steps in the chosen direction. */
  requestDash(direction: FootworkDirection): boolean {
    if (this.active || this.queue.length > 0 || this.pauseLeft > 0 || this.settleLeft > 0) {
      return false;
    }

    for (let i = 0; i < 2; i++) {
      this.queue.push({
        direction,
        duration: this.config.dashStepDuration,
        distance: this.config.dashStepDistance,
        dash: true,
      });
    }
    return true;
  }

  update(deltaTime: number): BoxingFootworkPose {
    const dt = Math.max(0, Math.min(deltaTime, 0.05));
    this.landedThisFrame = false;

    if (this.pauseLeft > 0) {
      this.pauseLeft = Math.max(0, this.pauseLeft - dt);
    }

    if (!this.active && this.queue.length > 0 && this.pauseLeft <= 0) {
      this.active = this.queue.shift()!;
      this.elapsed = 0;
    }

    if (this.active) {
      this.elapsed += dt;
      const p = clamp01(this.elapsed / this.active.duration);
      // Smooth acceleration, planted middle, then controlled deceleration.
      const travel = p < 0.5
        ? 0.5 * smooth(p * 2)
        : 0.5 + 0.5 * smooth((p - 0.5) * 2);

      const amount = this.active.distance * travel;
      const sign = this.active.direction === 'backward' || this.active.direction === 'left' ? -1 : 1;
      const targetForward = this.active.direction === 'forward' || this.active.direction === 'backward'
        ? amount * sign
        : this.forward;
      const targetSide = this.active.direction === 'right' || this.active.direction === 'left'
        ? amount * sign
        : this.side;

      // Store displacement at the current point in the step.
      if (this.active.direction === 'forward' || this.active.direction === 'backward') {
        this.forward = this.previousForward + targetForward;
      } else {
        this.side = this.previousSide + targetSide;
      }

      if (p >= 1) {
        this.previousForward = this.forward;
        this.previousSide = this.side;
        this.active = null;
        this.elapsed = 0;
        this.landedThisFrame = true;
        this.settleLeft = this.config.settleDuration;
        this.pauseLeft = this.queue.length > 0
          ? this.config.dashBetweenSteps
          : this.config.normalPause;
      }
    } else if (this.settleLeft > 0) {
      this.settleLeft = Math.max(0, this.settleLeft - dt);
    }

    const job = this.active;
    const p = job ? clamp01(this.elapsed / job.duration) : 1;
    const swing = job ? Math.sin(Math.PI * p) : 0;
    const lift = swing * this.config.footLiftHeight;
    const alternatingLeft = this.stepIndex % 2 === 0;
    const leftFootLift = job ? (alternatingLeft ? lift : lift * 0.18) : 0;
    const rightFootLift = job ? (alternatingLeft ? lift * 0.18 : lift) : 0;

    if (this.landedThisFrame) this.stepIndex++;
    const phase: FootworkPhase = job
      ? (job.dash ? 'dash' : 'step')
      : this.settleLeft > 0
        ? 'settle'
        : 'idle';

    const balance = job ? Math.sin(Math.PI * p) * (alternatingLeft ? 1 : -1) : 0;
    const bodyBob = job ? Math.sin(Math.PI * p) * 0.025 : 0;

    return {
      phase,
      rootForward: this.forward,
      rootSide: this.side,
      leftFootLift,
      rightFootLift,
      bodyBob,
      weightShift: balance,
      movementWeight: job ? 1 : this.settleLeft > 0 ? this.settleLeft / this.config.settleDuration : 0,
      landed: this.landedThisFrame,
    };
  }

  /** Clears queued movement and returns the controller to its current stance. */
  cancel(): void {
    this.queue = [];
    this.active = null;
    this.elapsed = 0;
    this.pauseLeft = 0;
    this.settleLeft = 0;
    this.previousForward = this.forward;
    this.previousSide = this.side;
  }

  reset(): void {
    this.cancel();
    this.forward = 0;
    this.side = 0;
    this.previousForward = 0;
    this.previousSide = 0;
    this.stepIndex = 0;
  }
}
