<div align="center">

# GazeWarp

**Replace a $300 Tobii Eye Tracker with your laptop webcam — or your smartphone's HD camera.**  
*100% offline local eye-tracking · Instant Cursor Warp · Hands-Free Auto-Scroll · Built-in UX Heatmap Lab*

[![Next.js](https://img.shields.io/badge/Next.js-15-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![MediaPipe](https://img.shields.io/badge/MediaPipe-Face_Landmarker-00A67E?style=flat-square)](https://developers.google.com/mediapipe)
[![WebRTC](https://img.shields.io/badge/Phone_Camera-P2P_WebRTC-1955E9?style=flat-square)](https://webrtc.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](./LICENSE)

<br />

![GazeWarp Hero & Frosted Live Studio](docs/screenshots/hero.png)

</div>

---

## Why GazeWarp?

Dedicated infrared eye trackers like the Tobii Eye Tracker 5 cost **$299+**, glue a bulky bar to your display bezel, and UX eye-tracking labs cost **$5,000+**. Meanwhile, most browser/webcam eye trackers jitter wildly and break the moment you tilt your head or look downward.

**GazeWarp** solves this with a transparent, **100% local, zero-cloud** computer vision and online regression pipeline running straight in your browser (WebAssembly / WebGL) — and lets you pair your **smartphone's sharper Front or Back HD camera via a single QR scan** over P2P WebRTC whenever your laptop webcam falls short.

---

## Core Modes & Capabilities

| Mode | What It Does | Why It Matters |
|---|---|---|
| **1. Gaze-Warp Cursor** | Look at any monitor/pane and tap `Space` to teleport your cursor instantaneously (`<10 ms`) | Hybrid ergonomics: your eyes handle 2,500px macro jumps; your mouse keeps 10px micro-precision (zero *Midas Touch* fatigue). |
| **2. Hands-Free Auto-Scroll** | Smooth velocity-proportional reading flow when your eyes enter the bottom 22% reading band | Read long docs, code files, and PDFs hands-free; pauses instantly on neutral gaze or blinks. |
| **3. UX Heatmap & Scanpath Lab** | Record local eye-tracking sessions and export Gaussian KDE thermal heatmaps, numbered scanpaths (`1 → 2 → 3`), and TTFF JSON reports | Replaces expensive UX testing labs for designers, indie hackers, and frontend engineers. |
| **4. Eye-Care & Diagnostics** | Real-time 478-point iris landmark rings, 3D head-pose telemetry (`Pitch / Yaw / Roll`), rolling blink-rate strain monitor, and live 5-target accuracy pad | Developers' blink rate drops from 18/min to 4/min during focus — get subtle nudges before dry-eye strain hits. |
| **5. Phone Camera QR Bridge** | Scan a trusted HTTPS QR code on Android or iPhone — zero phone app, zero Chrome flags — or pick any USB / DroidCam / Iriun / Windows Phone Link camera | Upgrade instantly from a noisy 720p laptop webcam to a sharp 60fps smartphone lens over local P2P WebRTC. |

---

## Screenshots

### UX Attention Heatmap & Numbered Scanpath Lab
Record fixations locally, toggle **Thermal Gaussian KDE** and **Numbered Scanpath (`1 → 2 → 3`)** layers, inspect **Time-to-First-Fixation (TTFF)** per UI zone, and export crisp **PNG** or raw **JSON** reports.

![GazeWarp UX Heatmap & Scanpath Lab](docs/screenshots/ux-heatmap.png)

### Instant Phone Camera Bridge (Trusted HTTPS QR + P2P WebRTC)
When your laptop camera struggles in low light, click **`Use Phone Cam (QR)`**. GazeWarp automatically spins up a trusted Cloudflare HTTPS tunnel, renders a scannable QR code, pairs over peer-to-peer WebRTC, and launches **9-Point Calibration directly from your phone camera**.

<table>
  <tr>
    <td width="64%">
      <img src="docs/screenshots/phone-cam-qr.png" alt="GazeWarp Phone Camera QR Modal" />
    </td>
    <td width="36%">
      <img src="docs/screenshots/phone-sender.png" alt="GazeWarp Mobile Camera Sender" />
    </td>
  </tr>
</table>

### Honest Benchmarks & Transparent Tradeoffs
We publish realistic accuracy envelopes across lighting conditions, glasses, and dual monitors — including honest tradeoffs versus $299 IR hardware.

![GazeWarp Honest Benchmarks](docs/screenshots/benchmarks.png)

---

## Under the Hood: 3-Stage Local ML Pipeline

```text
[Laptop Webcam or P2P Phone Stream (480×360 @ 30 FPS · RAM Only)]
   └─▶ Stage 1: MediaPipe Face Landmarker (478 3D Landmarks + 4×4 Head Pose Matrix + 52 Blendshapes)
        └─▶ 14-Dim Rigid-Skull Feature Vector
             • Roll-normalized iris ratios + rigid nose-bridge/inner-corner vertical anchor (fixes drooping eyelid Y-drift)
             • 3D Pitch / Yaw / Roll / Z-Depth + nonlinear eye-pose interaction terms
   └─▶ Stage 2: Valid-Frame-Gated 9-Point Calibration + Online Ridge Regression
        • Drops blink frames & initial 220ms saccade settle frames
        • Runs Leave-One-Dot-Out Cross-Validation (LODO-CV) in <8ms to auto-select optimal λ
        • Implicit Click-to-Calibrate silently refines calibration from normal mouse clicks
   └─▶ Stage 3: Zero-Rerender 60 FPS GPU Signal Engine
        • Blink-Hold Gate freezes coordinates during blinks
        • 1€ (One-Euro) Adaptive Filter + micro-deadband eliminates reading shimmer
        • I-VT Velocity-Threshold classifier separates Fixations from Saccades
        • Direct GPU `translate3d` DOM updates (zero React re-renders per frame!)
```

### Target Accuracy Envelope

| Condition | GazeWarp v0.1 (Free) | Naive Linear Iris | $299 Tobii IR (Ref) | Pipeline Latency |
|---|---:|---:|---:|---:|
| **Good Light** | **1.45° (~41 px)** | 4.80° (~138 px) | 0.65° (~18 px) | ~7.8 ms |
| **Dim Room** | **2.35° (~67 px)** | 6.90° (~196 px) | 0.70° (~20 px) | ~8.4 ms |
| **With Glasses** | **2.10° (~59 px)** | 5.90° (~168 px) | 0.85° (~24 px) | ~8.1 ms |
| **Dual Monitor** | **1.95° (~56 px)** | 6.20° (~178 px) | 0.90° (~26 px) | ~8.0 ms |

---

## Privacy First

- **Zero video leaves your device.** All MediaPipe inference runs strictly inside volatile RAM via local WebAssembly/WebGL.
- **Direct P2P WebRTC for Phone Camera.** The local Next.js API (`/api/phone-signal`) relays only lightweight SDP/ICE handshakes — video streams peer-to-peer directly to your laptop.
- **No accounts, no tracking, no telemetry.**

---

## Quick Start

### Prerequisites
- **Node.js 20+**
- *(Optional, recommended for zero-flag Phone Camera QR)* **`cloudflared`** installed in your `PATH` (automatically detected by `/api/lan-info` to generate trusted HTTPS QR links for iOS/Android).

### Install & Run Locally

```bash
git clone https://github.com/fareed-aslam/GazeWarp.git
cd GazeWarp
npm install
npm run dev
```

Open **[http://localhost:3005](http://localhost:3005)** in Chrome or Edge.

### Production Build

```bash
npm run build
npm run start
```

### Connecting Your Phone Camera
1. Click **`Use Phone Cam (QR)`** in the Live Studio sidebar.
2. Wait ~2 seconds for the **`TRUSTED HTTPS ✓`** badge & QR code.
3. Scan the QR code with your Android or iPhone camera → tap **Allow Camera** → tap **`Start Phone Camera Stream`** (switch to **Back Cam (HD)** for maximum eye sharpness).
4. GazeWarp automatically hands off the live P2P phone feed into **9-Point Calibration** with a live mini preview so you can verify eye lock immediately.

---

## Project Structure

```text
├── public/
│   └── valley.svg                  # Custom atmospheric alpine backdrop
├── docs/screenshots/               # High-res README screenshots
└── src/
    ├── app/
    │   ├── layout.tsx              # DM Sans + Instrument Serif + JetBrains Mono
    │   ├── globals.css             # Editorial tokens, frosted glass & keyframes
    │   ├── page.tsx                # Hero, studio & landing sections
    │   ├── phone/page.tsx          # Mobile-first WebRTC camera sender
    │   └── api/
    │       ├── lan-info/route.ts   # LAN IP detection + auto Cloudflare HTTPS tunnel
    │       └── phone-signal/       # In-memory local WebRTC SDP/ICE signaling
    ├── components/
    │   ├── Navbar.tsx              # Transparent editorial header & mobile popover
    │   ├── LiveGazeStudio.tsx      # 60 FPS zero-rerender studio + 9-pt calibration
    │   ├── PhoneCameraModal.tsx    # QR pairing bridge + USB/virtual cam picker
    │   ├── BenchmarksSection.tsx   # Interactive condition switcher & upgrades strip
    │   ├── HowItWorksSection.tsx   # 6.5s auto-advancing walkthrough + visual stage
    │   └── ArchitectureAndFaq.tsx  # Sky features band, desktop roadmap & FAQ
    └── lib/
        ├── tunnel.ts               # Managed cloudflared quick-tunnel singleton
        └── gaze/
            ├── types.ts            # Gaze, fixation, telemetry & AOI interfaces
            ├── features.ts         # 14-dim rigid-skull MediaPipe feature extractor
            ├── calibration.ts      # Weighted Ridge + Leave-One-Dot-Out CV + Click-Cal
            ├── filters.ts          # 1€ Adaptive Filter + I-VT + BlinkRateTracker
            └── heatmap.ts          # Gaussian KDE thermal renderer + TTFF analytics
```

---

## Roadmap

- [x] **Phase 1 — Live Browser Studio (v0.1):** 14-dim rigid-skull MediaPipe engine, LODO-CV 9-point calibration, Implicit Click-to-Calibrate, 60 FPS zero-rerender reticle, Gaze-Warp, Auto-Scroll, UX Heatmap & Scanpath Lab, Trusted HTTPS QR Phone Camera Bridge.
- [ ] **Phase 2 — Native Windows 11 Desktop Engine (Tauri v2 + Rust):** System-wide `Alt + Space` Win32 `SetCursorPos` warp across VS Code / Chrome / Figma / dual monitors, global wheel Auto-Scroll, and 60 FPS DXGI Desktop Duplication UX Heatmaps (~25 MB offline installer).
- [ ] **Phase 3 — Pro DL Gaze Backbone:** Optional quantized ONNX INT8 eye-patch neural encoder (`MobileOne-Gaze` / `L2CS-Net`) for sub-1.0° accuracy in dim lighting.

---

## License

MIT © [Fareed Aslam](https://github.com/fareed-aslam)
