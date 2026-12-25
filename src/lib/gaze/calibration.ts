import type { CalibrationMetrics, CalibrationSample } from "./types";

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const n = A.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(M[row][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = row;
      }
    }

    if (maxVal < 1e-10) return null;

    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const pivot = M[col][col];
    for (let j = col; j <= n; j++) M[col][j] /= pivot;

    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = M[row][col];
      if (Math.abs(factor) < 1e-12) continue;
      for (let j = col; j <= n; j++) {
        M[row][j] -= factor * M[col][j];
      }
    }
  }

  return M.map((row) => row[n]);
}

interface FittedModel {
  mean: number[];
  std: number[];
  wx: number[];
  wy: number[];
}

function fitRidge(samples: CalibrationSample[], lambda: number): FittedModel | null {
  if (samples.length < 5) return null;
  const dim = samples[0].features.length;
  const mean = new Array(dim).fill(0);
  const std = new Array(dim).fill(0);

  let totalWeight = 0;
  for (const s of samples) {
    totalWeight += s.weight;
    for (let j = 0; j < dim; j++) mean[j] += s.features[j] * s.weight;
  }
  for (let j = 0; j < dim; j++) mean[j] /= totalWeight;

  for (const s of samples) {
    for (let j = 0; j < dim; j++) {
      const diff = s.features[j] - mean[j];
      std[j] += diff * diff * s.weight;
    }
  }
  for (let j = 0; j < dim; j++) {
    std[j] = Math.sqrt(std[j] / totalWeight);
    if (std[j] < 1e-6) std[j] = 1.0;
  }

  const p = dim + 1;
  const XtX: number[][] = Array.from({ length: p }, () => new Array(p).fill(0));
  const XtYx = new Array(p).fill(0);
  const XtYy = new Array(p).fill(0);

  for (const s of samples) {
    const z = new Array(p);
    z[0] = 1.0;
    for (let j = 0; j < dim; j++) z[j + 1] = (s.features[j] - mean[j]) / std[j];

    const w = s.weight;
    for (let r = 0; r < p; r++) {
      const wzr = w * z[r];
      XtYx[r] += wzr * s.targetX;
      XtYy[r] += wzr * s.targetY;
      for (let c = r; c < p; c++) XtX[r][c] += wzr * z[c];
    }
  }

  for (let r = 0; r < p; r++) {
    for (let c = 0; c < r; c++) XtX[r][c] = XtX[c][r];
    XtX[r][r] += r > 0 ? lambda : 1e-6;
  }

  const wx = solveLinearSystem(XtX, XtYx);
  const wy = solveLinearSystem(XtX, XtYy);
  if (!wx || !wy) return null;

  return { mean, std, wx, wy };
}

function predictWith(model: FittedModel, features: number[]): { x: number; y: number } {
  let x = model.wx[0];
  let y = model.wy[0];
  for (let j = 0; j < features.length; j++) {
    const z = (features[j] - model.mean[j]) / model.std[j];
    x += model.wx[j + 1] * z;
    y += model.wy[j + 1] * z;
  }
  return { x: clamp(x, 0, 1), y: clamp(y, 0, 1) };
}

/**
 * High-efficiency Weighted Ridge Calibration with automatic Leave-One-Dot-Out
 * Cross-Validation (LODO-CV) to select optimal lambda per user and camera.
 */
export class GazeCalibrator {
  private explicitSamples: CalibrationSample[] = [];
  private implicitSamples: CalibrationSample[] = [];
  private maxImplicitSamples = 45;
  private bestLambda = 1.5;
  private model: FittedModel | null = null;

  private lastMetrics: CalibrationMetrics = {
    isCalibrated: false,
    explicitSamples: 0,
    implicitSamples: 0,
    meanErrorPx: 0,
    angularErrorDeg: 0,
    qualityLabel: "Uncalibrated",
  };

  reset(): void {
    this.explicitSamples = [];
    this.implicitSamples = [];
    this.model = null;
    this.lastMetrics = {
      isCalibrated: false,
      explicitSamples: 0,
      implicitSamples: 0,
      meanErrorPx: 0,
      angularErrorDeg: 0,
      qualityLabel: "Uncalibrated",
    };
  }

