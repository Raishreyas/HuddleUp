export const dynamic = "force-dynamic";





import { NextResponse } from "next/server";
import { z } from "zod";
import { syncUser } from "@/lib/user";
import { db } from "@/lib/db";

const createRoomSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
});

export async function POST(request: Request) {
  try {
    const user = await syncUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rawText = await request.text();
    let rawBody: unknown = {};
    if (rawText.trim().length > 0) {
      try {
        rawBody = JSON.parse(rawText);
      } catch {
        return NextResponse.json(
          { error: "Invalid JSON body" },
          { status: 400 }
        );
      }
    }

    const parsed = createRoomSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request body", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const roomName =
      parsed.data.name || `Meeting-${Math.random().toString(36).substring(2, 7)}`;

    // Create Room
    const room = await db.room.create({
      data: {
        name: roomName,
        hostId: user.clerkId,
        status: "waiting",
      },
    });

        // Create Participant record for Host
    await db.participant.create({
      data: {
        roomId: room.id,
        userId: user.clerkId,
        role: "host",
        status: "admitted",
      },
    });

    return NextResponse.json({ roomId: room.id }, { status: 201 });
  } catch (error: unknown) {
    console.error("Error creating room:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}



