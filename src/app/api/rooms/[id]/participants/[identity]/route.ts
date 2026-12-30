export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { RoomServiceClient, TrackType } from "livekit-server-sdk";
import { syncUser } from "@/lib/user";
import { db } from "@/lib/db";

const participantActionSchema = z.object({
  action: z.enum(["mute", "remove"]),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; identity: string }> }
) {
  try {
    const user = await syncUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: roomId, identity } = await params;

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = participantActionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request body", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const room = await db.room.findUnique({
      where: { id: roomId },
    });

    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    if (room.hostId !== user.clerkId) {
      return NextResponse.json(
        { error: "Forbidden: Only the host can manage participants" },
        { status: 403 }
      );
    }

    if (parsed.data.action === "remove" && identity === user.clerkId) {
      return NextResponse.json(
        { error: "Host cannot remove themselves from the room" },
        { status: 400 }
      );
    }

    const rawUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL;
    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;

    if (!rawUrl || !apiKey || !apiSecret) {
      return NextResponse.json(
        { error: "LiveKit is not configured" },
        { status: 500 }
      );
    }

    const livekitHost = rawUrl
      .replace(/^wss:\/\//, "https://")
      .replace(/^ws:\/\//, "http://");
    const roomService = new RoomServiceClient(livekitHost, apiKey, apiSecret);

    if (parsed.data.action === "mute") {
      const participant = await roomService.getParticipant(
        roomId,
        identity
      );
      const audioTracks = participant.tracks.filter(
        (track) =>
          track.type === TrackType.AUDIO && !track.muted && Boolean(track.sid)
      );

      for (const track of audioTracks) {
        await roomService.mutePublishedTrack(
          roomId,
          identity,
          track.sid,
          true
        );
      }

      return NextResponse.json({
        status: "muted",
        mutedTracks: audioTracks.length,
      });
    }

    await roomService.removeParticipant(roomId, identity);
    await db.participant.updateMany({
      where: { roomId, userId: identity },
      data: { status: "denied", leftAt: new Date() },
    });

    return NextResponse.json({ status: "removed" });
  } catch (error) {
    console.error("Error managing participant:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
