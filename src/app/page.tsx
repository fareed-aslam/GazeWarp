import { ArrowDown, Sparkles } from "lucide-react";
import { ArchitectureAndFaq } from "@/components/ArchitectureAndFaq";
import { BenchmarksSection } from "@/components/BenchmarksSection";
import { HowItWorksSection } from "@/components/HowItWorksSection";
import { LiveGazeStudio } from "@/components/LiveGazeStudio";
import { Navbar } from "@/components/Navbar";

function HeroPulseWave({ flip = false }: { flip?: boolean }) {
  const heights = [10, 18, 28, 16, 36, 46, 26, 40, 22, 32, 16, 24, 14, 18, 10];
  return (
    <svg
      width="118"
      height="54"
      viewBox="0 0 118 54"
      aria-hidden="true"
      className={`hidden sm:block ${flip ? "-scale-x-100" : ""}`}
      style={{
        maskImage: "linear-gradient(90deg, rgba(0,0,0,0.12), rgba(0,0,0,1))",
        WebkitMaskImage: "linear-gradient(90deg, rgba(0,0,0,0.12), rgba(0,0,0,1))",
      }}
    >
      {heights.map((h, i) => {
        const x = 4 + i * 7.6;
        const y1 = 27 - h / 2;
        const y2 = 27 + h / 2;
        return (
          <line
            key={i}
            x1={x}
            y1={y1}
            x2={x}
            y2={y2}
            stroke="#1955e9"
            strokeWidth="3.2"
            strokeLinecap="round"
            style={{ animationDelay: `${i * 0.11}s` }}
            className="gw-wave-bar"
          />
        );
      })}
    </svg>
  );
}

export default function HomePage() {
  return (
    <div id="top" className="min-h-screen bg-[#f9fcff] text-[#101d35]">
      {/* Exact Kespora-Style Atmospheric Hero + Embedded Frosted App Window */}
      <section className="gw-landscape relative pt-[86px]">
        <Navbar />

        {/* Ambient Gliding Bird Flock SVG */}
        <svg
          aria-hidden="true"
          viewBox="0 0 180 70"
          className="gw-flock pointer-events-none absolute left-[9%] top-[14%] hidden w-36 opacity-80 lg:block"
          fill="none"
        >
          <path
            d="M12 28 C18 22, 24 22, 30 28 C36 22, 42 22, 48 28"
            stroke="#29426a"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M66 16 C70 11, 75 11, 79 16 C83 11, 88 11, 92 16"
            stroke="#29426a"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M112 36 C116 32, 120 32, 124 36 C128 32, 132 32, 136 36"
            stroke="#29426a"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>

        {/* Centered Editorial Hero */}
        <div className="relative z-10 mx-auto max-w-5xl px-5 pt-[clamp(26px,4vh,58px)] text-center">
          <div className="gw-arrive" style={{ animationDelay: "50ms" }}>
            <a href="#benchmarks" className="gw-badge">
              <span className="gw-dot" />
              100% offline · 60 FPS zero-rerender engine · $0 hardware
            </a>
          </div>

          <h1
            className="gw-arrive mx-auto mt-5 max-w-4xl text-[clamp(44px,min(8vw,10.6vh),112px)] font-[550] leading-[1.03] tracking-[-0.072em] text-[#101d35]"
            style={{ animationDelay: "115ms" }}
          >
            GazeWarp 1.0
            <em className="gw-serif mt-1 flex items-center justify-center gap-[0.28em] text-[1.07em] leading-none tracking-[-0.035em]">
              <HeroPulseWave />
              <span>is here.</span>
              <HeroPulseWave flip />
