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
            <p className="mt-6 max-w-xl text-[16px] leading-relaxed text-[#354970]">
              The live web studio at the top of this page runs the exact 14-feature Ridge
              + 1€ Filter engine we are packaging into a ~25MB{" "}
              <strong className="text-[#101d35]">Tauri v2 + Rust</strong> desktop utility
              — bringing global{" "}
              <code className="rounded bg-[#e6f1ff] px-1.5 py-0.5 font-mono text-xs text-[#1955e9]">
                Alt + Space
              </code>{" "}
              cursor warp, VS Code auto-scroll, and 60 FPS DXGI UX heatmaps to every native
              window on your PC.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a href="#demo" className="gw-btn gw-btn-primary">
                <Sparkles className="h-4 w-4" />
                Try Live Web Engine
              </a>
              <span className="inline-flex items-center gap-2 rounded-full border border-[#233b6426] bg-white/75 px-4 py-2.5 font-mono text-xs font-semibold text-[#293b58]">
                <Monitor className="h-3.5 w-3.5 text-[#1955e9]" />
                Windows 11 x64 · Next Milestone
              </span>
            </div>
          </div>

          {/* Orbital Gaze Target Graphic (Kespora `.sw-globe` inspired) */}
          <div className="flex justify-center lg:col-span-5">
            <div className="relative flex h-72 w-72 items-center justify-center sm:h-80 sm:w-80">
              <div className="absolute inset-0 rounded-full border border-[#1955e9]/20" />
              <div className="absolute inset-6 rounded-full border border-dashed border-[#1955e9]/30" />
              <div className="absolute inset-14 rounded-full border border-[#1955e9]/40 bg-white/70 shadow-[0_18px_50px_rgba(25,85,233,0.14)] backdrop-blur-md" />
              <div className="relative z-10 text-center">
                <div className="font-mono text-xs font-bold uppercase tracking-widest text-[#1955e9]">
                  60 FPS · CPU
                </div>
                <div className="mt-1 font-serif text-4xl italic text-[#101d35]">
                  Local First
                </div>
                <div className="mt-2 font-mono text-[11px] text-[#506685]">
                  Tauri v2 · Win32 · ONNX
                </div>
              </div>
              <span className="gw-bob absolute right-6 top-10 rounded-full border border-white bg-white/95 px-3 py-1 font-mono text-[11px] font-bold text-[#1955e9] shadow-md">
                ~7.8 ms
              </span>
              <span
                style={{ animationDelay: "1.2s" }}
                className="gw-bob absolute bottom-10 left-4 rounded-full border border-white bg-white/95 px-3 py-1 font-mono text-[11px] font-bold text-emerald-700 shadow-md"
              >
                0 Bytes Cloud
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Asymmetric 2-Column FAQ (Kespora `.sw-faq`) */}
      <section id="faq" className="mx-auto max-w-[1192px] px-5 py-24">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.55fr] lg:gap-[8%]">
          <div>
            <div className="gw-kicker">FAQ</div>
            <h2 className="mt-4 text-[clamp(44px,4.8vw,70px)] font-[530] leading-[1.04] tracking-[-0.068em] text-[#101d35]">
              Common
              <em className="gw-serif block">questions.</em>
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-[#405373]">
              Everything about privacy, calibration math, hardware tradeoffs, and our
              native desktop roadmap.
            </p>
          </div>

          <div className="divide-y divide-[#233b6426] border-y border-[#233b6426]">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-6">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-[17px] font-semibold tracking-[-0.025em] text-[#101d35]">
                      {item.q}
                    </span>
                    <Plus
                      className={`h-5 w-5 shrink-0 text-[#1955e9] transition-transform duration-300 ${
                        isOpen ? "rotate-45" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="gw-arrive mt-3 pr-8 text-[15px] leading-relaxed text-[#405373]">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Closing CTA (Kespora `.sw-closing`) */}
      <section className="gw-closing-bg py-28 text-center">
        <div className="mx-auto max-w-3xl px-5">
          <h2 className="text-[clamp(48px,5.5vw,78px)] font-[530] leading-[1.05] tracking-[-0.068em] text-[#101d35]">
            Look naturally.{" "}
            <em className="gw-serif block sm:inline">Control everywhere.</em>
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-[17px] text-[#34435c]">
            Test live offline webcam eye-tracking, instant cursor warp, and thermal UX
            heatmaps directly in your browser — zero signup, zero hardware.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <a href="#demo" className="gw-btn gw-btn-primary">
              Launch Live Webcam Studio
            </a>
            <a href="#benchmarks" className="gw-btn gw-btn-glass">
              Inspect Benchmarks
            </a>
          </div>
          <p className="mt-5 font-mono text-xs text-[#273f63]">
            WebAssembly Live Studio v0.1 · Windows 11 x64 Native Engine Coming Next
          </p>
        </div>
      </section>

      {/* Footer (Kespora `--sky-panel`) */}
      <footer className="gw-sky-panel border-t border-[#233b6426]">
        <div className="mx-auto max-w-[1192px] px-5 py-10">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div>
              <div className="flex items-baseline gap-2 text-[#101d35]">
                <span className="text-xl font-bold tracking-[-0.05em]">GazeWarp</span>
                <span className="font-serif text-sm italic text-black/80">
                  local eye-tracking
                </span>
              </div>
              <p className="mt-1 text-xs text-[#405373]">
                100% offline webcam eye-tracking · RAM-only inference · Zero telemetry
              </p>
            </div>

            <div className="flex items-center gap-5 text-[13px] font-medium text-[#293b58]">
              <a href="#demo" className="hover:text-[#1955e9]">
                Live Studio
              </a>
              <a href="#benchmarks" className="hover:text-[#1955e9]">
                Benchmarks
              </a>
              <a href="#how-it-works" className="hover:text-[#1955e9]">
                How it works
              </a>
              <a href="#faq" className="hover:text-[#1955e9]">
                FAQ
              </a>
              <a
                href="#top"
                aria-label="Back to top"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#233b6426] bg-white/80 text-[#101d35] transition hover:-translate-y-0.5 hover:bg-white"
              >
                <ArrowUp className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
