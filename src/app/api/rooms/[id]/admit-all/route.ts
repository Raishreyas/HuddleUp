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

    const room = await db.room.findUnique({
      where: { id: roomId },
      select: { id: true, hostId: true, status: true },
    });

    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    if (room.hostId !== user.clerkId) {
      return NextResponse.json(
        { error: "Forbidden: Only the host can manage the lobby" },
        { status: 403 }
      );
    }

    const result = await db.participant.updateMany({
      where: { roomId, status: "waiting" },
      data: { status: "admitted" },
    });

    if (result.count > 0 && room.status === "waiting") {
      await db.room.update({
        where: { id: roomId },
        data: { status: "active" },
      });
    }

    return NextResponse.json({ admittedCount: result.count });
  } catch (error) {
    console.error("Error admitting all participants:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
