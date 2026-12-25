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

  return (
    <>
      {/* Full-Bleed `--sky-panel` Features Band (Kespora `.sw-features`) */}
      <section id="features" className="gw-sky-panel py-24">
        <div className="mx-auto max-w-[1192px] px-5">
          <div className="mx-auto max-w-3xl text-center">
            <div className="gw-kicker gw-kicker-center">Features</div>
            <h2 className="mt-4 text-[clamp(44px,5.1vw,74px)] font-[530] leading-[1.06] tracking-[-0.068em] text-[#101d35]">
              Hardware-free{" "}
              <em className="gw-serif">superpowers.</em>
            </h2>
          </div>

          <div className="mt-14 grid gap-8 md:grid-cols-3">
            {BENEFITS.map((b, idx) => {
              const Icon = b.icon;
              return (
                <article
                  key={b.title}
                  className="flex flex-col items-start rounded-[28px] border border-white/80 bg-gradient-to-br from-[#ffffffec] to-[#e1eeffb8] p-7 shadow-[0_18px_44px_rgba(20,63,133,0.08)]"
                >
                  <div
                    style={{ animationDelay: `${idx * 0.6}s` }}
                    className="gw-bob flex h-14 w-14 items-center justify-center rounded-2xl border border-white bg-white text-[#1955e9] shadow-[0_10px_24px_rgba(25,85,233,0.16)]"
                  >
                    <Icon className="h-6 w-6" />
                  </div>

                  <span className="mt-6 rounded-full border border-[#1955e9]/15 bg-white/80 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#1955e9]">
                    {b.pill}
                  </span>
                  <h3 className="mt-3 text-[22px] font-semibold tracking-[-0.035em] text-[#101d35]">
                    {b.title}
                  </h3>
                  <p className="mt-2.5 text-[15px] leading-relaxed text-[#405575]">
                    {b.desc}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Mission & Desktop Engine Band (Kespora `.sw-mission`) */}
      <section id="desktop-engine" className="gw-mission-bg py-24">
        <div className="mx-auto grid max-w-[1192px] items-center gap-12 px-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="gw-kicker">Windows 11 Native Engine · Phase 2</div>
            <h2 className="mt-4 text-[clamp(30px,3.28vw,42px)] font-[530] leading-[1.12] tracking-[-0.05em] text-[#101d35]">
              Eye-tracking shouldn&apos;t cost $300
              <em className="gw-serif mt-1 block text-[1.85em] leading-[0.98]">
                or require hardware.
              </em>
            </h2>
