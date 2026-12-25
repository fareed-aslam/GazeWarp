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
