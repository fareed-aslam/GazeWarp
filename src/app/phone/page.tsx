"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Eye,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Square,
  Wifi,
} from "lucide-react";

type ConnState =
  | "idle"
  | "starting-cam"
  | "connecting"
  | "connected"
  | "error";

function PhoneSenderInner() {
  const searchParams = useSearchParams();
  const initialRoom = (searchParams.get("room") ?? "").toUpperCase();

  const [roomCode, setRoomCode] = useState(initialRoom);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [quality, setQuality] = useState<"480p" | "720p">("480p");
  const [status, setStatus] = useState<ConnState>("idle");
  const [statusMsg, setStatusMsg] = useState("Ready to stream to your laptop");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isInsecureOrigin, setIsInsecureOrigin] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pollRef = useRef<number | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const wakeLockRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const insecure =
        window.location.protocol !== "https:" &&
        window.location.hostname !== "localhost" &&
        window.location.hostname !== "127.0.0.1";
      setIsInsecureOrigin(insecure && !navigator.mediaDevices);
    }
  }, []);

  const cleanup = useCallback(() => {
    if (pollRef.current) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => cleanup();
  }, [cleanup]);

  const startStreaming = useCallback(
    async (overrideFacing?: "user" | "environment", overrideQuality?: "480p" | "720p") => {
      const cleanRoom = roomCode.trim().toUpperCase();
      if (!cleanRoom) {
        setErrorMsg("Enter the 6-character room code shown on your laptop.");
        return;
      }

      const activeFacing = overrideFacing ?? facing;
      const activeQuality = overrideQuality ?? quality;

      cleanup();
      setErrorMsg(null);
      setStatus("starting-cam");
      setStatusMsg("Opening phone camera...");

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setIsInsecureOrigin(true);
        setStatus("error");
        setErrorMsg(
          "Mobile browser blocked camera on plain HTTP. Use the HTTPS link or enable Chrome LAN flag below."
        );
        return;
      }

      try {
        const constraints: MediaStreamConstraints = {
          audio: false,
          video: {
            facingMode: { ideal: activeFacing },
            width: { ideal: activeQuality === "720p" ? 1280 : 640 },
            height: { ideal: activeQuality === "720p" ? 720 : 480 },
            frameRate: { ideal: 30, max: 30 },
          },
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        // Request wake lock so phone screen stays awake during tracking
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const navAny = navigator as any;
          if (navAny.wakeLock?.request) {
            wakeLockRef.current = await navAny.wakeLock.request("screen");
          }
        } catch {
          // Non-fatal
        }

        setStatus("connecting");
        setStatusMsg("Connecting P2P WebRTC to laptop...");

        const pc = new RTCPeerConnection({
          iceServers: [
            { urls: "stun:stun.l.google.com:19302" },
            { urls: "stun:stun1.l.google.com:19302" },
            { urls: "stun:stun.cloudflare.com:3478" },
          ],
        });
        pcRef.current = pc;

        stream.getTracks().forEach((track) => {
          if (track.kind === "video" && "contentHint" in track) {
            track.contentHint = "motion";
          }
          pc.addTrack(track, stream);
        });

        pc.onicecandidate = (ev) => {
          if (ev.candidate) {
            fetch("/api/phone-signal", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "ice",
                room: cleanRoom,
                role: "phone",
                candidate: ev.candidate.toJSON(),
              }),
            }).catch(() => {});
          }
        };

        pc.oniceconnectionstatechange = () => {
          if (
            pc.iceConnectionState === "connected" ||
            pc.iceConnectionState === "completed"
          ) {
            setStatus("connected");
            setStatusMsg("Live P2P stream active — check your laptop for 9-Point Calibration!");
          } else if (pc.iceConnectionState === "checking") {
            setStatusMsg("Handshaking P2P ICE with laptop...");
          } else if (pc.iceConnectionState === "failed") {
            setStatus("error");
            setErrorMsg("P2P ICE failed. Tap Start again on the same Wi-Fi.");
          }
        };

        pc.onconnectionstatechange = () => {
          if (pc.connectionState === "connected") {
            setStatus("connected");
            setStatusMsg("Live P2P stream active — check your laptop for 9-Point Calibration!");
          } else if (
            pc.connectionState === "failed" ||
            pc.connectionState === "disconnected"
          ) {
            setStatus("error");
            setErrorMsg("Connection dropped. Tap Start to reconnect.");
          }
        };

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        await fetch("/api/phone-signal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "offer",
            room: cleanRoom,
            sdp: offer,
            facing: activeFacing,
          }),
        });

        let appliedAnswer = false;
        let seenHostCandidates = 0;

        pollRef.current = window.setInterval(async () => {
          try {
            const res = await fetch(
              `/api/phone-signal?room=${encodeURIComponent(cleanRoom)}`
            );
            const data = await res.json();
            if (!data.exists) return;

            if (data.answer && !appliedAnswer && pc.signalingState !== "stable") {
              appliedAnswer = true;
              await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
            }

            if (
              appliedAnswer &&
              Array.isArray(data.hostCandidates) &&
              data.hostCandidates.length > seenHostCandidates
            ) {
              const nextBatch = data.hostCandidates.slice(seenHostCandidates);
              seenHostCandidates = data.hostCandidates.length;
              for (const c of nextBatch) {
                await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
              }
            }
          } catch {
            // Keep polling
          }
        }, 650);
      } catch (err) {
        cleanup();
        setStatus("error");
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Camera permission denied or unavailable."
        );
      }
    },
    [roomCode, facing, quality, cleanup]
  );

  const handleFlipCamera = () => {
    const next = facing === "user" ? "environment" : "user";
    setFacing(next);
    if (status === "connected" || status === "connecting") {
      startStreaming(next, quality);
    }
  };

  const handleQualityToggle = () => {
    const next = quality === "480p" ? "720p" : "480p";
    setQuality(next);
    if (status === "connected" || status === "connecting") {
      startStreaming(facing, next);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a1324] px-4 py-6 text-white">
      <div className="mx-auto max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1955e9] text-white shadow-md shadow-[#1955e9]/40">
              <Eye className="h-4 w-4" />
            </span>
            <div>
              <div className="text-base font-bold tracking-tight">
                GazeWarp <span className="font-serif italic text-[#83c6ff]">Phone Cam</span>
              </div>
              <div className="text-[11px] text-slate-400">
                P2P Local Wi-Fi WebRTC Bridge
              </div>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold ${
              status === "connected"
                ? "bg-emerald-500/20 text-emerald-300"
                : status === "connecting"
                  ? "bg-amber-500/20 text-amber-300"
                  : "bg-white/10 text-slate-300"
            }`}
          >
            <Wifi className="h-3 w-3" />
            {status === "connected"
              ? "LIVE"
              : status === "connecting"
                ? "PAIRING"
                : "READY"}
          </span>
        </div>

        {/* Live Camera Preview Card */}
        <div className="relative mt-5 overflow-hidden rounded-3xl border border-white/10 bg-[#111c33] shadow-2xl">
          <div className="relative aspect-[4/3] w-full bg-black">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`h-full w-full object-cover ${
                facing === "user" ? "-scale-x-100" : ""
              }`}
            />

            {status === "idle" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                <Smartphone className="h-10 w-10 text-[#83c6ff]/80" />
                <p className="mt-3 text-sm font-semibold text-white">
                  Prop your phone under or beside your laptop screen
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Streams directly over local Wi-Fi P2P — zero cloud video upload.
                </p>
              </div>
            )}

            {status === "connected" && (
              <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-600/90 px-3 py-1 font-mono text-[10px] font-bold text-white shadow">
                <CheckCircle2 className="h-3 w-3" />
                STREAMING TO LAPTOP ({quality.toUpperCase()} ·{" "}
                {facing === "user" ? "FRONT" : "BACK"})
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="space-y-4 p-4">
            <div>
              <label className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Laptop Room Code
              </label>
              <input
                type="text"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="GW-1234"
                className="mt-1.5 w-full rounded-2xl border border-white/15 bg-black/35 px-4 py-3 font-mono text-base font-bold tracking-widest text-white placeholder:text-slate-500 focus:border-[#1955e9] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleFlipCamera}
                className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5 text-[#83c6ff]" />
                {facing === "user" ? "Front Cam" : "Back Cam (HD)"}
              </button>

              <button
                type="button"
                onClick={handleQualityToggle}
                className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5 text-[#83c6ff]" />
                Quality: {quality}
              </button>
            </div>

            {status === "connected" || status === "connecting" ? (
              <button
                type="button"
                onClick={() => {
                  cleanup();
                  setStatus("idle");
                  setStatusMsg("Disconnected");
                }}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-rose-600 py-3.5 text-sm font-bold text-white shadow-lg transition hover:bg-rose-500 cursor-pointer"
              >
                <Square className="h-4 w-4" />
                Stop Streaming
              </button>
            ) : (
              <button
                type="button"
                onClick={() => startStreaming()}
                className="gw-btn gw-btn-primary w-full"
              >
                <Camera className="h-4 w-4" />
                Start Phone Camera Stream
              </button>
            )}

            <p className="text-center text-xs text-slate-400">{statusMsg}</p>
          </div>
        </div>

        {/* Error / Mobile HTTPS Helper */}
        {(errorMsg || isInsecureOrigin) && (
          <div className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 text-xs text-amber-100">
            <div className="flex items-center gap-2 font-bold text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Mobile Camera HTTPS Requirement
            </div>
            {errorMsg && <p className="mt-1.5 text-rose-200">{errorMsg}</p>}
            <p className="mt-2 leading-relaxed text-amber-100/90">
              Mobile browsers require <strong>HTTPS</strong> to open the camera on a local
              Wi-Fi IP. Two quick fixes:
            </p>
            <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-amber-100/90">
              <li>
                <strong>Easiest:</strong> Run{" "}
                <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[11px]">
                  npm run dev:https
                </code>{" "}
                on your laptop and scan the <strong>https://</strong> QR link (tap{" "}
                <em>Advanced → Proceed</em>).
              </li>
              <li>
                <strong>Android Chrome HTTP flag:</strong> Open{" "}
                <code className="rounded bg-black/40 px-1 py-0.5 font-mono text-[10px]">
                  chrome://flags/#unsafely-treat-insecure-origin-as-secure
                </code>{" "}
                and allow this Wi-Fi URL.
              </li>
            </ol>
          </div>
        )}

        <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          100% local peer-to-peer stream · never leaves your Wi-Fi
        </div>
      </div>
    </div>
  );
}

export default function PhoneCameraPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0a1324] text-sm text-slate-300">
          Loading Phone Camera Bridge...
        </div>
      }
    >
      <PhoneSenderInner />
    </Suspense>
  );
}
