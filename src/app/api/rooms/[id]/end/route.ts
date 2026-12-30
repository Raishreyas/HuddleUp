export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { DataPacket_Kind, RoomServiceClient } from "livekit-server-sdk";
import { syncUser } from "@/lib/user";
import { db } from "@/lib/db";

export async function POST(
  _request: Request,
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
    });

    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    if (room.hostId !== user.clerkId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await db.room.update({
      where: { id: roomId },
      data: { status: "ended" },
    });

    await db.breakoutSession.updateMany({
      where: { roomId, status: "active" },
      data: { status: "ended" },
    });

    try {
      const rawUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL;
      const apiKey = process.env.LIVEKIT_API_KEY;
      const apiSecret = process.env.LIVEKIT_API_SECRET;

      if (rawUrl && apiKey && apiSecret) {
        const livekitHost = rawUrl
          .replace(/^wss:\/\//, "https://")
          .replace(/^ws:\/\//, "http://");
        const roomService = new RoomServiceClient(livekitHost, apiKey, apiSecret);
        const payload = new TextEncoder().encode(
          JSON.stringify({ type: "room_ended" })
        );
        await roomService.sendData(roomId, payload, DataPacket_Kind.RELIABLE, {});
      }
    } catch (livekitError) {
      console.error("Failed to broadcast room_ended via LiveKit:", livekitError);
    }

    return NextResponse.json({ status: "ended" });
  } catch (error) {
    console.error("Error ending room:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
