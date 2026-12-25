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
      const y0 = Math.max(0, Math.floor(cy - rCeil));
      const y1 = Math.min(gh - 1, Math.ceil(cy + rCeil));

      for (let py = y0; py <= y1; py++) {
        const dy = py - cy;
        const dy2 = dy * dy;
        const rowOffset = py * gw;
        for (let px = x0; px <= x1; px++) {
          const dx = px - cx;
          const d2 = dx * dx + dy2;
          if (d2 > rCeil * rCeil) continue;
          const val = weight * Math.exp(-d2 / twoSigma2);
          const idx = rowOffset + px;
          grid[idx] += val;
          if (grid[idx] > maxVal) maxVal = grid[idx];
        }
      }
    }

    const offscreen = document.createElement("canvas");
    offscreen.width = gw;
    offscreen.height = gh;
    const offCtx = offscreen.getContext("2d");
    if (offCtx) {
      const img = offCtx.createImageData(gw, gh);
      const data = img.data;
      const opacityMul = options.opacity ?? 0.85;

      for (let i = 0; i < grid.length; i++) {
        const norm = Math.pow(grid[i] / maxVal, 0.78);
        const [r, g, b, a] = thermalColor(norm);
        const p = i * 4;
        data[p] = r;
        data[p + 1] = g;
        data[p + 2] = b;
        data[p + 3] = Math.round(a * opacityMul);
      }

      offCtx.putImageData(img, 0, 0);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(offscreen, 0, 0, w, h);
      ctx.restore();
    }
  }

  if (options.showScanpath) {
    const path = fixations.slice(0, 18);

    ctx.save();
    ctx.strokeStyle = "rgba(37, 99, 235, 0.88)";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    path.forEach((f, idx) => {
      const px = f.x * w;
      const py = f.y * h;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    path.forEach((f, idx) => {
      const px = f.x * w;
      const py = f.y * h;
      const r = Math.max(11, Math.min(22, 10 + f.durationMs / 95));

      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = "#60a5fa";
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "700 11px ui-sans-serif, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(idx + 1), px, py);
    });
    ctx.restore();
  }
}

export function computeUXZoneMetrics(
  fixations: Fixation[],
  zones: UXZoneDefinition[],
  sessionStartMs: number
): UXZoneMetric[] {
  const totalDwell = Math.max(
    1,
    fixations.reduce((acc, f) => acc + Math.max(100, f.durationMs), 0)
  );

  return zones.map((z) => {
    let dwell = 0;
    let count = 0;
    let ttffMs: number | null = null;

    for (const f of fixations) {
      const inside =
        f.x >= z.x && f.x <= z.x + z.w && f.y >= z.y && f.y <= z.y + z.h;
      if (inside) {
        count += 1;
        dwell += Math.max(100, f.durationMs);
        if (ttffMs === null) {
          ttffMs = Math.max(0, Math.round(f.startTime - sessionStartMs));
        }
      }
    }

    return {
      id: z.id,
      label: z.label,
      attentionPct: Math.round((dwell / totalDwell) * 100),
      fixationCount: count,
      totalDwellMs: Math.round(dwell),
      ttffMs,
    };
  });
}

export function createSampleUXFixations(baseTime = performance.now()): Fixation[] {
  const raw: Array<[number, number, number, number]> = [
    [0.29, 0.24, 0, 420],
    [0.51, 0.23, 480, 360],
    [0.32, 0.44, 920, 310],
    [0.24, 0.63, 1340, 560],
    [0.72, 0.42, 1980, 490],
    [0.75, 0.56, 2540, 380],
    [0.45, 0.64, 3020, 290],
    [0.24, 0.62, 3420, 460],
    [0.22, 0.86, 3980, 270],
    [0.51, 0.86, 4340, 340],
    [0.79, 0.86, 4760, 210],
    [0.30, 0.25, 5120, 330],
  ];

  return raw.map(([x, y, offsetMs, dur], idx) => ({
    id: idx + 1,
    x,
    y,
    startTime: baseTime + offsetMs,
    durationMs: dur,
    sampleCount: Math.round(dur / 33),
  }));
}
