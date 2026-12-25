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

