export const dynamic = "force-dynamic";


import { NextResponse } from "next/server";
import { syncUser } from "@/lib/user";
import { db } from "@/lib/db";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await syncUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: roomId } = await params;

    // Check if room exists
    const room = await db.room.findUnique({
      where: { id: roomId },
    });

    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    if (room.status === "ended") {
      return NextResponse.json(
        { error: "This meeting has ended" },
        { status: 410 }
      );
    }

    // Check if user is host
    const isHost = room.hostId === user.clerkId;

    const participant = await db.participant.upsert({
      where: {
        roomId_userId: {
          roomId,
          userId: user.clerkId,
        },
      },
      create: {
        roomId,
        userId: user.clerkId,
        role: isHost ? "host" : "participant",
        status: isHost ? "admitted" : "waiting",
      },
      update: isHost ? { role: "host", status: "admitted" } : {},
    });

    if (!isHost && participant.status === "denied") {
      return NextResponse.json(
        { error: "Access denied by host", status: "denied" },
        { status: 403 }
      );
    }

    return NextResponse.json(participant);
  } catch (error) {
    console.error("Error joining room:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
