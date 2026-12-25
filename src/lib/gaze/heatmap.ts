import type { Fixation, UXZoneDefinition, UXZoneMetric } from "./types";

function thermalColor(t: number): [number, number, number, number] {
  const c = Math.max(0, Math.min(1, t));
  if (c < 0.08) return [0, 0, 0, 0];

  let r = 0;
  let g = 0;
  let b = 0;
  if (c < 0.35) {
    const k = (c - 0.08) / 0.27;
    r = Math.round(20 * k);
    g = Math.round(140 * k + 60);
    b = Math.round(255 - 40 * k);
  } else if (c < 0.62) {
    const k = (c - 0.35) / 0.27;
    r = Math.round(20 + 235 * k);
    g = Math.round(200 + 35 * k);
    b = Math.round(215 * (1 - k));
  } else if (c < 0.85) {
    const k = (c - 0.62) / 0.23;
    r = 255;
    g = Math.round(235 - 140 * k);
    b = 15;
  } else {
    const k = (c - 0.85) / 0.15;
    r = 255;
    g = Math.round(95 * (1 - k));
    b = Math.round(15 + 35 * k);
  }

  const alpha = Math.round(Math.min(220, c * 245));
  return [r, g, b, alpha];
}

export function renderUXHeatmap(
  canvas: HTMLCanvasElement,
  fixations: Fixation[],
  options: {
    showHeatmap: boolean;
    showScanpath: boolean;
    radiusPx?: number;
    opacity?: number;
  }
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (fixations.length === 0) return;

  const radius = options.radiusPx ?? Math.max(38, Math.round(w * 0.068));

  if (options.showHeatmap) {
    const scale = 2;
    const gw = Math.max(1, Math.floor(w / scale));
    const gh = Math.max(1, Math.floor(h / scale));
    const grid = new Float32Array(gw * gh);

    const rScaled = radius / scale;
    const twoSigma2 = 2 * (rScaled * 0.48) * (rScaled * 0.48);
    const rCeil = Math.ceil(rScaled * 1.4);

    let maxVal = 1e-6;
    for (const fix of fixations) {
      const cx = fix.x * gw;
      const cy = fix.y * gh;
      const weight = Math.max(0.5, Math.min(4.0, fix.durationMs / 250));

      const x0 = Math.max(0, Math.floor(cx - rCeil));
      const x1 = Math.min(gw - 1, Math.ceil(cx + rCeil));
