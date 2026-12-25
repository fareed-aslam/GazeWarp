"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowDownUp,
  Camera,
  CameraOff,
  CheckCircle2,
  Crosshair,
  Download,
  Eye,
  Flame,
  HeartPulse,
  Moon,
  MousePointerClick,
  Play,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Square,
  Sun,
  Target,
  Zap,
} from "lucide-react";
import { PhoneCameraModal } from "@/components/PhoneCameraModal";
import { GazeCalibrator } from "@/lib/gaze/calibration";
import { extractGazeFeatures } from "@/lib/gaze/features";
import { BlinkRateTracker, GazeSignalProcessor } from "@/lib/gaze/filters";
import {
  computeUXZoneMetrics,
  createSampleUXFixations,
  renderUXHeatmap,
} from "@/lib/gaze/heatmap";
import type {
  CalibrationMetrics,
  EyeTelemetry,
  Fixation,
  GazeFeatureFrame,
  GazeMode,
  GazePoint,
  UXZoneDefinition,
} from "@/lib/gaze/types";

const CALIBRATION_POINTS: Array<{ x: number; y: number; label: string }> = [
  { x: 0.1, y: 0.13, label: "Top Left" },
  { x: 0.5, y: 0.13, label: "Top Center" },
  { x: 0.9, y: 0.13, label: "Top Right" },
  { x: 0.1, y: 0.5, label: "Middle Left" },
  { x: 0.5, y: 0.5, label: "Center" },
  { x: 0.9, y: 0.5, label: "Middle Right" },
  { x: 0.1, y: 0.87, label: "Bottom Left" },
  { x: 0.5, y: 0.87, label: "Bottom Center" },
  { x: 0.9, y: 0.87, label: "Bottom Right" },
];

const UX_ZONES: UXZoneDefinition[] = [
  { id: "headline", label: "Hero Headline", x: 0.05, y: 0.1, w: 0.54, h: 0.28 },
  { id: "primary-cta", label: "Primary CTA", x: 0.05, y: 0.52, w: 0.28, h: 0.2 },
  { id: "secondary-cta", label: "Secondary CTA", x: 0.34, y: 0.52, w: 0.24, h: 0.2 },
  { id: "visual-card", label: "Live Metric Card", x: 0.61, y: 0.14, w: 0.35, h: 0.56 },
  { id: "trust-strip", label: "Social Proof Strip", x: 0.05, y: 0.76, w: 0.91, h: 0.2 },
];

const SIM_WAYPOINTS: Record<GazeMode, Array<[number, number, number]>> = {
  warp: [
    [0.18, 0.34, 1450],
    [0.52, 0.42, 1550],
    [0.83, 0.3, 1400],
    [0.82, 0.72, 1450],
    [0.2, 0.68, 1450],
    [0.5, 0.55, 1350],
  ],
  scroll: [
    [0.48, 0.36, 1100],
    [0.52, 0.6, 1000],
    [0.49, 0.86, 2200],
    [0.51, 0.9, 1900],
    [0.46, 0.48, 1300],
    [0.5, 0.13, 1700],
  ],
  heatmap: [
    [0.28, 0.22, 850],
    [0.48, 0.24, 780],
    [0.22, 0.62, 1050],
    [0.74, 0.4, 1050],
    [0.77, 0.56, 850],
    [0.44, 0.62, 820],
    [0.52, 0.85, 900],
  ],
  eyecare: [
    [0.5, 0.48, 1250],
    [0.24, 0.3, 1150],
    [0.76, 0.3, 1150],
    [0.76, 0.72, 1150],
    [0.24, 0.72, 1150],
  ],
};

const READER_PARAGRAPHS = [
  {
    heading: "01 · Rigid-Skull Vertical Anchor",
    body: "When you look downward, your upper eyelid droops over the pupil — destroying naive webcam vertical accuracy. GazeWarp anchors vertical iris measurements to rigid inner-eye-corner and nose-bridge landmarks combined with eye-look blendshapes.",
  },
  {
    heading: "02 · 14-Feature Low-Variance Basis + LODO-CV",
    body: "Instead of overfitting 30+ noisy dimensions on 9 calibration dots, GazeWarp extracts 14 orthogonal pose + iris + blendshape features and runs Leave-One-Dot-Out Cross-Validation in under 8ms to pick the exact optimal Ridge lambda for your lighting.",
  },
  {
    heading: "03 · Zero-Rerender 60 FPS GPU Transform Loop",
    body: "The gaze reticle, full-viewport dot, virtual cursor, and smooth auto-scroll are driven directly via GPU-composited translate3d transforms inside requestAnimationFrame — keeping CPU utilization low and latency razor-sharp.",
  },
  {
    heading: "04 · Implicit Click-to-Calibrate",
    body: "Every time you click a UI button or link, your eyes are already fixated on that exact pixel. GazeWarp silently blends stable click samples into your personal model so tracking stays accurate even as your posture shifts.",
  },
  {
