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
