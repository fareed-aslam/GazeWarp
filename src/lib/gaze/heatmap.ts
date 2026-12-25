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
