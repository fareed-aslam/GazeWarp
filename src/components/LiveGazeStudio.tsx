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
    heading: "05 · One-Euro Adaptive Filter + Blink Hold",
    body: "Steady reading fixations lock tightly with a micro-deadband to eliminate sensor tremor, while fast saccadic eye jumps across monitors snap instantaneously. Blinking freezes the coordinate so your cursor never dives downward.",
  },
];

type TrackingSource = "simulated" | "loading-webcam" | "webcam";

export function LiveGazeStudio() {
  const [mode, setMode] = useState<GazeMode>("warp");
  const [source, setSource] = useState<TrackingSource>("simulated");
  const [cameraKind, setCameraKind] = useState<"laptop" | "phone">("laptop");
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [availableDevices, setAvailableDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [isDark, setIsDark] = useState(false);
  const [showGlobalDot, setShowGlobalDot] = useState(true);
  const [camError, setCamError] = useState<string | null>(null);

  // Throttled UI telemetry (updated ~4x/sec instead of 60x/sec -> massive CPU savings)
  const [gazeUi, setGazeUi] = useState<{
    x: number;
    y: number;
    velocity: number;
    state: GazePoint["state"];
    pane: string;
  }>({
    x: 0.5,
    y: 0.45,
    velocity: 0,
    state: "fixation",
    pane: "Browser · localhost:3005",
  });

  // Virtual cursor & jump feedback
  const [virtualCursor, setVirtualCursor] = useState({ x: 0.16, y: 0.24 });
  const [warpRing, setWarpRing] = useState<{ x: number; y: number; key: number } | null>(
    null
  );
  const [lastJumpStats, setLastJumpStats] = useState<{ px: number; pane: string } | null>(
    null
  );
  const [implicitEnabled, setImplicitEnabled] = useState(true);

  // Calibration state (valid-frame gated!)
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [calIndex, setCalIndex] = useState(0);
  const [calProgress, setCalProgress] = useState(0);
  const [calFaceLocked, setCalFaceLocked] = useState(false);
  const [calMetrics, setCalMetrics] = useState<CalibrationMetrics>({
    isCalibrated: false,
    explicitSamples: 0,
    implicitSamples: 0,
    meanErrorPx: 0,
    angularErrorDeg: 0,
    qualityLabel: "Uncalibrated",
  });

  // Telemetry state
  const [telemetry, setTelemetry] = useState<EyeTelemetry>({
    fps: 30,
    inferenceMs: 7.8,
    blinksPerMin: 16,
    totalBlinks: 4,
    strainStatus: "Healthy",
    headPose: { pitch: 0.03, yaw: -0.02, roll: 0.01, depth: 0.16 },
    confidence: 0.95,
    isBlinking: false,
  });

  // Auto-scroll UI badge (throttled)
  const [scrollStateText, setScrollStateText] = useState("Neutral Reading Zone");

  // UX Heatmap Lab state
  const [isRecordingUX, setIsRecordingUX] = useState(false);
  const [uxSessionStart, setUxSessionStart] = useState<number>(() => Date.now());
  const [fixations, setFixations] = useState<Fixation[]>(() =>
    createSampleUXFixations(Date.now() - 5500)
  );
  const [showHeatmapLayer, setShowHeatmapLayer] = useState(true);
  const [showScanpathLayer, setShowScanpathLayer] = useState(true);
  const [heatmapOpacity, setHeatmapOpacity] = useState(0.84);
  const [validationErrorPx, setValidationErrorPx] = useState<number | null>(null);

  // Direct DOM refs for ZERO-RERENDER 60 FPS motion
  const stageRef = useRef<HTMLDivElement | null>(null);
  const reticleRef = useRef<HTMLDivElement | null>(null);
  const globalDotRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const calPreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const heatmapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const phonePcRef = useRef<RTCPeerConnection | null>(null);
  const activePhoneRoomRef = useRef<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const landmarkerRef = useRef<any>(null);
  const rafRef = useRef<number | null>(null);

  const calibratorRef = useRef(new GazeCalibrator());
  const processorRef = useRef(new GazeSignalProcessor(1.45, 1.15));
  const blinkTrackerRef = useRef(new BlinkRateTracker());
  const latestFeatureRef = useRef<GazeFeatureFrame | null>(null);
  const calCaptureFramesRef = useRef<number[][]>([]);
  const calSettleStartRef = useRef<number>(0);
  const isCalibratingRef = useRef(false);
  const calIndexRef = useRef(0);
  const isRecordingUXRef = useRef(false);
  const modeRef = useRef<GazeMode>("warp");
  const showGlobalDotRef = useRef(true);
  const gazeRef = useRef<GazePoint>({
    x: 0.5,
    y: 0.45,
    rawX: 0.5,
    rawY: 0.45,
    timestamp: 0,
    velocity: 0,
    state: "fixation",
  });
  const viewportGazeRef = useRef<{ x: number; y: number }>({ x: 0.5, y: 0.5 });

  useEffect(() => {
    isCalibratingRef.current = isCalibrating;
  }, [isCalibrating]);

  useEffect(() => {
    calIndexRef.current = calIndex;
    calSettleStartRef.current = performance.now();
    calCaptureFramesRef.current = [];
  }, [calIndex, isCalibrating]);

  useEffect(() => {
    isRecordingUXRef.current = isRecordingUX;
  }, [isRecordingUX]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    showGlobalDotRef.current = showGlobalDot;
  }, [showGlobalDot]);

  /**
   * Moves stage reticle & full-viewport dot directly via GPU translate3d (zero React re-renders!)
   */
  const paintReticleDirect = useCallback(
    (stageX: number, stageY: number, vpX?: number, vpY?: number) => {
      const reticle = reticleRef.current;
      const stage = stageRef.current;
      if (reticle && stage) {
        const px = stageX * stage.clientWidth;
        const py = stageY * stage.clientHeight;
        reticle.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, -50%)`;
      }

      const gDot = globalDotRef.current;
      if (gDot && vpX !== undefined && vpY !== undefined && showGlobalDotRef.current) {
        const gpx = vpX * window.innerWidth;
        const gpy = vpY * window.innerHeight;
        gDot.style.transform = `translate3d(${gpx}px, ${gpy}px, 0) translate(-50%, -50%)`;
      }
    },
    []
  );

  // Trigger cursor teleport to current gaze coordinates
  const triggerWarp = useCallback(() => {
    const current = gazeRef.current;
    const stageEl = stageRef.current;
    const w = stageEl?.clientWidth ?? 900;
    const h = stageEl?.clientHeight ?? 440;

    setVirtualCursor((prev) => {
      const distPx = Math.round(
        Math.hypot((current.x - prev.x) * w, (current.y - prev.y) * h)
      );
      const pane =
        current.x < 0.34
          ? "VS Code Editor"
          : current.x < 0.68
            ? "Browser Preview"
            : "Terminal Pane";
      setLastJumpStats({ px: distPx, pane });
      return { x: current.x, y: current.y };
    });

    setWarpRing({ x: current.x, y: current.y, key: Date.now() });
  }, []);

  // Space hotkey for Gaze-Warp
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isCalibratingRef.current) return;
      if (e.code === "Space" && modeRef.current === "warp") {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON") return;
        e.preventDefault();
        triggerWarp();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [triggerWarp]);

  const refreshVideoDevices = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) {
      return;
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      setAvailableDevices(devices.filter((d) => d.kind === "videoinput"));
    } catch {
      // Ignore permission restriction before camera access
    }
  }, []);

  const stopWebcam = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (phonePcRef.current) {
      phonePcRef.current.close();
      phonePcRef.current = null;
    }
    if (activePhoneRoomRef.current) {
      const roomToClose = activePhoneRoomRef.current;
      activePhoneRoomRef.current = null;
      fetch("/api/phone-signal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "close", room: roomToClose }),
      }).catch(() => {});
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraKind("laptop");
    setSource("simulated");
    setIsCalibrating(false);
  }, []);

  const attachStreamToLandmarker = useCallback(
    async (stream: MediaStream, kind: "laptop" | "phone", forceRecalibrate = false) => {
      streamRef.current = stream;
      if (videoRef.current) {
        const videoEl = videoRef.current;
        videoEl.srcObject = stream;
        if (videoEl.readyState < 1 || videoEl.videoWidth === 0) {
          await new Promise<void>((resolve) => {
            const onReady = () => {
              videoEl.removeEventListener("loadedmetadata", onReady);
              resolve();
            };
            videoEl.addEventListener("loadedmetadata", onReady);
            window.setTimeout(resolve, 2500);
          });
        }
        await videoEl.play().catch(() => {});
      }

      if (!landmarkerRef.current) {
        const vision = await import("@mediapipe/tasks-vision");
        const fileset = await vision.FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm"
        );
        const modelUrl =
          "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

        try {
          landmarkerRef.current = await vision.FaceLandmarker.createFromOptions(
            fileset,
            {
              baseOptions: { modelAssetPath: modelUrl, delegate: "GPU" },
              runningMode: "VIDEO",
              numFaces: 1,
              outputFaceBlendshapes: true,
              outputFacialTransformationMatrixes: true,
            }
          );
        } catch {
          landmarkerRef.current = await vision.FaceLandmarker.createFromOptions(
            fileset,
            {
              baseOptions: { modelAssetPath: modelUrl, delegate: "CPU" },
              runningMode: "VIDEO",
              numFaces: 1,
              outputFaceBlendshapes: true,
              outputFacialTransformationMatrixes: true,
            }
          );
        }
      }

      if (forceRecalibrate) {
        calibratorRef.current.reset();
        setCalMetrics(calibratorRef.current.getMetrics());
      }

      processorRef.current.reset();
      blinkTrackerRef.current.reset();
      setCameraKind(kind);
      setSource("webcam");

      if (forceRecalibrate || !calibratorRef.current.isCalibrated()) {
        setCalIndex(0);
        setCalProgress(0);
        calCaptureFramesRef.current = [];
        calSettleStartRef.current = performance.now();
        setIsCalibrating(true);
      }
    },
    []
  );

  // Start real MediaPipe webcam (laptop or selected USB/Virtual camera) at lean 480x360
  const startWebcam = useCallback(
    async (overrideDeviceId?: string) => {
      setCamError(null);
      setSource("loading-webcam");

      if (phonePcRef.current) {
        phonePcRef.current.close();
        phonePcRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      const targetDevice = overrideDeviceId ?? selectedDeviceId;

      try {
        const videoConstraints: MediaTrackConstraints = targetDevice
          ? {
              deviceId: { exact: targetDevice },
              width: { ideal: 480 },
              height: { ideal: 360 },
              frameRate: { ideal: 30 },
            }
          : {
              width: { ideal: 480 },
              height: { ideal: 360 },
              facingMode: "user",
              frameRate: { ideal: 30 },
            };

        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        });

        const activeTrack = stream.getVideoTracks()[0];
        const actualDeviceId = activeTrack?.getSettings().deviceId ?? targetDevice ?? "";
        if (actualDeviceId) setSelectedDeviceId(actualDeviceId);
        refreshVideoDevices();

        await attachStreamToLandmarker(
          stream,
          "laptop",
          Boolean(overrideDeviceId && overrideDeviceId !== selectedDeviceId)
        );
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Could not access webcam. Check browser camera permissions.";
        setCamError(msg);
        stopWebcam();
      }
    },
    [selectedDeviceId, refreshVideoDevices, attachStreamToLandmarker, stopWebcam]
  );

  // Handle incoming P2P WebRTC Phone Camera Stream
  const handlePhoneStreamReady = useCallback(
    async (
      stream: MediaStream,
      pc: RTCPeerConnection,
      roomCode: string
    ) => {
      setCamError(null);
      setSource("loading-webcam");

      if (phonePcRef.current) {
        phonePcRef.current.close();
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }

      phonePcRef.current = pc;
      activePhoneRoomRef.current = roomCode;

      pc.onconnectionstatechange = () => {
        if (
          pc.connectionState === "disconnected" ||
          pc.connectionState === "failed" ||
          pc.connectionState === "closed"
        ) {
          setCamError("Phone camera stream disconnected.");
          stopWebcam();
        }
      };

      try {
        // Switching to a phone lens changes camera angle, so trigger fresh 9-point calibration
        await attachStreamToLandmarker(stream, "phone", true);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to start MediaPipe on phone feed.";
        setCamError(msg);
        stopWebcam();
      }
    },
    [attachStreamToLandmarker, stopWebcam]
  );

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (phonePcRef.current) phonePcRef.current.close();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Main real-time webcam inference loop (ZERO React setState per frame!)
  useEffect(() => {
    if (source !== "webcam") return;

    let active = true;
    let frameCount = 0;
    let fpsStart = performance.now();
    let lastVideoTime = -1;
    let lastUiEmit = 0;
    let lastCalUiEmit = 0;
    const TARGET_CLEAN_FRAMES = 18;
    const SETTLE_MS = 220;

    const tick = () => {
      if (!active) return;

      const video = videoRef.current;
      const landmarker = landmarkerRef.current;

      if (
        video &&
        landmarker &&
        video.readyState >= 2 &&
        video.videoWidth > 0 &&
        video.videoHeight > 0
      ) {
        const now = performance.now();
        if (video.currentTime !== lastVideoTime) {
          lastVideoTime = video.currentTime;
          const t0 = performance.now();
          const result = landmarker.detectForVideo(video, now);
          const inferMs = performance.now() - t0;

          const feat = extractGazeFeatures(result, now);
          if (!feat && isCalibratingRef.current) {
            if (now - lastCalUiEmit > 160) {
              lastCalUiEmit = now;
              setCalFaceLocked(false);
            }
          }

          // Always paint mini live preview during calibration so user sees Phone/Laptop feed
          const cCanvas = calPreviewCanvasRef.current;
          if (cCanvas && isCalibratingRef.current) {
            const cCtx = cCanvas.getContext("2d");
            if (cCtx) {
              const cw = cCanvas.width;
              const ch = cCanvas.height;
              cCtx.save();
              cCtx.scale(-1, 1);
              cCtx.drawImage(video, -cw, 0, cw, ch);
              cCtx.restore();
              if (feat) {
                const lms = result.faceLandmarks?.[0];
                if (lms && lms.length >= 478) {
                  for (const irisIdx of [468, 473]) {
                    cCtx.beginPath();
                    cCtx.arc((1 - lms[irisIdx].x) * cw, lms[irisIdx].y * ch, 4, 0, Math.PI * 2);
                    cCtx.strokeStyle = "#34d399";
                    cCtx.lineWidth = 1.8;
                    cCtx.stroke();
                  }
                }
              }
            }
          }

          if (feat) {
            latestFeatureRef.current = feat;

            // Valid-frame gated calibration: only records clean, settled, non-blinking frames!
            if (isCalibratingRef.current) {
              if (now - lastCalUiEmit > 120) {
                setCalFaceLocked(true);
              }
              if (!feat.isBlinking && now - calSettleStartRef.current >= SETTLE_MS) {
                calCaptureFramesRef.current.push(feat.features);
                const count = calCaptureFramesRef.current.length;
                const pct = Math.min(100, Math.round((count / TARGET_CLEAN_FRAMES) * 100));

                if (now - lastCalUiEmit > 45 || count >= TARGET_CLEAN_FRAMES) {
                  lastCalUiEmit = now;
                  setCalProgress(pct);
                }

                if (count >= TARGET_CLEAN_FRAMES) {
                  const idx = calIndexRef.current;
                  const pt = CALIBRATION_POINTS[idx];
                  calibratorRef.current.addExplicitPointBatch(
                    idx,
                    pt.x,
                    pt.y,
                    calCaptureFramesRef.current
                  );
                  calCaptureFramesRef.current = [];
                  calSettleStartRef.current = now;

                  if (idx + 1 < CALIBRATION_POINTS.length) {
                    setCalIndex(idx + 1);
                    setCalProgress(0);
                  } else {
                    const metrics = calibratorRef.current.fit(
                      window.innerWidth,
                      window.innerHeight,
                      true
                    );
                    setCalMetrics(metrics);
                    processorRef.current.reset();
                    setIsCalibrating(false);
                  }
                }
              }
            }

            // Predict viewport gaze
            let vpX = Math.max(
              0.02,
              Math.min(0.98, 0.5 - feat.rawIrisAvg.x * 2.1 - feat.headPose.yaw * 0.65)
            );
            let vpY = Math.max(
              0.02,
              Math.min(0.98, 0.5 + feat.rawIrisAvg.y * 2.0 + feat.headPose.pitch * 0.7)
            );

            if (calibratorRef.current.isCalibrated()) {
              const pred = calibratorRef.current.predict(feat.features);
              if (pred) {
                vpX = pred.x;
                vpY = pred.y;
              }
            }

            // Filter in viewport space first for buttery full-screen stability
            const { point: vpPoint, completedFixation: vpFix } =
              processorRef.current.process(vpX, vpY, now, feat.isBlinking);

            viewportGazeRef.current = { x: vpPoint.x, y: vpPoint.y };

            // Project filtered viewport gaze into stage box cleanly
            let stageX = vpPoint.x;
            let stageY = vpPoint.y;
            const rect = stageRef.current?.getBoundingClientRect();
            if (rect && rect.width > 0 && rect.height > 0) {
              const absX = vpPoint.x * window.innerWidth;
              const absY = vpPoint.y * window.innerHeight;
              stageX = Math.max(0, Math.min(1, (absX - rect.left) / rect.width));
              stageY = Math.max(0, Math.min(1, (absY - rect.top) / rect.height));
            }

            gazeRef.current = {
              ...vpPoint,
              x: stageX,
              y: stageY,
            };

            paintReticleDirect(stageX, stageY, vpPoint.x, vpPoint.y);

            if (vpFix && isRecordingUXRef.current && modeRef.current === "heatmap" && rect) {
              const fx = Math.max(
                0,
                Math.min(1, (vpFix.x * window.innerWidth - rect.left) / rect.width)
              );
              const fy = Math.max(
                0,
                Math.min(1, (vpFix.y * window.innerHeight - rect.top) / rect.height)
              );
              setFixations((prev) => [...prev.slice(-120), { ...vpFix, x: fx, y: fy }]);
            }

            const blinkStats = blinkTrackerRef.current.update(feat.isBlinking, now);

            // Draw mirrored landmark preview ONLY when Eye-Care tab is visible
            const pCanvas = previewCanvasRef.current;
            if (pCanvas && modeRef.current === "eyecare") {
              const ctx = pCanvas.getContext("2d");
              if (ctx) {
                const pw = pCanvas.width;
                const ph = pCanvas.height;
                ctx.save();
                ctx.scale(-1, 1);
                ctx.drawImage(video, -pw, 0, pw, ph);
                ctx.restore();

                const lms = result.faceLandmarks?.[0];
                if (lms && lms.length >= 478) {
                  ctx.fillStyle = "#83c6ff";
                  for (const idx of [33, 133, 159, 145, 362, 263, 386, 374, 168]) {
                    ctx.beginPath();
                    ctx.arc((1 - lms[idx].x) * pw, lms[idx].y * ph, 2.3, 0, Math.PI * 2);
                    ctx.fill();
                  }
                  for (const irisIdx of [468, 473]) {
                    const ix = (1 - lms[irisIdx].x) * pw;
                    const iy = lms[irisIdx].y * ph;
                    ctx.beginPath();
                    ctx.arc(ix, iy, 6, 0, Math.PI * 2);
                    ctx.strokeStyle = "#1955e9";
                    ctx.lineWidth = 2;
                    ctx.stroke();
                    ctx.fillStyle = "#ffffff";
                    ctx.beginPath();
                    ctx.arc(ix, iy, 2, 0, Math.PI * 2);
                    ctx.fill();
                  }
                }
              }
            }

            frameCount++;
            if (now - lastUiEmit > 240) {
              const elapsedSec = Math.max(0.1, (now - fpsStart) / 1000);
              const fps = Math.round(frameCount / elapsedSec);
              if (elapsedSec > 1.5) {
                frameCount = 0;
                fpsStart = now;
              }
              lastUiEmit = now;

              const pane =
                stageX < 0.34
                  ? "VS Code · features.ts"
                  : stageX < 0.68
                    ? "Browser · localhost:3005"
                    : "Terminal & Logs";

              setGazeUi({
                x: stageX,
                y: stageY,
                velocity: vpPoint.velocity,
                state: vpPoint.state,
                pane,
              });
              setTelemetry({
                fps: Math.min(60, Math.max(1, fps)),
                inferenceMs: Number(inferMs.toFixed(1)),
                blinksPerMin: blinkStats.blinksPerMin,
                totalBlinks: blinkStats.totalBlinks,
                strainStatus: blinkStats.strainStatus,
                headPose: feat.headPose,
                confidence: feat.confidence,
                isBlinking: feat.isBlinking,
              });
            }
          }
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      active = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [source, paintReticleDirect]);

  // Simulated Eyes loop (zero React re-renders per frame!)
  useEffect(() => {
    if (source !== "simulated") return;

    let active = true;
    let wpIndex = 0;
    let wpStart = performance.now();
    let lastSimTime = wpStart;
    let lastUiEmit = 0;
    let curX = 0.48;
    let curY = 0.42;

    const step = (now: number) => {
      if (!active) return;

      const path = SIM_WAYPOINTS[modeRef.current];
      const [tx, ty, holdMs] = path[wpIndex % path.length];

      if (now - wpStart > holdMs) {
        wpIndex = (wpIndex + 1) % path.length;
        wpStart = now;
      }

      const dt = Math.min(0.05, (now - lastSimTime) / 1000);
      lastSimTime = now;

      const ease = 1 - Math.exp(-11 * dt);
      curX += (tx - curX) * ease;
      curY += (ty - curY) * ease;

      const x = Math.max(0.03, Math.min(0.97, curX + Math.sin(now * 0.008) * 0.003));
      const y = Math.max(0.03, Math.min(0.97, curY + Math.cos(now * 0.011) * 0.003));
      const dist = Math.hypot(tx - curX, ty - curY);
      const state: GazePoint["state"] = dist > 0.06 ? "saccade" : "fixation";

      gazeRef.current = {
        x,
        y,
        rawX: curX,
        rawY: curY,
        timestamp: now,
        velocity: dist * 8,
        state,
      };

      paintReticleDirect(x, y);

      if (
        isRecordingUXRef.current &&
        modeRef.current === "heatmap" &&
        dist < 0.025 &&
        Math.floor(now / 450) !== Math.floor((now - 18) / 450)
      ) {
        setFixations((prev) => [
          ...prev.slice(-60),
          {
            id: prev.length + 1,
            x,
            y,
            startTime: now,
            durationMs: 280 + Math.round(Math.random() * 240),
            sampleCount: 10,
          },
        ]);
      }

      if (now - lastUiEmit > 240) {
        lastUiEmit = now;
        const pane =
          x < 0.34
            ? "VS Code · features.ts"
            : x < 0.68
              ? "Browser · localhost:3005"
              : "Terminal & Logs";
        setGazeUi({ x, y, velocity: dist * 8, state, pane });
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      active = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [source, paintReticleDirect]);

  // Smooth Hands-Free Auto-Scroll (zero setState per frame; throttled label only!)
  useEffect(() => {
    if (mode !== "scroll") return;

    let rafId = 0;
    let lastLabel = "";
    const tickScroll = () => {
      const el = scrollContainerRef.current;
      const g = gazeRef.current;
      let nextLabel = "Neutral Reading Zone";

      if (el && g.state !== "blink-hold") {
        if (g.y > 0.76) {
          const intensity = Math.min(1, (g.y - 0.76) / 0.22);
          const speed = 1.6 + intensity * 4.4;
          el.scrollTop += speed;
          nextLabel = `Scrolling Down · ${Math.round(speed * 60)} px/s`;
        } else if (g.y < 0.2) {
          const intensity = Math.min(1, (0.2 - g.y) / 0.18);
          const speed = 1.6 + intensity * 4.0;
          el.scrollTop -= speed;
          nextLabel = `Scrolling Up · ${Math.round(speed * 60)} px/s`;
        }
      }

      if (nextLabel !== lastLabel) {
        lastLabel = nextLabel;
        setScrollStateText(nextLabel);
      }

      rafId = requestAnimationFrame(tickScroll);
    };

    rafId = requestAnimationFrame(tickScroll);
    return () => cancelAnimationFrame(rafId);
  }, [mode]);

  // Render UX Heatmap Canvas
  useEffect(() => {
    const canvas = heatmapCanvasRef.current;
    if (!canvas || mode !== "heatmap") return;
    renderUXHeatmap(canvas, fixations, {
      showHeatmap: showHeatmapLayer,
      showScanpath: showScanpathLayer,
      opacity: heatmapOpacity,
    });
  }, [mode, fixations, showHeatmapLayer, showScanpathLayer, heatmapOpacity]);

  // Global Implicit Click-to-Calibrate (works on ANY click across the page when calibrated!)
  useEffect(() => {
    if (source !== "webcam" || !implicitEnabled) return;

    const onWindowClick = (e: MouseEvent) => {
      if (isCalibratingRef.current) return;
      const feat = latestFeatureRef.current;
      if (!feat || feat.isBlinking || !calibratorRef.current.isCalibrated()) return;

      const vx = e.clientX / window.innerWidth;
      const vy = e.clientY / window.innerHeight;
      calibratorRef.current.addImplicitClickSample(
        feat.features,
        vx,
        vy,
        window.innerWidth,
        window.innerHeight
      );
      setCalMetrics(calibratorRef.current.getMetrics());
    };

    window.addEventListener("click", onWindowClick, { passive: true });
    return () => window.removeEventListener("click", onWindowClick);
  }, [source, implicitEnabled]);

  const toggleUXRecording = () => {
    if (!isRecordingUX) {
      setFixations([]);
      setUxSessionStart(performance.now());
      setIsRecordingUX(true);
    } else {
      const finalFix = processorRef.current.flushActiveFixation();
      if (finalFix) {
        setFixations((prev) => [...prev, finalFix]);
      }
      setIsRecordingUX(false);
    }
  };

  const exportHeatmapPng = () => {
    const canvas = heatmapCanvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `gazewarp-ux-heatmap-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const exportUXJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      source,
      calibration: calMetrics,
      zoneMetrics,
      fixations,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = `gazewarp-ux-report-${Date.now()}.json`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
  };

  const zoneMetrics = useMemo(
    () => computeUXZoneMetrics(fixations, UX_ZONES, uxSessionStart),
    [fixations, uxSessionStart]
  );

  // Light vs Dark window tokens matching Kespora `.sw-window`
  const winBg = isDark ? "bg-[#111216fa] text-slate-100" : "bg-[#fafbfcf5] text-[#101d35]";
  const sideBg = isDark
    ? "bg-[#101418b5] border-white/10"
    : "bg-[#eaf5ffad] border-[#14272d1c]";
  const panelBg = isDark
    ? "bg-[#1a1c20] border-white/10 text-slate-100"
    : "bg-white border-[#14272d18] text-[#101d35]";
  const mutedText = isDark ? "text-slate-400" : "text-[#405373]";

  return (
    <div id="demo" className="relative mx-auto mt-10 w-[min(1020px,92%)] pb-14">
      {/* Offscreen active video element (never display:none so remote WebRTC phone frames decode at full 30 FPS) */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className="pointer-events-none fixed -left-[9999px] top-0 h-px w-px opacity-0"
      />

      {/* Full-Viewport Floating Gaze Dot (when real webcam is active & calibrated) */}
      {source === "webcam" && calMetrics.isCalibrated && showGlobalDot && !isCalibrating && (
        <div
          ref={globalDotRef}
          className="pointer-events-none fixed left-0 top-0 z-50 h-7 w-7 rounded-full border-2 border-[#1955e9] bg-[#1955e9]/15 shadow-[0_0_20px_rgba(25,85,233,0.45)] will-change-transform"
        >
          <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#1955e9]" />
        </div>
      )}

      {/* Full-Viewport 9-Point Valid-Frame-Gated Calibration Overlay */}
      {isCalibrating && (
        <div className="fixed inset-0 z-50 bg-[#0b1526]/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-xl flex-col items-center px-4 pt-7 text-center text-white">
            <span className="rounded-full border border-[#83c6ff]/35 bg-[#1955e9]/25 px-3.5 py-1 font-mono text-xs text-[#8fcaff]">
              {cameraKind === "phone" ? "PHONE CAM" : "LAPTOP CAM"} · 9-POINT CALIBRATION · DOT{" "}
              {calIndex + 1} / {CALIBRATION_POINTS.length}
            </span>
            <h3 className="mt-2.5 text-xl font-semibold tracking-tight">
              Stare directly at the pulsing blue dot
            </h3>
            <div className="mt-3 flex items-center gap-3 rounded-2xl border border-white/15 bg-white/5 p-2 pr-3.5">
              <canvas
                ref={calPreviewCanvasRef}
                width={108}
                height={81}
                className="h-[62px] w-[84px] rounded-xl bg-black object-cover"
              />
              <div className="text-left text-xs">
                <div
                  className={`font-semibold ${
                    calFaceLocked ? "text-emerald-300" : "text-amber-300"
                  }`}
                >
                  {calFaceLocked
                    ? `✓ Eyes locked via ${cameraKind === "phone" ? "Phone Camera" : "Webcam"}`
                    : `Position your eyes in ${cameraKind === "phone" ? "Phone Camera" : "Webcam"} view...`}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Only clean non-blinking frames count · LODO-CV auto-tuned
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsCalibrating(false)}
              className="mt-3 rounded-full border border-white/20 px-3.5 py-1 text-xs text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              Cancel
            </button>
          </div>

          {CALIBRATION_POINTS.map((pt, idx) => {
            const isActive = idx === calIndex;
            const isDone = idx < calIndex;
            return (
              <div
                key={pt.label}
                style={{ left: `${pt.x * 100}%`, top: `${pt.y * 100}%` }}
                className="fixed -translate-x-1/2 -translate-y-1/2"
              >
                <div
                  className={`relative flex items-center justify-center rounded-full transition-all duration-300 ${
                    isActive
                      ? "h-12 w-12 bg-[#1955e9]/25 ring-2 ring-[#83c6ff]"
                      : isDone
                        ? "h-4 w-4 bg-emerald-400/40"
                        : "h-3.5 w-3.5 bg-white/15"
                  }`}
                >
                  {isActive && (
                    <svg className="absolute inset-0 h-12 w-12 -rotate-90">
                      <circle
                        cx="24"
                        cy="24"
                        r="21"
                        fill="none"
                        stroke="#83c6ff"
                        strokeWidth="3"
                        strokeDasharray={132}
                        strokeDashoffset={132 - (132 * calProgress) / 100}
                      />
                    </svg>
                  )}
                  <span
                    className={`rounded-full ${
                      isActive
                        ? "h-3 w-3 bg-white shadow-[0_0_16px_#83c6ff]"
                        : isDone
                          ? "h-2 w-2 bg-emerald-400"
                          : "h-1.5 w-1.5 bg-white/40"
                    }`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Exact Kespora Multi-Ring Frosted App Window */}
      <div className={`gw-window relative overflow-hidden transition-colors duration-300 ${winBg}`}>
        {/* Concave-Ear Dynamic Top Notch */}
        <div className="flex items-start justify-center">
          <div className="gw-notch flex items-center justify-center gap-3 px-5 text-[11px] font-medium text-white shadow-lg">
            <span
              className={`h-2 w-2 rounded-full ${
                source === "webcam"
                  ? "animate-pulse bg-emerald-400"
                  : source === "loading-webcam"
                    ? "animate-ping bg-amber-400"
                    : "bg-[#83c6ff]"
              }`}
            />
            <span className="font-mono text-[11px] tracking-tight text-[#d8ecff]">
              {source === "webcam"
                ? `${cameraKind === "phone" ? "PHONE CAM" : "LIVE"} · ${telemetry.fps} FPS · ${telemetry.inferenceMs}ms`
                : source === "loading-webcam"
                  ? "LOADING MEDIAPIPE..."
                  : `SIMULATED · ${gazeUi.state.toUpperCase()}`}
            </span>
            {/* Animated Kespora-style mini waveform bars */}
            <div className="flex h-3.5 items-center gap-[2.5px]">
              {[0.55, 1, 0.72, 0.9, 0.48].map((h, i) => (
                <span
                  key={i}
                  style={{
                    height: `${Math.round(h * 14)}px`,
                    animationDelay: `${i * 0.14}s`,
                  }}
                  className="gw-wave-bar w-[2px] rounded-full bg-[#83c6ff]"
                />
              ))}
            </div>
            {calMetrics.isCalibrated && (
              <span className="hidden rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] text-emerald-300 sm:inline-block">
                {calMetrics.angularErrorDeg}°
              </span>
            )}
          </div>
        </div>

        {/* Window Main Split: Sidebar (Kespora-style) + Interactive Stage */}
        <div className="grid md:grid-cols-[224px_1fr]">
          {/* Sidebar */}
          <aside className={`flex flex-col justify-between border-b p-4 md:border-b-0 md:border-r ${sideBg}`}>
            <div>
              <div className="flex items-center justify-between pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1955e9] text-white shadow-sm">
                    <Eye className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-sm font-bold tracking-tight">GazeWarp</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDark((d) => !d)}
                  title="Toggle light/dark appearance"
                  className={`flex h-7 w-7 items-center justify-center rounded-full border transition cursor-pointer ${
                    isDark
                      ? "border-white/15 bg-white/10 text-amber-300 hover:bg-white/20"
                      : "border-[#14272d1c] bg-white/80 text-[#293b58] hover:bg-white"
                  }`}
                >
                  {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                </button>
              </div>

              {/* Camera Action Buttons */}
              <div className="mt-1 space-y-1.5">
                {source === "webcam" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setCalIndex(0);
                        setCalProgress(0);
                        setIsCalibrating(true);
                      }}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1955e9] px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1047d3] cursor-pointer"
                    >
                      <Target className="h-3.5 w-3.5" />
                      {calMetrics.isCalibrated ? "Recalibrate (9-Pt)" : "Calibrate Now"}
                    </button>
                    <button
                      type="button"
                      onClick={stopWebcam}
                      className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                        isDark
                          ? "border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
                          : "border-[#14272d1c] bg-white/80 text-[#293b58] hover:bg-white"
                      }`}
                    >
                      <CameraOff className="h-3.5 w-3.5" />
                      Stop {cameraKind === "phone" ? "Phone Cam" : "Camera"}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={source === "loading-webcam"}
                    onClick={() => startWebcam()}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1955e9] px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1047d3] disabled:opacity-60 cursor-pointer"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    {source === "loading-webcam" ? "Loading WASM..." : "Enable Webcam"}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowPhoneModal(true)}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    cameraKind === "phone" && source === "webcam"
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-600"
                      : isDark
                        ? "border-white/15 bg-white/5 text-blue-300 hover:bg-white/10"
                        : "border-[#1955e9]/25 bg-white/90 text-[#1955e9] hover:bg-white"
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  {cameraKind === "phone" && source === "webcam"
                    ? "Phone Cam Connected"
                    : "Use Phone Cam (QR)"}
                </button>
              </div>

              {/* Mode Navigation */}
              <div className="mt-4 space-y-1">
                <div className={`px-2 pb-1 font-mono text-[10px] font-semibold uppercase tracking-wider ${mutedText}`}>
                  Modes
                </div>
                {(
                  [
                    { id: "warp", label: "Gaze-Warp Cursor", icon: Zap },
                    { id: "scroll", label: "Auto-Scroll Reader", icon: ArrowDownUp },
                    { id: "heatmap", label: "UX Heatmap Lab", icon: Flame },
                    { id: "eyecare", label: "Eye-Care & Landmarks", icon: HeartPulse },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = mode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setMode(tab.id)}
                      className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "bg-[#1955e9] text-white shadow-sm"
                          : isDark
                            ? "text-slate-300 hover:bg-white/10"
                            : "text-[#293b58] hover:bg-white/75"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sidebar Bottom Toggles */}
            <div className="mt-4 space-y-2 border-t border-current/10 pt-3 text-[11px]">
              <button
                type="button"
                onClick={() => setImplicitEnabled((v) => !v)}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 font-medium transition cursor-pointer ${
                  isDark ? "hover:bg-white/10" : "hover:bg-white/70"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <MousePointerClick className="h-3.5 w-3.5 text-[#1955e9]" />
                  Click-Calibrate
                </span>
                <span className="font-mono text-[10px] text-[#1955e9]">
                  {implicitEnabled ? `ON${calMetrics.implicitSamples > 0 ? ` +${calMetrics.implicitSamples}` : ""}` : "OFF"}
                </span>
              </button>

              {source === "webcam" && calMetrics.isCalibrated && (
                <button
                  type="button"
                  onClick={() => setShowGlobalDot((v) => !v)}
                  className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 font-medium transition cursor-pointer ${
                    isDark ? "hover:bg-white/10" : "hover:bg-white/70"
                  }`}
                >
                  <span>Full-Screen Dot</span>
                  <span className="font-mono text-[10px] text-[#1955e9]">
                    {showGlobalDot ? "ON" : "OFF"}
                  </span>
                </button>
              )}

              <div className={`flex items-center gap-1.5 px-2 pt-1 text-[10px] ${mutedText}`}>
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                RAM-only · 0 bytes uploaded
              </div>
            </div>
          </aside>

          {/* Interactive Stage */}
          <div
            ref={stageRef}
            className="relative min-h-[465px] overflow-hidden p-4 sm:p-5"
          >
            {camError && (
              <div className="mb-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-600">
                <strong>Camera Note:</strong> {camError} — Running in Simulated Eyes mode.
              </div>
            )}

            {/* Zero-Rerender GPU-Composited Gaze Reticle */}
            <div
              ref={reticleRef}
              style={{
                display: mode !== "heatmap" || isRecordingUX ? "flex" : "none",
                transform: "translate3d(260px, 200px, 0) translate(-50%, -50%)",
              }}
              className="pointer-events-none absolute left-0 top-0 z-30 h-11 w-11 items-center justify-center rounded-full border-2 border-[#1955e9] bg-[#1955e9]/15 shadow-[0_0_24px_rgba(25,85,233,0.45)] will-change-transform"
            >
              <span className="h-2 w-2 rounded-full bg-[#1955e9]" />
            </div>

            {/* MODE 1: GAZE-WARP CURSOR */}
            {mode === "warp" && (
              <div className="relative flex min-h-[430px] flex-col justify-between gap-3">
                {/* Virtual Cursor + Shockwave */}
                <div
                  style={{
                    left: `${virtualCursor.x * 100}%`,
                    top: `${virtualCursor.y * 100}%`,
                  }}
                  className="pointer-events-none absolute z-30 -translate-x-1 -translate-y-1 transition-all duration-100 ease-out"
                >
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    className="drop-shadow-[0_2px_8px_rgba(16,29,53,0.45)]"
                  >
                    <path
                      d="M4 2L19 12.5L11.8 14L8.5 21L4 2Z"
                      fill="#1955e9"
                      stroke="#ffffff"
                      strokeWidth="1.8"
                    />
                  </svg>
                </div>

                {warpRing && (
                  <div
                    key={warpRing.key}
                    style={{
                      left: `${warpRing.x * 100}%`,
                      top: `${warpRing.y * 100}%`,
                    }}
                    className="animate-warp-pulse pointer-events-none absolute z-20 h-14 w-14 rounded-full border-2 border-[#1955e9]"
                  />
                )}

                <div className="grid flex-1 gap-3 md:grid-cols-3">
                  {/* Pane 1 */}
                  <div
                    className={`rounded-2xl border p-3.5 transition ${panelBg} ${
                      gazeUi.x < 0.34 ? "ring-2 ring-[#1955e9]/50" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between border-b border-current/10 pb-2 text-[11px]">
                      <span className="font-mono font-semibold text-[#1955e9]">
                        VS Code · features.ts
                      </span>
                      <span className={`font-mono text-[10px] ${mutedText}`}>MON 1</span>
                    </div>
                    <pre className={`mt-2.5 overflow-hidden font-mono text-[10.5px] leading-5 ${mutedText}`}>
{`// 14-dim rigid-skull vector
const features = [
  avgX, avgY, skullY,
  lookHoriz, lookVert,
  yaw, pitch, roll, depth
];

// Press SPACE to warp cursor
native.setCursorPos(px, py);`}
                    </pre>
                  </div>

                  {/* Pane 2 */}
                  <div
                    className={`rounded-2xl border p-3.5 transition ${panelBg} ${
                      gazeUi.x >= 0.34 && gazeUi.x < 0.68 ? "ring-2 ring-[#1955e9]/50" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between border-b border-current/10 pb-2 text-[11px]">
                      <span className="font-mono font-semibold text-emerald-600">
                        Browser · Preview
                      </span>
                      <span className={`font-mono text-[10px] ${mutedText}`}>MON 2</span>
                    </div>
                    <div className="mt-3 space-y-2.5">
                      <div className={`rounded-xl border p-2.5 ${isDark ? "border-white/10 bg-black/30" : "border-[#14272d12] bg-[#f4f9ff]"}`}>
                        <div className={`text-[10px] ${mutedText}`}>Active Focus Pane</div>
                        <div className="mt-0.5 font-mono text-xs font-bold">{gazeUi.pane}</div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className={`rounded-xl border p-2.5 ${isDark ? "border-white/10 bg-black/30" : "border-[#14272d12] bg-[#f4f9ff]"}`}>
                          <div className={`text-[10px] ${mutedText}`}>Last Jump</div>
                          <div className="font-mono text-xs font-bold text-[#1955e9]">
                            {lastJumpStats ? `${lastJumpStats.px} px` : "Ready"}
                          </div>
                        </div>
                        <div className={`rounded-xl border p-2.5 ${isDark ? "border-white/10 bg-black/30" : "border-[#14272d12] bg-[#f4f9ff]"}`}>
                          <div className={`text-[10px] ${mutedText}`}>Inference</div>
                          <div className="font-mono text-xs font-bold text-emerald-600">
                            {telemetry.inferenceMs} ms
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Pane 3 */}
                  <div
                    className={`rounded-2xl border p-3.5 transition ${panelBg} ${
                      gazeUi.x >= 0.68 ? "ring-2 ring-[#1955e9]/50" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between border-b border-current/10 pb-2 text-[11px]">
                      <span className="font-mono font-semibold text-amber-600">
                        Telemetry Log
                      </span>
                      <span className={`font-mono text-[10px] ${mutedText}`}>MON 3</span>
                    </div>
                    <div className={`mt-2.5 space-y-1.5 font-mono text-[10.5px] ${mutedText}`}>
                      <div className="text-emerald-600">✓ 14-dim LODO-CV active</div>
                      <div className="text-[#1955e9]">✓ 0-rerender 60 FPS loop</div>
                      <div>
                        gaze=({Math.round(gazeUi.x * 100)}%, {Math.round(gazeUi.y * 100)}%)
                      </div>
                      {lastJumpStats && (
                        <div className="rounded-lg bg-[#1955e9]/10 px-2 py-1 text-[#1955e9]">
                          ⚡ {lastJumpStats.px}px → {lastJumpStats.pane}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom Action Strip */}
                <div className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 ${panelBg}`}>
                  <span className={`text-xs ${mutedText}`}>
                    Look at any pane and press{" "}
                    <kbd className="rounded border border-current/20 px-1.5 py-0.5 font-mono text-[11px] font-bold">
                      Space
                    </kbd>{" "}
                    to warp cursor instantly.
                  </span>
                  <button
                    type="button"
                    onClick={triggerWarp}
                    className="gw-btn gw-btn-primary gw-btn-sm"
                  >
                    <Zap className="h-3.5 w-3.5" />
                    Warp Cursor
                  </button>
                </div>
              </div>
            )}

            {/* MODE 2: AUTO-SCROLL READER */}
            {mode === "scroll" && (
              <div className={`relative h-[430px] overflow-hidden rounded-2xl border ${panelBg}`}>
                <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-[20%] items-start justify-center border-b border-dashed border-[#1955e9]/35 bg-[#1955e9]/5 pt-2">
                  <span className="rounded-full bg-[#101d35] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                    ↑ LOOK HERE TO SCROLL UP
                  </span>
                </div>

                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex h-[24%] items-end justify-center border-t border-dashed border-[#1955e9]/45 bg-[#1955e9]/10 pb-2">
                  <span className="rounded-full bg-[#1955e9] px-3 py-0.5 font-mono text-[10px] font-semibold text-white">
                    ↓ {scrollStateText.toUpperCase()}
                  </span>
                </div>

                <div
                  ref={scrollContainerRef}
                  className="h-full overflow-y-auto px-5 py-20 sm:px-10"
                >
                  <div className="mx-auto max-w-xl space-y-5 pb-28">
                    <div>
                      <span className="font-mono text-[11px] font-semibold text-[#1955e9]">
                        HANDS-FREE FLOW
                      </span>
                      <h3 className="mt-0.5 text-xl font-bold tracking-tight">
                        Why GazeWarp Feels Snappy on Laptop CPUs
                      </h3>
                    </div>
                    {READER_PARAGRAPHS.map((p) => (
                      <article
                        key={p.heading}
                        className={`rounded-2xl border p-4 ${
                          isDark
                            ? "border-white/10 bg-black/25"
                            : "border-[#14272d12] bg-[#f6faff]"
                        }`}
                      >
                        <h4 className="font-mono text-xs font-bold text-[#1955e9]">
                          {p.heading}
                        </h4>
                        <p className={`mt-1.5 text-xs leading-6 ${mutedText}`}>{p.body}</p>
                      </article>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* MODE 3: UX HEATMAP LAB */}
            {mode === "heatmap" && (
              <div className="grid gap-3.5 lg:grid-cols-12">
                <div className="lg:col-span-8">
                  <div className="relative h-[375px] overflow-hidden rounded-2xl border border-[#14272d1c] bg-white text-[#101d35] shadow-sm">
                    <div className="flex h-full flex-col justify-between p-5">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 text-[11px]">
                        <span className="font-bold">ACME CLOUD · UX TEST TARGET</span>
                        <div className="flex gap-3 text-slate-400">
                          <span>Product</span>
                          <span>Pricing</span>
                          <span>Docs</span>
                        </div>
                      </div>

                      <div className="grid flex-1 items-center gap-4 py-3 sm:grid-cols-12">
                        <div className="sm:col-span-7">
                          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#1955e9]">
                            ZERO-DOWNTIME DEPLOYS
                          </span>
                          <h4 className="mt-2 text-xl font-bold leading-tight">
                            Ship clusters in 40 seconds flat.
                          </h4>
                          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                            Measure where eyes land first, whether users notice your CTA,
                            and what gets skipped.
                          </p>
                          <div className="mt-4 flex flex-wrap gap-2">
                            <span className="rounded-full bg-[#1955e9] px-3.5 py-1.5 text-[11px] font-semibold text-white">
                              Start Free Trial →
                            </span>
                            <span className="rounded-full border border-slate-300 px-3.5 py-1.5 text-[11px] font-semibold text-slate-700">
                              Book Demo
                            </span>
                          </div>
                        </div>

                        <div className="sm:col-span-5">
                          <div className="rounded-xl bg-[#101d35] p-3.5 text-white">
                            <div className="flex justify-between text-[9px] text-slate-400">
                              <span>LATENCY</span>
                              <span className="text-emerald-400">99.99%</span>
                            </div>
                            <div className="mt-1 font-mono text-xl font-bold text-[#83c6ff]">
                              14.2 ms
                            </div>
                            <div className="mt-2.5 flex h-12 items-end gap-1">
                              {[38, 62, 54, 80, 72, 92, 85, 96].map((b, i) => (
                                <div
                                  key={i}
                                  style={{ height: `${b}%` }}
                                  className="flex-1 rounded-t bg-gradient-to-t from-[#1955e9] to-[#83c6ff]"
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-2.5 text-[10px]">
                        <div className="rounded-lg bg-slate-50 p-2 font-semibold">SOC-2 Type II</div>
                        <div className="rounded-lg bg-slate-50 p-2 font-semibold">$0 Free Tier</div>
                        <div className="rounded-lg bg-slate-50 p-2 font-semibold">34 Edge Regions</div>
                      </div>
                    </div>

                    <canvas
                      ref={heatmapCanvasRef}
                      width={680}
                      height={375}
                      className="pointer-events-none absolute inset-0 h-full w-full"
                    />

                    {isRecordingUX && (
                      <div className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-1 font-mono text-[10px] font-bold text-white">
                        <span className="h-1.5 w-1.5 animate-ping rounded-full bg-white" />
                        REC ({fixations.length})
                      </div>
                    )}
                  </div>

                  {/* Heatmap Controls */}
                  <div className={`mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-2.5 ${panelBg}`}>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={toggleUXRecording}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-white cursor-pointer ${
                          isRecordingUX ? "bg-rose-600" : "bg-[#1955e9]"
                        }`}
                      >
                        {isRecordingUX ? (
                          <>
                            <Square className="h-3 w-3" /> Stop
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3" /> Record
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowHeatmapLayer((v) => !v)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                          showHeatmapLayer
                            ? "border-orange-500/40 bg-orange-500/15 text-orange-600"
                            : "border-current/15 opacity-60"
                        }`}
                      >
                        Thermal
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowScanpathLayer((v) => !v)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                          showScanpathLayer
                            ? "border-[#1955e9]/40 bg-[#1955e9]/15 text-[#1955e9]"
                            : "border-current/15 opacity-60"
                        }`}
                      >
                        Scanpath
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <input
                        type="range"
                        min={0.25}
                        max={1}
                        step={0.05}
                        value={heatmapOpacity}
                        onChange={(e) => setHeatmapOpacity(Number(e.target.value))}
                        className="w-14 accent-[#1955e9]"
                      />
                      <button
                        type="button"
                        onClick={exportHeatmapPng}
                        className="inline-flex items-center gap-1 rounded-full border border-current/15 px-2.5 py-1 text-[11px] font-semibold hover:border-[#1955e9] cursor-pointer"
                      >
                        <Download className="h-3 w-3" /> PNG
                      </button>
                      <button
                        type="button"
                        onClick={exportUXJson}
                        className="rounded-full border border-current/15 px-2.5 py-1 text-[11px] font-semibold hover:border-[#1955e9] cursor-pointer"
                      >
                        JSON
                      </button>
                    </div>
                  </div>
                </div>

                {/* AOI Report */}
                <div className={`flex flex-col justify-between rounded-2xl border p-4 lg:col-span-4 ${panelBg}`}>
                  <div>
                    <div className="flex items-center justify-between border-b border-current/10 pb-2.5">
                      <h4 className="text-xs font-bold">Attention &amp; TTFF</h4>
                      <span className="font-mono text-[10px] text-[#1955e9]">
                        {fixations.length} fixations
                      </span>
                    </div>
                    <div className="mt-3 space-y-3">
                      {zoneMetrics.map((z) => (
                        <div key={z.id}>
                          <div className="flex justify-between text-[11px]">
                            <span className="font-semibold">{z.label}</span>
                            <span className="font-mono text-[#1955e9]">
                              {z.attentionPct}%{" "}
                              <span className={`text-[9px] ${mutedText}`}>
                                {z.ttffMs !== null ? `${(z.ttffMs / 1000).toFixed(1)}s` : "—"}
                              </span>
                            </span>
                          </div>
                          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#eaf0fa]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#3178ff] to-[#103fdc] transition-all duration-300"
                              style={{ width: `${Math.max(4, z.attentionPct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUxSessionStart(Date.now() - 5500);
                      setFixations(createSampleUXFixations(Date.now() - 5500));
                    }}
                    className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-full border border-current/15 py-1.5 text-[11px] font-semibold hover:border-[#1955e9] cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" /> Reset Sample Scan
                  </button>
                </div>
              </div>
            )}

            {/* MODE 4: EYE-CARE & LIVE ACCURACY DIAGNOSTICS */}
            {mode === "eyecare" && (
              <div className="grid gap-3.5 lg:grid-cols-12">
                <div className={`rounded-2xl border p-3.5 lg:col-span-5 ${panelBg}`}>
                  <div className="flex items-center justify-between pb-2.5 text-xs font-bold">
                    <span>Iris &amp; Skull Bridge Feed</span>
                    <span className="font-mono text-[10px] text-emerald-600">LOCAL RAM</span>
                  </div>
                  <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-[#0e1726]">
                    {source === "webcam" ? (
                      <canvas
                        ref={previewCanvasRef}
                        width={360}
                        height={270}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="p-4 text-center text-xs text-slate-400">
                        <Eye className="mx-auto mb-2 h-7 w-7 text-[#83c6ff]" />
                        Click <strong>Enable Webcam</strong> in the sidebar to see live
                        478-point iris tracking rings.
                      </div>
                    )}
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-[10px]">
                    {[
                      { label: "PITCH", val: telemetry.headPose.pitch },
                      { label: "YAW", val: telemetry.headPose.yaw },
                      { label: "ROLL", val: telemetry.headPose.roll },
                    ].map((a) => (
                      <div
                        key={a.label}
                        className={`rounded-xl border p-2 text-center ${
                          isDark ? "border-white/10 bg-black/30" : "border-[#14272d12] bg-[#f4f9ff]"
                        }`}
                      >
                        <div className={mutedText}>{a.label}</div>
                        <div className="font-bold text-[#1955e9]">
                          {Math.round((a.val * 180) / Math.PI)}°
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-3 lg:col-span-7">
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className={`rounded-2xl border p-3 ${panelBg}`}>
                      <div className={`flex items-center gap-1 text-[10px] ${mutedText}`}>
                        <Activity className="h-3 w-3 text-[#1955e9]" /> Blink Rate
                      </div>
                      <div className="mt-1 font-mono text-xl font-bold">
                        {telemetry.blinksPerMin}
                        <span className="text-[10px] font-normal opacity-60">/m</span>
                      </div>
                      <div className="text-[10px] text-emerald-600">{telemetry.strainStatus}</div>
                    </div>
                    <div className={`rounded-2xl border p-3 ${panelBg}`}>
                      <div className={`flex items-center gap-1 text-[10px] ${mutedText}`}>
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" /> Confidence
                      </div>
                      <div className="mt-1 font-mono text-xl font-bold">
                        {Math.round(telemetry.confidence * 100)}%
                      </div>
                      <div className={`text-[10px] ${mutedText}`}>
                        {calMetrics.isCalibrated ? `${calMetrics.angularErrorDeg}° CV` : "Sim"}
                      </div>
                    </div>
                    <div className={`rounded-2xl border p-3 ${panelBg}`}>
                      <div className={`flex items-center gap-1 text-[10px] ${mutedText}`}>
                        <Crosshair className="h-3 w-3 text-[#1955e9]" /> Target Error
                      </div>
                      <div className="mt-1 font-mono text-xl font-bold text-[#1955e9]">
                        {validationErrorPx !== null ? `${validationErrorPx}px` : "Tap dot"}
                      </div>
                      <div className={`text-[10px] ${mutedText}`}>Empirical check</div>
                    </div>
                  </div>

                  <div className={`relative flex-1 min-h-[210px] rounded-2xl border p-3.5 ${panelBg}`}>
                    <div className="flex justify-between text-[11px]">
                      <span className="font-bold">Live Target Accuracy Pad</span>
                      <span className={mutedText}>Stare &amp; click any dot</span>
                    </div>
                    {[
                      { id: "TL", x: 0.16, y: 0.32 },
                      { id: "TR", x: 0.84, y: 0.32 },
                      { id: "C", x: 0.5, y: 0.56 },
                      { id: "BL", x: 0.16, y: 0.82 },
                      { id: "BR", x: 0.84, y: 0.82 },
                    ].map((dot) => (
                      <button
                        key={dot.id}
                        type="button"
                        style={{ left: `${dot.x * 100}%`, top: `${dot.y * 100}%` }}
                        onClick={(e) => {
                          const stageRect = stageRef.current?.getBoundingClientRect();
                          if (!stageRect) return;
                          const nx = (e.clientX - stageRect.left) / stageRect.width;
                          const ny = (e.clientY - stageRect.top) / stageRect.height;
                          setValidationErrorPx(
                            Math.round(
                              Math.hypot(
                                (gazeRef.current.x - nx) * stageRect.width,
                                (gazeRef.current.y - ny) * stageRect.height
                              )
                            )
                          );
                        }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-[#1955e9]/45 bg-[#1955e9]/12 font-mono text-[10px] font-bold text-[#1955e9] transition hover:scale-110 hover:bg-[#1955e9] hover:text-white cursor-pointer"
                      >
                        {dot.id}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <PhoneCameraModal
        isOpen={showPhoneModal}
        onClose={() => setShowPhoneModal(false)}
        onPhoneStreamReady={handlePhoneStreamReady}
        availableDevices={availableDevices}
        selectedDeviceId={selectedDeviceId}
        onSelectLocalDevice={(deviceId) => startWebcam(deviceId)}
        onRefreshDevices={refreshVideoDevices}
      />
    </div>
  );
}
