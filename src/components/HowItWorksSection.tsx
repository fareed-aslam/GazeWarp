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
