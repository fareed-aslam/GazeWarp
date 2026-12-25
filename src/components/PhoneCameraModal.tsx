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
