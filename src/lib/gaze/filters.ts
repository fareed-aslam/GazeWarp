import type { Fixation, GazePoint } from "./types";

class LowPassFilter {
  private y: number | null = null;

  filter(value: number, alpha: number): number {
    if (this.y === null) {
      this.y = value;
      return value;
    }
    this.y = alpha * value + (1 - alpha) * this.y;
    return this.y;
  }

  reset(): void {
    this.y = null;
  }

  last(): number {
    return this.y ?? 0;
  }
}

/**
 * Snappy 1€ (One-Euro) Adaptive Low-Pass Filter.
 * Tuned with higher beta (1.15) for instant saccade snap and steady fixation lock.
 */
export class OneEuroFilter1D {
  private minCutoff: number;
  private beta: number;
  private dCutoff: number;
  private xFilter = new LowPassFilter();
  private dxFilter = new LowPassFilter();
  private lastTime: number | null = null;

  constructor(minCutoff = 1.45, beta = 1.15, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
  }
