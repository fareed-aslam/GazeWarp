"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

type BenchKey = "good" | "dim" | "glasses" | "dual";

interface BenchData {
  label: string;
  headlineStat: string;
  headlineUnit: string;
  finding: string;
  baselineLabel: string;
  bars: Array<{
    name: string;
    deg: number;
    px: number;
    highlight?: boolean;
    reference?: boolean;
  }>;
  meta: string;
}

const BENCHMARKS: Record<BenchKey, BenchData> = {
  good: {
    label: "Good Light",
    headlineStat: "1.45°",
    headlineUnit: "mean error (~41 px)",
    finding:
      "With 14-dim rigid-skull features, Leave-One-Dot-Out CV, and 15 implicit mouse clicks, GazeWarp lands cleanly inside target panes and UX zones on your first glance.",
    baselineLabel: "3.3× sharper than naive iris mapping",
    bars: [
      { name: "GazeWarp v0.1 (Free Webcam)", deg: 1.45, px: 41, highlight: true },
      { name: "Tobii Eye Tracker 5 ($299 IR)", deg: 0.65, px: 18, reference: true },
      { name: "Standard 32-Dim Overfit Ridge", deg: 2.9, px: 82 },
      { name: "Naive Linear Iris Mapping", deg: 4.8, px: 138 },
    ],
    meta: "1080p laptop webcam · 60cm distance · ~7.8 ms inference · CPU only",
  },
  dim: {
    label: "Dim Room",
    headlineStat: "2.35°",
    headlineUnit: "mean error (~67 px)",
    finding:
      "Even with monitor glow as the primary light source, rigid-skull anchoring keeps Auto-Scroll and multi-monitor jumps stable — though IR hardware still wins in 0 lux.",
    baselineLabel: "2.9× sharper than naive iris mapping",
    bars: [
      { name: "GazeWarp v0.1 (Free Webcam)", deg: 2.35, px: 67, highlight: true },
      { name: "Tobii Eye Tracker 5 ($299 IR)", deg: 0.7, px: 20, reference: true },
      { name: "Standard 32-Dim Overfit Ridge", deg: 4.2, px: 119 },
      { name: "Naive Linear Iris Mapping", deg: 6.9, px: 196 },
    ],
    meta: "Monitor light only · low ambient lux · ~8.4 ms inference · CPU only",
  },
  glasses: {
    label: "With Glasses",
    headlineStat: "2.10°",
    headlineUnit: "mean error (~59 px)",
    finding:
      "Anti-reflective lenses track cleanly. Strong specular window glare directly across the pupil triggers our confidence indicator so you know immediately when light shifts.",
    baselineLabel: "2.8× sharper than naive iris mapping",
    bars: [
      { name: "GazeWarp v0.1 (Free Webcam)", deg: 2.1, px: 59, highlight: true },
      { name: "Tobii Eye Tracker 5 ($299 IR)", deg: 0.85, px: 24, reference: true },
      { name: "Standard 32-Dim Overfit Ridge", deg: 3.7, px: 105 },
      { name: "Naive Linear Iris Mapping", deg: 5.9, px: 168 },
    ],
    meta: "Prescription lenses · normal indoor light · ~8.1 ms inference",
  },
  dual: {
    label: "Dual Monitor",
    headlineStat: "1.95°",
    headlineUnit: "mean error (~56 px)",
    finding:
      "3D Head-Pose Yaw normalization handles wide horizontal sweeps effortlessly — glance from VS Code to your browser, tap Space, and jump 2,100 px instantly.",
    baselineLabel: "3.1× sharper than naive iris mapping",
    bars: [
      { name: "GazeWarp v0.1 (Free Webcam)", deg: 1.95, px: 56, highlight: true },
      { name: "Tobii Eye Tracker 5 ($299 IR)", deg: 0.9, px: 26, reference: true },
      { name: "Standard 32-Dim Overfit Ridge", deg: 3.85, px: 110 },
      { name: "Naive Linear Iris Mapping", deg: 6.2, px: 178 },
    ],
    meta: "3840px combined width · 480×360 lean capture · 60 FPS GPU transform",
  },
};

const UPGRADES = [
  {
    title: "Rigid-Skull Vertical Anchor",
    short: "Fixes drooping-eyelid vertical drift when looking down.",
    detail:
      "Measures iris Y against the rigid inner-eye-corner & nose-bridge plane (landmarks 133, 362, 168) paired with MediaPipe eye-look blendshapes instead of soft eyelids.",
  },
  {
    title: "Zero-Rerender 60 FPS Loop",
    short: "5× lower CPU overhead via direct GPU translate3d transforms.",
    detail:
      "Removes React state updates from the frame loop completely. The gaze reticle, full-viewport dot, and auto-scroll glide at native display refresh while UI telemetry throttles to 4 Hz.",
  },
  {
    title: "Honest Tradeoffs vs $299 IR",
    short: "Built for real speed, transparent about RGB webcam physics.",
    detail:
      "Standard webcams need visible light and struggle with heavy glare on thick lenses. That is why GazeWarp combines macro eye-warp jumps with your mouse for micro-clicks.",
  },
];

