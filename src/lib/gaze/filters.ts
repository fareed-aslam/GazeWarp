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

  private alpha(cutoff: number, dt: number): number {
    const tau = 1.0 / (2 * Math.PI * cutoff);
    return 1.0 / (1.0 + tau / Math.max(dt, 1e-4));
  }

  filter(value: number, timestampMs: number): number {
    if (this.lastTime === null) {
      this.lastTime = timestampMs;
      this.dxFilter.filter(0, 1.0);
      return this.xFilter.filter(value, 1.0);
    }

    const dt = Math.max(0.004, (timestampMs - this.lastTime) / 1000);
    this.lastTime = timestampMs;

    const dx = (value - this.xFilter.last()) / dt;
    const edx = this.dxFilter.filter(dx, this.alpha(this.dCutoff, dt));
    const cutoff = this.minCutoff + this.beta * Math.abs(edx);

    return this.xFilter.filter(value, this.alpha(cutoff, dt));
  }

  reset(): void {
    this.lastTime = null;
    this.xFilter.reset();
    this.dxFilter.reset();
  }
}

/**
 * 2D One-Euro smoothing + micro-deadband anti-shiver + Blink-Hold + I-VT Fixations.
 */
export class GazeSignalProcessor {
  private filterX: OneEuroFilter1D;
  private filterY: OneEuroFilter1D;
  private lastPoint: GazePoint | null = null;

  private activeFixation: Fixation | null = null;
  private fixationCounter = 0;
  private velocityThreshold = 0.72;
  private minFixationMs = 110;
  private deadband = 0.007;

  constructor(minCutoff = 1.45, beta = 1.15) {
    this.filterX = new OneEuroFilter1D(minCutoff, beta);
    this.filterY = new OneEuroFilter1D(minCutoff, beta);
  }

  reset(): void {
    this.filterX.reset();
    this.filterY.reset();
    this.lastPoint = null;
    this.activeFixation = null;
    this.fixationCounter = 0;
  }

  process(
    rawX: number,
    rawY: number,
    timestampMs: number,
    isBlinking: boolean
  ): { point: GazePoint; completedFixation: Fixation | null } {
    if (isBlinking && this.lastPoint) {
      return {
        point: { ...this.lastPoint, timestamp: timestampMs, state: "blink-hold" },
        completedFixation: null,
      };
    }

    let x = this.filterX.filter(rawX, timestampMs);
    let y = this.filterY.filter(rawY, timestampMs);

    // Subtle micro-deadband prevents tiny sensor shimmer while reading
    if (this.lastPoint) {
      const microDist = Math.hypot(x - this.lastPoint.x, y - this.lastPoint.y);
      if (microDist < this.deadband) {
        x = this.lastPoint.x + (x - this.lastPoint.x) * 0.2;
        y = this.lastPoint.y + (y - this.lastPoint.y) * 0.2;
      }
    }

    let velocity = 0;
    if (this.lastPoint) {
      const dt = Math.max(0.004, (timestampMs - this.lastPoint.timestamp) / 1000);
      velocity = Math.hypot(x - this.lastPoint.x, y - this.lastPoint.y) / dt;
    }

    const isSaccade = velocity > this.velocityThreshold;
    const point: GazePoint = {
      x,
      y,
      rawX,
      rawY,
      timestamp: timestampMs,
      velocity,
      state: isSaccade ? "saccade" : "fixation",
    };

    let completedFixation: Fixation | null = null;

    if (!isSaccade) {
      if (!this.activeFixation) {
        this.activeFixation = {
          id: ++this.fixationCounter,
          x,
          y,
          startTime: timestampMs,
          durationMs: 0,
          sampleCount: 1,
        };
      } else {
        const distFromCenter = Math.hypot(
          x - this.activeFixation.x,
          y - this.activeFixation.y
        );
        if (distFromCenter < 0.065) {
          const n = this.activeFixation.sampleCount + 1;
          this.activeFixation.x = (this.activeFixation.x * (n - 1) + x) / n;
          this.activeFixation.y = (this.activeFixation.y * (n - 1) + y) / n;
          this.activeFixation.sampleCount = n;
          this.activeFixation.durationMs = timestampMs - this.activeFixation.startTime;
        } else {
          if (this.activeFixation.durationMs >= this.minFixationMs) {
            completedFixation = { ...this.activeFixation };
          }
          this.activeFixation = {
            id: ++this.fixationCounter,
            x,
            y,
            startTime: timestampMs,
            durationMs: 0,
            sampleCount: 1,
          };
        }
      }
    } else if (this.activeFixation) {
      if (this.activeFixation.durationMs >= this.minFixationMs) {
        completedFixation = { ...this.activeFixation };
      }
      this.activeFixation = null;
    }

    this.lastPoint = point;
    return { point, completedFixation };
  }

  flushActiveFixation(): Fixation | null {
    if (this.activeFixation && this.activeFixation.durationMs >= this.minFixationMs) {
      const done = { ...this.activeFixation };
      this.activeFixation = null;
      return done;
    }
    this.activeFixation = null;
    return null;
  }
}

export class BlinkRateTracker {
  private blinkTimestamps: number[] = [];
  private wasBlinking = false;
  private startTime = performance.now();
  private totalBlinks = 0;

  reset(): void {
    this.blinkTimestamps = [];
    this.wasBlinking = false;
    this.startTime = performance.now();
    this.totalBlinks = 0;
  }

  update(
    isBlinking: boolean,
    timestampMs: number
  ): {
    blinksPerMin: number;
    totalBlinks: number;
    strainStatus: "Healthy" | "Mild Fatigue" | "Dry Eye Alert";
  } {
    if (isBlinking && !this.wasBlinking) {
      this.blinkTimestamps.push(timestampMs);
      this.totalBlinks += 1;
    }
    this.wasBlinking = isBlinking;

    const cutoff = timestampMs - 60_000;
    while (this.blinkTimestamps.length > 0 && this.blinkTimestamps[0] < cutoff) {
      this.blinkTimestamps.shift();
    }

    const elapsedMin = Math.max(
      0.25,
      Math.min(1.0, (timestampMs - this.startTime) / 60_000)
    );
    const blinksPerMin = Math.round(this.blinkTimestamps.length / elapsedMin);

    let strainStatus: "Healthy" | "Mild Fatigue" | "Dry Eye Alert" = "Healthy";
    if (timestampMs - this.startTime > 15_000) {
      if (blinksPerMin < 7) strainStatus = "Dry Eye Alert";
      else if (blinksPerMin < 12) strainStatus = "Mild Fatigue";
    }

    return { blinksPerMin, totalBlinks: this.totalBlinks, strainStatus };
  }
}