  addExplicitPointBatch(
    pointIndex: number,
    targetX: number,
    targetY: number,
    frames: number[][]
  ): void {
    if (frames.length === 0) return;

    // Drop initial 25% saccade settling frames
    const settled = frames.slice(Math.floor(frames.length * 0.25));
    if (settled.length === 0) return;

    const dim = settled[0].length;
    const centroid = new Array(dim).fill(0);
    for (const f of settled) {
      for (let j = 0; j < dim; j++) centroid[j] += f[j];
    }
    for (let j = 0; j < dim; j++) centroid[j] /= settled.length;

    const scored = settled.map((f) => {
      let d2 = 0;
      for (let j = 0; j < Math.min(6, dim); j++) {
        const d = f[j] - centroid[j];
        d2 += d * d;
      }
      return { f, d2 };
    });
    scored.sort((a, b) => a.d2 - b.d2);

    // Keep cleanest 75% of frames
    const keepCount = Math.max(3, Math.floor(scored.length * 0.75));
    const kept = scored.slice(0, keepCount);

    // Also compute clean trimmed median/mean prototype for this anchor dot
    const proto = new Array(dim).fill(0);
    for (const item of kept) {
      for (let j = 0; j < dim; j++) proto[j] += item.f[j];
    }
    for (let j = 0; j < dim; j++) proto[j] /= kept.length;

    this.explicitSamples = this.explicitSamples.filter(
      (s) => s.pointIndex !== pointIndex
    );

    const now = performance.now();
    // Anchor prototype gets high stability weight + individual clean frames add variance info
    this.explicitSamples.push({
      features: proto,
      targetX,
      targetY,
      weight: 3.0,
      pointIndex,
      source: "explicit",
      timestamp: now,
    });

    for (const item of kept.slice(0, 8)) {
      this.explicitSamples.push({
        features: item.f,
        targetX,
        targetY,
        weight: 0.45,
        pointIndex,
        source: "explicit",
        timestamp: now,
      });
    }
  }

  addImplicitClickSample(
    features: number[],
    targetX: number,
    targetY: number,
    viewportW: number,
    viewportH: number
  ): void {
    if (!this.model) return;

    const pred = predictWith(this.model, features);
    const drift = Math.hypot(pred.x - targetX, pred.y - targetY);
    if (drift > 0.32) return;

    this.implicitSamples.push({
      features,
      targetX: clamp(targetX, 0.02, 0.98),
      targetY: clamp(targetY, 0.02, 0.98),
      weight: 0.5,
      pointIndex: -1,
      source: "implicit-click",
      timestamp: performance.now(),
    });

    if (this.implicitSamples.length > this.maxImplicitSamples) {
      this.implicitSamples.shift();
    }

    this.fit(viewportW, viewportH, false);
  }

  isCalibrated(): boolean {
    return this.model !== null;
  }

  getMetrics(): CalibrationMetrics {
    return this.lastMetrics;
  }

  fit(viewportW = 1440, viewportH = 900, runCrossVal = true): CalibrationMetrics {
    const all = [...this.explicitSamples, ...this.implicitSamples];
    if (all.length < 6) return this.lastMetrics;

    const uniquePointIds = Array.from(
      new Set(this.explicitSamples.map((s) => s.pointIndex))
    );

    let cvErrorPx = 0;

    if (runCrossVal && uniquePointIds.length >= 6) {
      const candidates = [0.2, 0.75, 2.0, 5.0, 12.0];
      let bestErr = Number.POSITIVE_INFINITY;
      let chosenLambda = 1.5;

      for (const lam of candidates) {
        let sumErr = 0;
        let count = 0;
        for (const heldOut of uniquePointIds) {
          const train = all.filter((s) => s.pointIndex !== heldOut);
          const testProto = this.explicitSamples.find(
            (s) => s.pointIndex === heldOut && s.weight >= 2.0
          );
          if (!testProto) continue;
          const m = fitRidge(train, lam);
          if (!m) continue;
          const pred = predictWith(m, testProto.features);
          sumErr += Math.hypot(
            (pred.x - testProto.targetX) * viewportW,
            (pred.y - testProto.targetY) * viewportH
          );
          count++;
        }
        const avg = count > 0 ? sumErr / count : Number.POSITIVE_INFINITY;
        if (avg < bestErr) {
          bestErr = avg;
          chosenLambda = lam;
        }
      }

      this.bestLambda = chosenLambda;
      cvErrorPx = Number.isFinite(bestErr) ? bestErr : 55;
    }

    const finalModel = fitRidge(all, this.bestLambda);
    if (!finalModel) return this.lastMetrics;

    this.model = finalModel;

    // Fallback residual error when CV wasn't re-run on implicit click
    if (cvErrorPx === 0) {
      const protos = this.explicitSamples.filter((s) => s.weight >= 2.0);
      let errSum = 0;
      for (const s of protos) {
        const pred = predictWith(finalModel, s.features);
        errSum += Math.hypot(
          (pred.x - s.targetX) * viewportW,
          (pred.y - s.targetY) * viewportH
        );
      }
      cvErrorPx = protos.length > 0 ? (errSum / protos.length) * 1.2 : 48;
    }

    const errMm = cvErrorPx / 3.78;
    const angularErrorDeg = (Math.atan2(errMm, 600) * 180) / Math.PI;

    let qualityLabel: CalibrationMetrics["qualityLabel"] = "Fair";
    if (angularErrorDeg <= 1.7) qualityLabel = "Excellent";
    else if (angularErrorDeg <= 2.8) qualityLabel = "Good";

    this.lastMetrics = {
      isCalibrated: true,
      explicitSamples: uniquePointIds.length,
      implicitSamples: this.implicitSamples.length,
      meanErrorPx: Math.round(cvErrorPx),
      angularErrorDeg: Number(angularErrorDeg.toFixed(2)),
      qualityLabel,
    };

    return this.lastMetrics;
  }

  predict(features: number[]): { x: number; y: number } | null {
    if (!this.model) return null;
    return predictWith(this.model, features);
  }
}
