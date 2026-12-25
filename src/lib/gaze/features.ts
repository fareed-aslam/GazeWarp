import type { FaceLandmarkerResult } from "@mediapipe/tasks-vision";
import type { GazeFeatureFrame, HeadPose } from "./types";

interface Point3D {
  x: number;
  y: number;
  z: number;
}

function dist2D(a: Point3D, b: Point3D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getBlendshape(
  categories: Array<{ categoryName: string; score: number }> | undefined,
  name: string
): number {
  if (!categories) return 0;
  for (let i = 0; i < categories.length; i++) {
    if (categories[i].categoryName === name) return categories[i].score;
  }
  return 0;
}

function extractHeadPose(
  result: FaceLandmarkerResult,
  landmarks: Point3D[]
): HeadPose {
  const iod = Math.max(1e-4, dist2D(landmarks[33], landmarks[263]));
  const mat = result.facialTransformationMatrixes?.[0]?.data;

  if (mat && mat.length === 16) {
    const r00 = mat[0];
    const r10 = mat[1];
    const r20 = mat[2];
    const r21 = mat[6];
    const r22 = mat[10];

    const sy = Math.hypot(r00, r10);
    return {
      pitch: clamp(Math.atan2(r21, r22), -1.1, 1.1),
      yaw: clamp(Math.atan2(-r20, sy), -1.1, 1.1),
      roll: clamp(Math.atan2(r10, r00), -1.1, 1.1),
      depth: clamp(iod, 0.04, 0.6),
    };
  }

  const leftEye = landmarks[33];
  const rightEye = landmarks[263];
  const nose = landmarks[1];
  const faceHeight = Math.max(1e-4, dist2D(landmarks[10], landmarks[152]));
  const eyeMidX = (leftEye.x + rightEye.x) * 0.5;
  const eyeMidY = (leftEye.y + rightEye.y) * 0.5;

  return {
    pitch: clamp(((nose.y - eyeMidY) / faceHeight - 0.16) * 2.2, -1.0, 1.0),
    yaw: clamp(((nose.x - eyeMidX) / iod) * 1.4, -1.0, 1.0),
    roll: Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x),
    depth: clamp(iod, 0.04, 0.6),
  };
}

/**
 * Computes iris position normalized to the RIGID eye-corner axis (outer <-> inner),
 * avoiding drooping eyelid noise on vertical gaze.
 */
function computeRigidIris(
  outerCorner: Point3D,
  innerCorner: Point3D,
  upperLid: Point3D,
  lowerLid: Point3D,
  irisCenter: Point3D
): { x: number; y: number; ear: number } {
  const dx = innerCorner.x - outerCorner.x;
  const dy = innerCorner.y - outerCorner.y;
  const eyeWidth = Math.max(1e-5, Math.hypot(dx, dy));
  const eyeHeight = Math.max(1e-5, dist2D(upperLid, lowerLid));

  // Unit basis along eye-corner axis (u) and perpendicular (v)
  const ux = dx / eyeWidth;
  const uy = dy / eyeWidth;
  const vx = -uy;
  const vy = ux;

  const midX = (outerCorner.x + innerCorner.x) * 0.5;
  const midY = (outerCorner.y + innerCorner.y) * 0.5;

  const relX = irisCenter.x - midX;
  const relY = irisCenter.y - midY;

  return {
    x: clamp((relX * ux + relY * uy) / eyeWidth, -0.7, 0.7),
    y: clamp((relX * vx + relY * vy) / eyeWidth, -0.7, 0.7),
    ear: clamp(eyeHeight / eyeWidth, 0, 0.7),
  };
}

/**
 * Extracts a compact, low-variance 14-dimensional gaze feature vector anchored to rigid
 * skull landmarks + 3D head pose + eye blendshapes. Designed to avoid overfitting on
 * 9-point calibration while holding strong vertical (Y) and head-pose stability.
 */
export function extractGazeFeatures(
  result: FaceLandmarkerResult,
  timestamp: number
): GazeFeatureFrame | null {
  const lm = result.faceLandmarks?.[0];
  if (!lm || lm.length < 478) {
    return null;
  }

  const headPose = extractHeadPose(result, lm);

  const left = computeRigidIris(lm[33], lm[133], lm[159], lm[145], lm[468]);
  const right = computeRigidIris(lm[362], lm[263], lm[386], lm[374], lm[473]);

  const avgX = (left.x + right.x) * 0.5;
  const avgY = (left.y + right.y) * 0.5;
  const earAvg = (left.ear + right.ear) * 0.5;

  // Rigid skull reference: iris Y relative to inner-corner bridge (133-362) & nose bridge (168)
  const iod = headPose.depth;
  const bridgeY = (lm[133].y + lm[362].y + lm[168].y) / 3;
  const irisMidY = (lm[468].y + lm[473].y) * 0.5;
  const skullY = clamp((irisMidY - bridgeY) / iod, -0.6, 0.6);

  const cats = result.faceBlendshapes?.[0]?.categories;
  const blinkScore =
    (getBlendshape(cats, "eyeBlinkLeft") + getBlendshape(cats, "eyeBlinkRight")) * 0.5;

  const lookHoriz =
    (getBlendshape(cats, "eyeLookInLeft") -
      getBlendshape(cats, "eyeLookOutLeft") +
      getBlendshape(cats, "eyeLookOutRight") -
      getBlendshape(cats, "eyeLookInRight")) *
    0.5;

  const lookVert =
    (getBlendshape(cats, "eyeLookDownLeft") -
      getBlendshape(cats, "eyeLookUpLeft") +
      getBlendshape(cats, "eyeLookDownRight") -
      getBlendshape(cats, "eyeLookUpRight")) *
    0.5;

  const faceCenterX = lm[1].x - 0.5;
  const faceCenterY = lm[1].y - 0.5;

  const isBlinking = blinkScore > 0.45 || earAvg < 0.145;

  // 14 high-signal, low-collinearity features
  const features = [
    avgX,
    avgY,
    skullY,
    left.x - right.x,
    lookHoriz,
    lookVert,
    headPose.yaw,
    headPose.pitch,
    headPose.roll,
    headPose.depth,
    faceCenterX,
    faceCenterY,
    avgX * headPose.yaw,
    skullY * headPose.pitch,
  ];

  const posePenalty =
    Math.max(0, Math.abs(headPose.yaw) - 0.45) +
    Math.max(0, Math.abs(headPose.pitch) - 0.4);
  const depthScore = clamp((headPose.depth - 0.06) / 0.14, 0.2, 1.0);
  const confidence = clamp(depthScore * (1 - posePenalty * 0.9), 0.15, 0.99);

  return {
    timestamp,
    features,
    rawIrisAvg: { x: avgX, y: skullY },
    headPose,
    blinkScore,
    isBlinking,
    confidence,
    leftIrisNorm: { x: left.x, y: left.y },
    rightIrisNorm: { x: right.x, y: right.y },
  };
}
