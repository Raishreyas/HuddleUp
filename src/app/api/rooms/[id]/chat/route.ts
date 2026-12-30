export const dynamic = "force-dynamic";


import { NextResponse } from "next/server";
import { z } from "zod";
import { syncUser } from "@/lib/user";
import { db } from "@/lib/db";

const chatMessageSchema = z.object({
  content: z.string().trim().min(1, "Message cannot be empty").max(2000),
});

async function verifyChatMembership(roomId: string, clerkId: string) {
  const room = await db.room.findUnique({
    where: { id: roomId },
    select: { id: true, hostId: true },
  });

  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  if (room.hostId === clerkId) {
    return null;
  }

  const participant = await db.participant.findUnique({
    where: {
      roomId_userId: {
        roomId,
        userId: clerkId,
      },
    },
    select: { status: true },
  });

  if (!participant || participant.status !== "admitted") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return null;
}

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
    const membershipError = await verifyChatMembership(roomId, user.clerkId);
    if (membershipError) {
      return membershipError;
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = chatMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid message" },
        { status: 400 }
      );
    }

    const message = await db.message.create({
      data: {
        roomId,
        senderId: user.clerkId,
        content: parsed.data.content,
      },
      include: {
        sender: {
          select: { name: true },
        },
      },
    });

    return NextResponse.json(message, { status: 201 });
  } catch (error) {
    console.error("Error saving message:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

// GET: Retrieve past messages for persistence in UI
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
    const membershipError = await verifyChatMembership(roomId, user.clerkId);
    if (membershipError) {
      return membershipError;
    }

    const messages = await db.message.findMany({
      where: { roomId },
      orderBy: { sentAt: "asc" },
      include: {
        sender: {
          select: { name: true },
        },
      },
    });

    return NextResponse.json(messages);
  } catch (error) {
    console.error("Error fetching messages:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
