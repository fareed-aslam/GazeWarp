export type GazeMode = "warp" | "scroll" | "heatmap" | "eyecare";

export interface HeadPose {
  pitch: number; // radians (up/down)
  yaw: number;   // radians (left/right)
  roll: number;  // radians (tilt)
  depth: number; // normalized face scale proxy
}

export interface GazeFeatureFrame {
  timestamp: number;
  features: number[];
  rawIrisAvg: { x: number; y: number };
  headPose: HeadPose;
  blinkScore: number;
  isBlinking: boolean;
  confidence: number;
  leftIrisNorm: { x: number; y: number };
  rightIrisNorm: { x: number; y: number };
}

export interface CalibrationSample {
  features: number[];
  targetX: number; // normalized [0, 1] viewport or canvas space
  targetY: number; // normalized [0, 1]
  weight: number;
  pointIndex: number;
  source: "explicit" | "implicit-click";
  timestamp: number;
}

export interface CalibrationMetrics {
  isCalibrated: boolean;
  explicitSamples: number;
  implicitSamples: number;
  meanErrorPx: number;
  angularErrorDeg: number;
  qualityLabel: "Excellent" | "Good" | "Fair" | "Uncalibrated";
}

export interface GazePoint {
  x: number; // normalized [0, 1]
  y: number; // normalized [0, 1]
  rawX: number;
  rawY: number;
  timestamp: number;
  velocity: number; // normalized units per sec
  state: "fixation" | "saccade" | "blink-hold";
}

export interface Fixation {
  id: number;
  x: number; // normalized [0, 1]
  y: number; // normalized [0, 1]
  startTime: number;
  durationMs: number;
  sampleCount: number;
}

export interface UXZoneDefinition {
  id: string;
  label: string;
  x: number; // normalized [0, 1]
  y: number;
  w: number;
  h: number;
}

export interface UXZoneMetric {
  id: string;
  label: string;
  attentionPct: number;
  fixationCount: number;
  totalDwellMs: number;
  ttffMs: number | null; // Time to First Fixation
}

export interface EyeTelemetry {
  fps: number;
  inferenceMs: number;
  blinksPerMin: number;
  totalBlinks: number;
  strainStatus: "Healthy" | "Mild Fatigue" | "Dry Eye Alert";
  headPose: HeadPose;
  confidence: number;
  isBlinking: boolean;
}
