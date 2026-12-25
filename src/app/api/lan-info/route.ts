import os from "node:os";
import { NextResponse } from "next/server";
import { ensureHttpsTunnel } from "@/lib/tunnel";

export const dynamic = "force-dynamic";

function rankIp(name: string, address: string): number {
  const lower = name.toLowerCase();
  if (
    lower.includes("vethernet") ||
    lower.includes("wsl") ||
    lower.includes("vmware") ||
    lower.includes("virtual") ||
    lower.includes("docker") ||
    lower.includes("tailscale") ||
    lower.includes("loopback")
  ) {
    return 100;
  }
  if (lower.includes("wi-fi") || lower.includes("wifi") || lower.includes("wlan")) {
    return 1;
  }
  if (address.startsWith("192.168.")) return 5;
  if (address.startsWith("10.")) return 10;
  if (address.startsWith("172.")) return 15;
  return 50;
}

export async function GET(request: Request) {
  const nets = os.networkInterfaces();
  const candidates: Array<{ name: string; address: string; rank: number }> = [];

  for (const [name, list] of Object.entries(nets)) {
    if (!list) continue;
    for (const iface of list) {
      if (iface.family === "IPv4" && !iface.internal) {
        candidates.push({
          name,
          address: iface.address,
          rank: rankIp(name, iface.address),
        });
      }
    }
  }

  candidates.sort((a, b) => a.rank - b.rank);
  const url = new URL(request.url);
  const port = url.port || "3005";

  // Automatically spin up a free trusted Cloudflare HTTPS URL for frictionless mobile camera access
  const tunnel = await ensureHttpsTunnel(port);

  return NextResponse.json({
    lanIp: candidates[0]?.address ?? null,
    allIps: candidates.map((c) => ({ name: c.name, address: c.address })),
    protocol: url.protocol,
    port,
    tunnelUrl: tunnel.tunnelUrl,
    tunnelStatus: tunnel.tunnelStatus,
    tunnelError: tunnel.tunnelError,
  });
}
