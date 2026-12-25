import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface SignalRoom {
  room: string;
  createdAt: number;
  offer: RTCSessionDescriptionInit | null;
  answer: RTCSessionDescriptionInit | null;
  phoneCandidates: RTCIceCandidateInit[];
  hostCandidates: RTCIceCandidateInit[];
  phoneCameraFacing?: "user" | "environment";
}

const globalStore = globalThis as unknown as {
  __gazewarpSignalRooms?: Map<string, SignalRoom>;
};

function getRooms(): Map<string, SignalRoom> {
  if (!globalStore.__gazewarpSignalRooms) {
    globalStore.__gazewarpSignalRooms = new Map<string, SignalRoom>();
  }
  // Prune rooms older than 20 minutes
  const cutoff = Date.now() - 20 * 60_000;
  for (const [key, val] of globalStore.__gazewarpSignalRooms.entries()) {
    if (val.createdAt < cutoff) {
      globalStore.__gazewarpSignalRooms.delete(key);
    }
  }
  return globalStore.__gazewarpSignalRooms;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const room = searchParams.get("room")?.trim().toUpperCase();
  if (!room) {
    return NextResponse.json({ error: "Missing room code" }, { status: 400 });
  }

  const rooms = getRooms();
  const data = rooms.get(room);
  if (!data) {
    return NextResponse.json({ exists: false, room }, { status: 200 });
  }

  return NextResponse.json({
    exists: true,
    room: data.room,
    offer: data.offer,
    answer: data.answer,
    phoneCandidates: data.phoneCandidates,
    hostCandidates: data.hostCandidates,
    phoneCameraFacing: data.phoneCameraFacing ?? "user",
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: "create" | "offer" | "answer" | "ice" | "close";
      room?: string;
      sdp?: RTCSessionDescriptionInit;
      candidate?: RTCIceCandidateInit;
      role?: "host" | "phone";
      facing?: "user" | "environment";
    };

    const room = body.room?.trim().toUpperCase();
    if (!room || !body.action) {
      return NextResponse.json(
        { error: "Missing room or action" },
        { status: 400 }
      );
    }

    const rooms = getRooms();

    if (body.action === "create") {
      rooms.set(room, {
        room,
        createdAt: Date.now(),
        offer: null,
        answer: null,
        phoneCandidates: [],
        hostCandidates: [],
        phoneCameraFacing: "user",
      });
      return NextResponse.json({ ok: true, room });
    }

    if (body.action === "close") {
      rooms.delete(room);
      return NextResponse.json({ ok: true });
    }

    let current = rooms.get(room);
    if (!current) {
      current = {
        room,
        createdAt: Date.now(),
        offer: null,
        answer: null,
        phoneCandidates: [],
        hostCandidates: [],
      };
      rooms.set(room, current);
    }

    if (body.action === "offer" && body.sdp) {
      current.offer = body.sdp;
      current.answer = null;
      current.phoneCandidates = [];
      current.hostCandidates = [];
      if (body.facing) current.phoneCameraFacing = body.facing;
      current.createdAt = Date.now();
      return NextResponse.json({ ok: true });
    }

    if (body.action === "answer" && body.sdp) {
      current.answer = body.sdp;
      current.createdAt = Date.now();
      return NextResponse.json({ ok: true });
    }

    if (body.action === "ice" && body.candidate && body.role) {
      if (body.role === "phone") {
        current.phoneCandidates.push(body.candidate);
      } else {
        current.hostCandidates.push(body.candidate);
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
}