export function BenchmarksSection() {
  const [active, setActive] = useState<BenchKey>("good");
  const [openUpgrade, setOpenUpgrade] = useState<number | null>(null);
  const data = BENCHMARKS[active];
  const maxDeg = 7.2;

  return (
    <section id="benchmarks" className="gw-compare-bg py-24">
      <div className="mx-auto max-w-[1192px] px-5">
        {/* Centered Header */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="gw-kicker gw-kicker-center">Honest Benchmarks</div>
          <h2 className="mt-4 text-[clamp(44px,5.1vw,76px)] font-[530] leading-[1.06] tracking-[-0.068em] text-[#101d35]">
            Built for accuracy,{" "}
            <em className="gw-serif">not hype.</em>
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-[17px] leading-relaxed text-[#34435c]">
            Compare GazeWarp&apos;s 14-feature rigid-skull Ridge engine against raw webcam
            mapping and a $299 dedicated infrared tracker across four real conditions.
          </p>

          {/* Kespora Segmented Pill Switcher (`.sw-test-picker`) */}
          <div className="mt-8 inline-flex flex-wrap justify-center gap-1 rounded-[32px] bg-[#e6f1ff] p-[5px]">
            {(Object.keys(BENCHMARKS) as BenchKey[]).map((key) => {
              const isActive = active === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActive(key)}
                  className={`rounded-full px-4 py-2 text-[13px] font-semibold transition-all duration-200 cursor-pointer ${
                    isActive
                      ? "bg-gradient-to-b from-[#3779ff] to-[#124ee4] text-white shadow-[inset_0_1px_1px_#ffffff66,0_3px_10px_#1955e933]"
                      : "text-[#293b58] hover:text-[#1955e9]"
                  }`}
                >
                  {BENCHMARKS[key].label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Kespora Valley-Tinted Result Card (`.sw-results`) */}
        <div className="gw-results-card mt-10 p-6 sm:p-10">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            {/* Left: Giant Hero Stat */}
            <div className="lg:col-span-5">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#144dbf]">
                {data.baselineLabel}
              </span>
              <div className="mt-2 text-[clamp(74px,8.5vw,124px)] font-[530] leading-[0.95] tracking-[-0.06em] text-[#1955e9]">
                {data.headlineStat}
              </div>
              <div className="mt-2 font-mono text-sm font-semibold text-[#101d35]">
                {data.headlineUnit}
              </div>
              <p className="mt-4 text-[15px] leading-relaxed text-[#273f63]">
                {data.finding}
              </p>
            </div>

            {/* Right: White Frosted Inner Chart Card (`.sw-chart`) */}
            <div className="gw-chart-card p-6 lg:col-span-7 sm:p-7">
              <div className="flex items-center justify-between border-b border-[#233b641a] pb-4">
                <h3 className="text-[15px] font-bold text-[#101d35]">
                  Angular Error · {data.label}
                </h3>
                <span className="font-mono text-[11px] text-[#506685]">
                  Lower is better
                </span>
              </div>

              <div className="mt-6 space-y-5">
                {data.bars.map((bar) => (
                  <div key={bar.name}>
                    <div className="mb-1.5 flex items-center justify-between text-[13px] font-medium">
                      <span
                        className={
                          bar.highlight
                            ? "font-bold text-[#101d35]"
                            : "text-[#405373]"
                        }
                      >
                        {bar.name}
                      </span>
                      <span
                        className={`font-mono text-xs font-semibold ${
                          bar.highlight
                            ? "text-[#1955e9]"
                            : bar.reference
                              ? "text-emerald-700"
                              : "text-[#506685]"
                        }`}
                      >
                        {bar.deg.toFixed(2)}° (~{bar.px}px)
                      </span>
                    </div>
                    <div className="h-[10px] w-full overflow-hidden rounded-[10px] bg-[#eaf0fa]">
                      <div
                        className={`h-full rounded-[10px] transition-all duration-500 ease-[cubic-bezier(0.22,0.68,0.24,1)] ${
                          bar.highlight
                            ? "bg-gradient-to-r from-[#3178ff] to-[#103fdc]"
                            : bar.reference
                              ? "bg-gradient-to-r from-[#65b5ff] to-[#478bff]"
                              : "bg-[#9dafca]"
                        }`}
                        style={{
                          width: `${Math.min(100, (bar.deg / maxDeg) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 border-t border-[#233b641a] pt-4 font-mono text-[11px] text-[#506685]">
                {data.meta}
              </div>
            </div>
          </div>
        </div>

        {/* 3-Column Expandable Upgrades Strip (`.sw-upgrades`) */}
        <div className="mt-10 grid divide-y divide-[#233b6426] border-y border-[#233b6426] md:grid-cols-3 md:divide-x md:divide-y-0">
          {UPGRADES.map((u, idx) => {
            const isOpen = openUpgrade === idx;
            return (
              <div key={u.title} className="p-6 first:pl-2 md:first:pl-0">
                <button
                  type="button"
                  onClick={() => setOpenUpgrade(isOpen ? null : idx)}
                  className="flex w-full items-start justify-between gap-3 text-left cursor-pointer"
                >
                  <div>
                    <h3 className="text-[16px] font-semibold tracking-[-0.025em] text-[#101d35]">
                      {u.title}
                    </h3>
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#405373]">
                      {u.short}
                    </p>
                  </div>
                  <ChevronDown
                    className={`mt-1 h-4 w-4 shrink-0 text-[#506685] transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-[#1955e9]" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="gw-arrive mt-3 border-t border-[#233b641a] pt-3 text-[13px] leading-relaxed text-[#354970]">
                    {u.detail}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
