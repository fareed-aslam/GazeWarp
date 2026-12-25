"use client";

import { useState } from "react";
import { Eye, Menu, X } from "lucide-react";

const NAV_LINKS = [
  { href: "#demo", label: "Demo" },
  { href: "#benchmarks", label: "Benchmarks" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#faq", label: "FAQ" },
];

export function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="absolute inset-x-0 top-0 z-30">
      <div className="mx-auto grid h-[86px] w-[min(1192px,90%)] grid-cols-[auto_1fr_auto] items-center gap-6">
        {/* Brand Block matching Kespora `.sw-brand` */}
        <a href="#top" className="flex items-center gap-2.5 text-[#101d35]">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#101d35] text-white">
            <Eye className="h-[18px] w-[18px]" />
          </span>
          <span className="flex items-baseline gap-1.5">
            <span className="text-[22px] font-bold tracking-[-0.055em]">
              GazeWarp
            </span>
            <span className="font-serif text-[13px] italic text-black/80">
              v0.1 lab
            </span>
          </span>
        </a>

        {/* Center Nav */}
        <nav className="hidden items-center justify-center gap-[clamp(16px,2vw,32px)] text-[14px] font-[550] text-[#293b58] lg:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="transition-colors duration-200 hover:text-[#1955e9]"
            >
              {link.label}
            </a>
          ))}
