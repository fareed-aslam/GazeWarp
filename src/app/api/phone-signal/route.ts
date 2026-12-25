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
