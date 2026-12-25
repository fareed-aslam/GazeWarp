"use client";

import { useEffect, useState } from "react";
import { Eye, Flame, Zap } from "lucide-react";

const STEPS = [
  {
    num: "01",
    title: "Calibrate once in 12 seconds.",
    desc: "Follow 9 pulsing dots with your eyes. Valid-frame gating ignores blinks and runs Leave-One-Dot-Out cross-validation in 8ms to lock onto your exact webcam geometry.",
  },
  {
    num: "02",
    title: "Look anywhere. Tap Space to warp.",
    desc: "Our rigid-skull 14-feature vector + 1€ adaptive filter snaps smoothly across dual monitors. Your eyes handle the 2,500px jump; your mouse handles the 10px precision click.",
  },
  {
    num: "03",
    title: "Auto-scroll & export UX heatmaps.",
    desc: "Hands-free reading scrolls smoothly as your eyes near the bottom of docs — or toggle UX Lab to record local Gaussian KDE attention heatmaps and numbered scanpaths.",
  },
];

export function HowItWorksSection() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const t = window.setInterval(() => {
      setActive((prev) => (prev + 1) % STEPS.length);
    }, 6500);
    return () => window.clearInterval(t);
  }, []);

  return (
    <section id="how-it-works" className="mx-auto max-w-[1192px] px-5 py-24">
      <div className="grid items-center gap-12 lg:grid-cols-12">
        {/* Left: Auto-Advancing 6.5s Kespora-style Step Accordion */}
        <div className="lg:col-span-6">
          <div className="gw-kicker">How it works</div>
          <h2 className="mt-4 text-[clamp(42px,4.55vw,66px)] font-[530] leading-[1.06] tracking-[-0.068em] text-[#101d35]">
            Three steps to{" "}
            <em className="gw-serif">effortless</em> control.
          </h2>

          <div className="mt-10 divide-y divide-[#233b6426] border-y border-[#233b6426]">
            {STEPS.map((step, idx) => {
              const isActive = active === idx;
              return (
                <button
                  key={step.num}
                  type="button"
                  onClick={() => setActive(idx)}
                  className="relative block w-full py-6 text-left transition cursor-pointer"
                >
                  <div className="flex items-baseline gap-4">
                    <span
                      className={`font-mono text-xs font-bold ${
                        isActive ? "text-[#1955e9]" : "text-[#546887]"
                      }`}
                    >
                      {step.num}
                    </span>
                    <div className="flex-1">
                      <h3
                        className={`text-xl font-semibold tracking-[-0.03em] transition ${
                          isActive ? "text-[#101d35]" : "text-[#546887] hover:text-[#101d35]"
                        }`}
                      >
                        {step.title}
                      </h3>
                      {isActive && (
                        <p className="gw-arrive mt-2.5 text-[15px] leading-relaxed text-[#405373]">
                          {step.desc}
                        </p>
                      )}
                    </div>
                  </div>

                  {isActive && (
                    <span className="absolute bottom-0 left-0 h-[2px] w-full bg-[#1955e9]/15">
                      <span
                        key={active}
                        className="gw-step-fill block h-full bg-[#1955e9]"
                      />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Kespora-Style Dot-Matrix Animated Visual Stage */}
        <div className="lg:col-span-6">
          <div className="gw-dot-matrix relative flex aspect-[1.14/1] flex-col items-center justify-center overflow-hidden rounded-[32px] border border-[#233b641f] bg-gradient-to-br from-[#eef7ff] via-[#ffffff] to-[#d9eeff] p-8 shadow-[0_24px_60px_rgba(20,63,133,0.09)]">
            {/* Scene 1: Iris Scanline Calibration */}
            {active === 0 && (
              <div className="gw-arrive flex flex-col items-center text-center">
                <div className="relative flex h-44 w-64 items-center justify-center overflow-hidden rounded-3xl border border-[#1955e9]/25 bg-white/90 shadow-lg">
                  <div className="gw-scanline pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-transparent via-[#83c6ff]/50 to-transparent" />
                  <div className="flex items-center gap-8">
                    {[0, 1].map((eye) => (
                      <div
                        key={eye}
                        className="relative flex h-14 w-20 items-center justify-center rounded-full border-2 border-[#1955e9]/40 bg-[#eef7ff]"
                      >
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1955e9] shadow-[0_0_16px_rgba(25,85,233,0.45)]">
                          <span className="h-2.5 w-2.5 rounded-full bg-white" />
                        </div>
                      </div>
                    ))}
                  </div>
                  <span className="absolute bottom-2.5 rounded-full bg-[#101d35] px-2.5 py-0.5 font-mono text-[10px] text-[#83c6ff]">
                    478 LANDMARKS · 14-DIM RIDGE
                  </span>
                </div>
                <p className="mt-5 font-mono text-xs font-semibold text-[#1955e9]">
                  9-POINT ANCHOR + LEAVE-ONE-DOT-OUT CV
                </p>
              </div>
            )}

            {/* Scene 2: 3D Tilted Keycap Pressing Space -> Eye-Warp */}
            {active === 1 && (
              <div className="gw-arrive flex flex-col items-center">
                <div className="flex items-center gap-3">
                  <kbd className="gw-kbd-press inline-flex h-14 items-center justify-center rounded-2xl border border-[#1955e9] bg-gradient-to-b from-[#3379fd] to-[#1554ed] px-5 font-mono text-sm font-bold text-white">
                    Alt
                  </kbd>
                  <span className="font-mono text-lg font-bold text-[#506685]">+</span>
                  <kbd
                    style={{ animationDelay: "0.12s" }}
                    className="gw-kbd-press inline-flex h-14 items-center justify-center rounded-2xl border border-[#1955e9] bg-gradient-to-b from-[#3379fd] to-[#1554ed] px-9 font-mono text-sm font-bold text-white"
                  >
                    Space
                  </kbd>
                </div>

                <div className="mt-8 flex items-center gap-4 rounded-2xl border border-white bg-white/90 px-5 py-3 shadow-md">
                  <Zap className="h-5 w-5 text-[#1955e9]" />
                  <div className="text-left">
                    <div className="text-xs font-bold text-[#101d35]">
                      Cursor teleported 2,140 px
                    </div>
                    <div className="font-mono text-[11px] text-[#506685]">
                      Monitor 1 → Monitor 2 in 7.8 ms
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Scene 3: Floating Notch + Live Thermal UX Heatmap Card */}
            {active === 2 && (
              <div className="gw-arrive w-full max-w-xs">
                <div className="overflow-hidden rounded-2xl border border-white bg-white/95 shadow-xl">
                  <div className="flex justify-center bg-[#f4f9ff] pb-2">
                    <div className="flex h-7 items-center gap-2 rounded-b-xl bg-[#060708] px-3.5 font-mono text-[10px] text-[#83c6ff]">
                      <Eye className="h-3 w-3" />
                      UX HEATMAP · 18 FIXATIONS
                    </div>
                  </div>
                  <div className="relative p-5">
                    <div className="h-3 w-2/3 rounded bg-slate-200" />
                    <div className="mt-2 h-2.5 w-5/6 rounded bg-slate-100" />
                    <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#1955e9] px-3.5 py-1.5 text-[11px] font-semibold text-white">
                      <Flame className="h-3 w-3" /> Start Free Trial
                    </div>
                    {/* Glowing thermal spot */}
                    <div className="pointer-events-none absolute left-14 top-12 h-24 w-24 rounded-full bg-[radial-gradient(circle,rgba(239,68,68,0.75)_0%,rgba(245,158,11,0.45)_45%,transparent_75%)] blur-[2px]" />
                    <div className="pointer-events-none absolute right-10 top-6 h-16 w-16 rounded-full bg-[radial-gradient(circle,rgba(59,130,246,0.65)_0%,rgba(6,182,212,0.3)_55%,transparent_75%)] blur-[2px]" />
                  </div>
                </div>
                <p className="mt-5 text-center font-mono text-xs font-semibold text-[#1955e9]">
                  EXPORT THERMAL PNG + SCANPATH JSON
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
