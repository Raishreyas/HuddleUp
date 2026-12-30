export const dynamic = "force-dynamic";


import { NextResponse } from "next/server";
import { EgressClient } from "livekit-server-sdk";
import { z } from "zod";
import { syncUser } from "@/lib/user";
import { db } from "@/lib/db";

const stopRecordingSchema = z.object({
  recordingId: z.string().trim().min(1, "Missing recordingId"),
});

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

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = stopRecordingSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request body", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { recordingId } = parsed.data;

    // Verify room exists and current user is host
    const room = await db.room.findUnique({
      where: { id: roomId },
    });

    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    if (room.hostId !== user.clerkId) {
      return NextResponse.json(
        { error: "Forbidden: Only the host can stop recordings" },
        { status: 403 }
      );
    }

    const existingRecording = await db.recording.findFirst({
      where: { id: recordingId, roomId },
    });

    if (!existingRecording) {
      return NextResponse.json(
        { error: "Recording not found in this room" },
        { status: 404 }
      );
    }

    const apiKey = process.env.LIVEKIT_API_KEY!;
    const apiSecret = process.env.LIVEKIT_API_SECRET!;
    const wsUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL!;

    // Stop LiveKit Egress
    const egressClient = new EgressClient(wsUrl, apiKey, apiSecret);
    await egressClient.stopEgress(recordingId);

    // Update database entry
    const recording = await db.recording.update({
      where: { id: existingRecording.id },
      data: {
        endedAt: new Date(),
      },
    });

    return NextResponse.json(recording);
  } catch (error: unknown) {
    console.error("Error stopping recording:", error);
    const message =
      error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
