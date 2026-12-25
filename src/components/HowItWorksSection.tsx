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
