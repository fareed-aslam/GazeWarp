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
