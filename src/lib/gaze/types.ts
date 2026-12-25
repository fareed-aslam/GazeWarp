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
