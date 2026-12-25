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
