"use client";

import { useState } from "react";
import { ArrowUp, Flame, Lock, Monitor, Plus, Sparkles, Zap } from "lucide-react";

const BENEFITS = [
  {
    icon: Lock,
    title: "Private by default",
    desc: "Every webcam frame is processed strictly in volatile RAM via local WebAssembly or ONNX Runtime and discarded instantly. Zero video, images, or gaze logs ever touch a server.",
    pill: "0 BYTES UPLOADED",
  },
  {
    icon: Zap,
    title: "Works where you work",
    desc: "Designed around hybrid eye-plus-mouse ergonomics: your eyes leap across dual monitors in milliseconds while your hand keeps pixel-perfect click control — zero Midas-touch fatigue.",
    pill: "SUB-10MS WARP",
  },
  {
    icon: Flame,
    title: "Built-in UX Lab",
    desc: "Skip $5,000 eye-tracking labs. Run 30-second local sessions on landing pages or Figma prototypes and export thermal Gaussian KDE heatmaps, numbered scanpaths, and TTFF JSON.",
    pill: "PNG + JSON EXPORT",
  },
];

const FAQS = [
  {
    q: "Does any webcam video ever leave my computer?",
    a: "Never. Both the live browser studio and the Windows desktop app process every frame strictly in volatile RAM on your own machine and drop it immediately after landmark extraction.",
  },
  {
    q: "Why did v0.1 feel faster after the 14-feature upgrade?",
    a: "We moved the reticle and auto-scroll completely out of React's render loop into GPU-composited translate3d transforms, cut webcam input to lean 480×360, anchored vertical gaze to rigid skull landmarks, and added Leave-One-Dot-Out cross-validation.",
  },
  {
    q: "Why Eye-Teleport + Mouse instead of pure eye-clicking?",
    a: "Aiming your eyes at tiny 10px buttons causes fatigue and accidental clicks. Eyes are built for fast macro jumps across wide monitors; mice are built for micro clicks. Pairing them feels natural within minutes.",
  },
  {
    q: "How does Implicit Click-to-Calibrate improve accuracy over time?",
    a: "Whenever you click a button or link, your eyes are already focused on that pixel. GazeWarp softly blends those clean click samples into your Ridge calibration weights so gradual chair or posture shifts stay locked in.",
  },
  {
    q: "Will GazeWarp work without an NVIDIA GPU?",
    a: "Yes. MediaPipe Face Landmarker + our 14-feature Ridge regression + 1€ filter run effortlessly on standard laptop CPUs (~10% CPU usage).",
  },
  {
    q: "What will the native Windows Desktop App (Tauri v2) unlock?",
    a: "System-wide Alt+Space cursor warp across VS Code, Chrome, Figma, and dual monitors via Win32 SetCursorPos, global hands-free Auto-Scroll, and 60 FPS DXGI screen capture for UX Heatmaps — all in a ~25MB offline installer.",
  },
];

export function ArchitectureAndFaq() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
