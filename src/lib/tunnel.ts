import { spawn, type ChildProcess } from "node:child_process";

interface TunnelState {
  url: string | null;
  status: "idle" | "starting" | "ready" | "error";
  error: string | null;
  proc: ChildProcess | null;
  waiters: Array<(url: string | null) => void>;
}

const g = globalThis as unknown as { __gazewarpTunnel?: TunnelState };

function getState(): TunnelState {
  if (!g.__gazewarpTunnel) {
    g.__gazewarpTunnel = {
      url: null,
      status: "idle",
      error: null,
      proc: null,
      waiters: [],
    };
  }
  return g.__gazewarpTunnel;
}

const TRY_CF_REGEX = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;

/**
 * Ensures a single trusted HTTPS Cloudflare Quick Tunnel pointing to local port
 * is running so mobile phones can scan the QR code and open the camera directly
 * without Chrome flags or self-signed cert warnings.
 */
export async function ensureHttpsTunnel(port = "3005"): Promise<{
  tunnelUrl: string | null;
  tunnelStatus: TunnelState["status"];
  tunnelError: string | null;
}> {
  const state = getState();

  if (state.status === "ready" && state.url && state.proc && !state.proc.killed) {
    return {
      tunnelUrl: state.url,
      tunnelStatus: "ready",
      tunnelError: null,
    };
  }

  if (state.status === "starting") {
    const url = await new Promise<string | null>((resolve) => {
      const timer = setTimeout(() => resolve(state.url), 9000);
      state.waiters.push((u) => {
        clearTimeout(timer);
        resolve(u);
      });
    });
    return {
      tunnelUrl: url,
      tunnelStatus: state.status,
      tunnelError: state.error,
    };
  }

  state.status = "starting";
  state.error = null;
  state.url = null;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (url: string | null) => {
      if (settled) return;
