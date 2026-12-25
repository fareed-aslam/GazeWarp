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

