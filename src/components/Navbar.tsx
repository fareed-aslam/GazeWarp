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
        </nav>

        {/* Right CTA + Mobile Toggle */}
        <div className="flex items-center justify-end gap-2">
          <a href="#demo" className="gw-btn gw-btn-primary gw-btn-sm hidden sm:inline-flex">
            Try Live Demo
          </a>
          <button
            type="button"
            aria-label="Toggle Menu"
            onClick={() => setOpen((v) => !v)}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/80 text-[#101d35] shadow-sm backdrop-blur lg:hidden cursor-pointer"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Frosted White Popover for Mobile */}
      {open && (
        <div className="mx-auto mt-1 w-[min(90%,340px)] rounded-[20px] bg-[#fffffff5] p-4 shadow-[0_12px_40px_#18354220,0_1px_4px_#18354212] backdrop-blur-[22px] lg:hidden">
          <div className="flex flex-col gap-1 text-sm font-semibold text-[#293b58]">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-2.5 transition hover:bg-[#eef6ff] hover:text-[#1955e9]"
              >
                {link.label}
              </a>
            ))}
            <a
              href="#demo"
              onClick={() => setOpen(false)}
              className="gw-btn gw-btn-primary gw-btn-sm mt-2 w-full"
            >
              Try Live Demo
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
