export const dynamic = "force-dynamic";


import { NextResponse } from "next/server";
import { syncUser } from "@/lib/user";
import { db } from "@/lib/db";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await syncUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: roomId } = await params;

    const room = await db.room.findUnique({
      where: { id: roomId },
      select: {
        id: true,
        name: true,
        hostId: true,
        status: true,
        recordings: {
          where: { endedAt: null },
          select: { id: true },
          take: 1,
        },
        breakouts: {
          where: { status: "active" },
          select: { id: true },
          take: 1,
        },
      },
    });

    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const isHost = room.hostId === user.clerkId;
    const activeRecordingId = room.recordings[0]?.id || null;
    const activeBreakoutSessionId = room.breakouts[0]?.id || null;

    if (isHost) {
      const participants = await db.participant.findMany({
        where: { roomId },
        select: {
          id: true,
          roomId: true,
          userId: true,
          role: true,
          status: true,
          joinedAt: true,
          user: {
            select: {
              name: true,
              avatarUrl: true,
            },
          },
        },
      });

      const admitted = participants.filter((p) => p.status === "admitted");
      const waiting = participants.filter((p) => p.status === "waiting");
      const currentUserParticipant = participants.find(
        (p) => p.userId === user.clerkId
      );

      return NextResponse.json({
        id: room.id,
        name: room.name,
        hostId: room.hostId,
        status: room.status,
        isHost: true,
        currentUserStatus: currentUserParticipant?.status || null,
        admitted,
        waiting,
        activeRecordingId,
        activeBreakoutSessionId,
      });
    }

    const currentUserParticipant = await db.participant.findUnique({
      where: {
        roomId_userId: {
          roomId,
          userId: user.clerkId,
        },
      },
      select: { status: true },
    });

    return NextResponse.json({
      id: room.id,
      name: room.name,
      status: room.status,
      isHost: false,
      currentUserStatus: currentUserParticipant?.status || null,
      activeRecordingId,
      activeBreakoutSessionId,
    });
  } catch (error) {
    console.error("Error fetching room details:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
