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
      settled = true;
      clearTimeout(timeout);
      const pending = state.waiters.splice(0, state.waiters.length);
      for (const fn of pending) fn(url);
      resolve({
        tunnelUrl: state.url,
        tunnelStatus: state.status,
        tunnelError: state.error,
      });
    };

    const timeout = setTimeout(() => {
      if (state.status === "starting") {
        state.error = "HTTPS tunnel startup timed out; retrying on next request.";
      }
      finish(state.url);
    }, 12_000);

    try {
      const proc = spawn(
        "cloudflared",
        ["tunnel", "--no-autoupdate", "--url", `http://127.0.0.1:${port}`],
        {
          stdio: ["ignore", "pipe", "pipe"],
          windowsHide: true,
        }
      );

      state.proc = proc;

      const handleChunk = (chunk: Buffer) => {
        const text = chunk.toString("utf8");
        const match = text.match(TRY_CF_REGEX);
        if (match && !state.url) {
          state.url = match[0];
          state.status = "ready";
          state.error = null;
          finish(state.url);
        }
      };

      proc.stdout?.on("data", handleChunk);
      proc.stderr?.on("data", handleChunk);

      proc.on("error", (err) => {
        state.status = "error";
        state.error = err.message;
        state.proc = null;
        finish(null);
      });

      proc.on("exit", () => {
        if (state.proc === proc) {
          state.proc = null;
          if (!state.url) {
            state.status = "error";
            state.error = "cloudflared exited before assigning an HTTPS URL.";
            finish(null);
          } else {
            state.status = "idle";
            state.url = null;
          }
        }
      });
    } catch (err) {
      state.status = "error";
      state.error = err instanceof Error ? err.message : "Failed to spawn cloudflared";
      finish(null);
    }
  });
}
