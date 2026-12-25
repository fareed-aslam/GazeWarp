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
