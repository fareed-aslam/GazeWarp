"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  Copy,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Usb,
  Wifi,
  X,
} from "lucide-react";

interface PhoneCameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPhoneStreamReady: (
    stream: MediaStream,
    pc: RTCPeerConnection,
    roomCode: string,
    facing: "user" | "environment"
  ) => void;
  availableDevices: MediaDeviceInfo[];
  selectedDeviceId: string;
  onSelectLocalDevice: (deviceId: string) => void;
  onRefreshDevices: () => void;
}

function generateRoomCode(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `GW-${digits}`;
}

export function PhoneCameraModal({
  isOpen,
  onClose,
  onPhoneStreamReady,
  availableDevices,
  selectedDeviceId,
  onSelectLocalDevice,
  onRefreshDevices,
}: PhoneCameraModalProps) {
  const [roomCode, setRoomCode] = useState("");
  const [lanIp, setLanIp] = useState<string | null>(null);
  const [port, setPort] = useState("3005");
  const [tunnelUrl, setTunnelUrl] = useState<string | null>(null);
  const [tunnelLoading, setTunnelLoading] = useState(false);
  const [tunnelError, setTunnelError] = useState<string | null>(null);
  const [customOrigin, setCustomOrigin] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pairStatus, setPairStatus] = useState<
    "waiting" | "negotiating" | "connected" | "error"
  >("waiting");
  const [pairNote, setPairNote] = useState("Preparing secure HTTPS QR link...");

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pollRef = useRef<number | null>(null);
  const pendingStreamRef = useRef<MediaStream | null>(null);
  const handedOffRef = useRef(false);

  const phoneUrl = (() => {
    if (!roomCode) return "";
    if (customOrigin.trim()) {
      const clean = customOrigin.trim().replace(/\/+$/, "");
      return `${clean}/phone?room=${roomCode}`;
    }
    if (tunnelUrl) {
      return `${tunnelUrl.replace(/\/+$/, "")}/phone?room=${roomCode}`;
    }
    if (typeof window !== "undefined" && window.location.protocol === "https:") {
      return `${window.location.origin}/phone?room=${roomCode}`;
    }
    const host = lanIp || (typeof window !== "undefined" ? window.location.hostname : "localhost");
    return `http://${host}:${port}/phone?room=${roomCode}`;
  })();

  const isTrustedHttps = phoneUrl.startsWith("https://");

  const stopNegotiation = useCallback((closePeer = true) => {
    if (pollRef.current) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
    if (closePeer && pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
  }, []);

  const loadNetworkAndTunnel = useCallback(() => {
    setTunnelLoading(true);
    setTunnelError(null);
    fetch("/api/lan-info")
      .then((r) => r.json())
      .then((data) => {
        if (data.lanIp) setLanIp(data.lanIp);
        if (data.port) setPort(String(data.port));
        if (data.tunnelUrl) {
          setTunnelUrl(data.tunnelUrl);
          setPairNote("Scan QR with your phone camera — opens directly over trusted HTTPS!");
        } else if (data.tunnelError) {
          setTunnelError(data.tunnelError);
          setPairNote("HTTPS tunnel unavailable; you can paste a tunnel URL or select a USB cam.");
        }
      })
      .catch(() => {
        setTunnelError("Could not reach local signaling server.");
      })
      .finally(() => {
        setTunnelLoading(false);
      });
  }, []);

  // Initialize room & fetch trusted HTTPS tunnel when modal opens
  useEffect(() => {
    if (!isOpen) {
      stopNegotiation(true);
      return;
    }

    const code = generateRoomCode();
    setRoomCode(code);
    setPairStatus("waiting");
    setPairNote("Starting instant trusted HTTPS link for your phone...");
    setQrDataUrl(null);
    pendingStreamRef.current = null;
    handedOffRef.current = false;

    fetch("/api/phone-signal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create", room: code }),
    }).catch(() => {});

    loadNetworkAndTunnel();
    onRefreshDevices();

    return () => {
      stopNegotiation(false);
    };
  }, [isOpen, loadNetworkAndTunnel, onRefreshDevices, stopNegotiation]);

  // Generate QR data URL whenever phoneUrl updates (wait while tunnel is loading so user doesn't scan HTTP!)
  useEffect(() => {
    if (!isOpen || !phoneUrl || tunnelLoading) return;
    let cancelled = false;
    import("qrcode")
      .then((QRCode) =>
        QRCode.toDataURL(phoneUrl, {
          width: 240,
          margin: 1,
          color: { dark: "#101d35", light: "#ffffff" },
        })
      )
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, phoneUrl, tunnelLoading]);

  // Poll signaling endpoint for incoming phone WebRTC offer
  useEffect(() => {
    if (!isOpen || !roomCode) return;

    let handledOfferSdp: string | null = null;
    let seenPhoneCandidates = 0;

    pollRef.current = window.setInterval(async () => {
      try {
        const res = await fetch(
          `/api/phone-signal?room=${encodeURIComponent(roomCode)}`
        );
        const data = await res.json();
        if (!data.exists || !data.offer) return;

        if (data.offer.sdp !== handledOfferSdp) {
          handledOfferSdp = data.offer.sdp;
          seenPhoneCandidates = 0;
          setPairStatus("negotiating");
          setPairNote("Phone detected! Connecting live P2P camera feed...");

          if (pcRef.current) {
            pcRef.current.close();
          }

          const pc = new RTCPeerConnection({
            iceServers: [
              { urls: "stun:stun.l.google.com:19302" },
              { urls: "stun:stun1.l.google.com:19302" },
              { urls: "stun:stun.cloudflare.com:3478" },
            ],
          });
          pcRef.current = pc;

          const phoneFacing: "user" | "environment" =
            data.phoneCameraFacing === "environment" ? "environment" : "user";

          const tryCompleteHandoff = () => {
            if (handedOffRef.current) return;
            const stream = pendingStreamRef.current;
            const connected =
              pc.connectionState === "connected" ||
              pc.iceConnectionState === "connected" ||
              pc.iceConnectionState === "completed";
            if (!stream || !connected) return;

            handedOffRef.current = true;
            setPairStatus("connected");
            setPairNote("Phone camera live! Launching 9-Point Calibration...");
            if (pollRef.current) {
              window.clearInterval(pollRef.current);
              pollRef.current = null;
            }
            pcRef.current = null;
            onPhoneStreamReady(stream, pc, roomCode, phoneFacing);
            onClose();
          };

          pc.onicecandidate = (ev) => {
            if (ev.candidate) {
              fetch("/api/phone-signal", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "ice",
                  room: roomCode,
                  role: "host",
                  candidate: ev.candidate.toJSON(),
                }),
              }).catch(() => {});
            }
          };

          pc.ontrack = (ev) => {
            pendingStreamRef.current = ev.streams?.[0] ?? new MediaStream([ev.track]);
            setPairNote("Video track received — finishing P2P ICE handshake...");
            tryCompleteHandoff();
          };

          pc.oniceconnectionstatechange = () => {
            if (
              pc.iceConnectionState === "connected" ||
              pc.iceConnectionState === "completed"
            ) {
              tryCompleteHandoff();
            } else if (pc.iceConnectionState === "failed") {
              setPairStatus("error");
              setPairNote("P2P connection failed — ensure both devices have internet/Wi-Fi and retry.");
            }
          };

          pc.onconnectionstatechange = () => {
            if (pc.connectionState === "connected") {
              tryCompleteHandoff();
            }
          };

          await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);

          await fetch("/api/phone-signal", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "answer",
              room: roomCode,
              sdp: answer,
            }),
          });
        }

        if (
          pcRef.current &&
          Array.isArray(data.phoneCandidates) &&
          data.phoneCandidates.length > seenPhoneCandidates
        ) {
          const batch = data.phoneCandidates.slice(seenPhoneCandidates);
          seenPhoneCandidates = data.phoneCandidates.length;
          for (const c of batch) {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
          }
        }
      } catch {
        // Retry silently on next poll
      }
    }, 550);

    return () => {
      if (pollRef.current) {
        window.clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [isOpen, roomCode, onPhoneStreamReady, onClose]);

  if (!isOpen) return null;

  const copyLink = () => {
    if (!phoneUrl) return;
    navigator.clipboard.writeText(phoneUrl).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b1526]/75 p-4 backdrop-blur-md">
      <div className="gw-window relative max-h-[92vh] w-full max-w-2xl overflow-y-auto bg-[#fafbfcf8] text-[#101d35]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#233b641f] bg-[#eaf5ffad] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1955e9] text-white shadow-sm">
              <Smartphone className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-base font-bold tracking-tight">
                Connect Phone Camera{" "}
                <em className="gw-serif text-lg">instantly.</em>
              </h3>
              <p className="text-xs text-[#405373]">
                Scan QR on Android or iPhone — opens over trusted HTTPS, zero flags or app
                needed.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#233b6426] bg-white text-[#293b58] hover:bg-[#eef6ff] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-6 p-6 md:grid-cols-12">
          {/* Left: QR Code & Live Status */}
          <div className="flex flex-col items-center rounded-2xl border border-[#233b641f] bg-white p-4 text-center md:col-span-5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[10.5px] font-bold ${
                isTrustedHttps
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-[#e6f1ff] text-[#1955e9]"
              }`}
            >
              <Wifi className="h-3 w-3" />
              {isTrustedHttps ? `HTTPS · ${roomCode}` : `ROOM ${roomCode}`}
            </span>

            <div className="mt-3 flex h-44 w-44 items-center justify-center overflow-hidden rounded-2xl border border-[#233b641a] bg-white p-2 shadow-sm">
              {tunnelLoading ? (
                <div className="flex flex-col items-center gap-2 text-xs text-[#1955e9]">
                  <Loader2 className="h-6 w-6 animate-spin" />
                  <span className="font-mono text-[10px]">Creating HTTPS link...</span>
                </div>
              ) : qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrDataUrl}
                  alt="Scan to open GazeWarp Phone Camera"
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="font-mono text-xs text-slate-400">Generating QR...</span>
              )}
            </div>

            <div className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-[#1955e9]">
              <span
                className={`h-2 w-2 rounded-full ${
                  pairStatus === "connected"
                    ? "bg-emerald-500"
                    : pairStatus === "negotiating"
                      ? "animate-ping bg-amber-500"
                      : "animate-pulse bg-[#1955e9]"
                }`}
              />
              {pairStatus === "negotiating"
                ? "Pairing WebRTC..."
                : isTrustedHttps
                  ? "Trusted HTTPS Ready"
                  : "Waiting for Scan"}
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#506685]">{pairNote}</p>
          </div>

          {/* Right: Direct Link + USB/Virtual Cameras */}
          <div className="flex flex-col justify-between gap-4 md:col-span-7">
            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between">
                  <label className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#506685]">
                    Direct Phone Link
                  </label>
                  {isTrustedHttps ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                      TRUSTED HTTPS ✓
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={loadNetworkAndTunnel}
                      className="inline-flex items-center gap-1 rounded-full bg-[#e6f1ff] px-2 py-0.5 font-mono text-[10px] font-bold text-[#1955e9] cursor-pointer"
                    >
                      <RefreshCw className="h-2.5 w-2.5" /> Retry HTTPS
                    </button>
                  )}
                </div>

                <div className="mt-1.5 flex items-center gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={tunnelLoading ? "Starting secure HTTPS tunnel..." : phoneUrl}
                    className="w-full rounded-xl border border-[#233b6426] bg-[#f4f9ff] px-3 py-2 font-mono text-[11px] text-[#101d35]"
                  />
                  <button
                    type="button"
                    disabled={tunnelLoading}
                    onClick={copyLink}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#1955e9] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1047d3] disabled:opacity-50 cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>

                {tunnelError && (
                  <p className="mt-1 text-[11px] text-rose-600">{tunnelError}</p>
                )}
              </div>

              <div>
                <label className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#506685]">
                  Optional Custom HTTPS URL
                </label>
                <input
                  type="text"
                  value={customOrigin}
                  onChange={(e) => setCustomOrigin(e.target.value)}
                  placeholder="Auto-filled via Cloudflare HTTPS above"
                  className="mt-1 w-full rounded-xl border border-[#233b6426] bg-white px-3 py-2 font-mono text-[11px] text-[#101d35] placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* Direct Device Picker for USB / DroidCam / Iriun / Camo / Windows Phone Link */}
            <div className="rounded-2xl border border-[#233b641f] bg-[#f4f9ff] p-3.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#101d35]">
                  <Usb className="h-3.5 w-3.5 text-[#1955e9]" />
                  Or Select USB / Virtual Camera
                </span>
                <button
                  type="button"
                  onClick={onRefreshDevices}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1955e9] hover:underline cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" /> Refresh
                </button>
              </div>
              <p className="mt-0.5 text-[11px] text-[#506685]">
                Works instantly with Windows Phone Link, DroidCam, Iriun, Camo, or USB
                webcams.
              </p>

              <div className="mt-2.5 flex flex-col gap-1.5">
                {availableDevices.length === 0 ? (
                  <span className="font-mono text-[11px] text-[#506685]">
                    Enable browser camera once to list local devices.
                  </span>
                ) : (
                  availableDevices.map((dev, idx) => {
                    const isSelected = dev.deviceId === selectedDeviceId;
                    return (
                      <button
                        key={dev.deviceId || idx}
                        type="button"
                        onClick={() => {
                          onSelectLocalDevice(dev.deviceId);
                          onClose();
                        }}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-medium transition cursor-pointer ${
                          isSelected
                            ? "border-[#1955e9] bg-[#1955e9] text-white"
                            : "border-[#233b641a] bg-white text-[#101d35] hover:border-[#1955e9]"
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <Camera className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            {dev.label || `Camera ${idx + 1}`}
                          </span>
                        </span>
                        {isSelected && (
                          <span className="font-mono text-[10px]">ACTIVE</span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#233b641a] bg-white/80 px-6 py-3 text-[11px] text-[#506685]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Direct P2P WebRTC video stream — never saved on any server.
          </span>
          <span className="font-mono">LAN: {lanIp ?? "local"}</span>
        </div>
      </div>
    </div>
  );
}
