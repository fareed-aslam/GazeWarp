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

