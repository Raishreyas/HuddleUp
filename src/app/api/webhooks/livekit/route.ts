export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { WebhookReceiver, type WebhookEvent } from "livekit-server-sdk";
import { db } from "@/lib/db";

export async function POST(request: Request) {
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;

  if (!apiKey || !apiSecret) {
    return NextResponse.json(
      { error: "LiveKit webhook credentials are not configured" },
      { status: 500 }
    );
  }

  const rawBody = await request.text();
  const authHeader = request.headers.get("authorization");

  if (!authHeader) {
    return NextResponse.json(
      { error: "Missing Authorization header" },
      { status: 401 }
    );
  }

  let event: WebhookEvent;
  try {
    const receiver = new WebhookReceiver(apiKey, apiSecret);
    event = await receiver.receive(rawBody, authHeader);
  } catch {
    return NextResponse.json(
      { error: "Invalid webhook signature" },
      { status: 401 }
    );
  }

  try {
    switch (event.event) {
      case "room_finished": {
        const roomName = event.room?.name;
        if (roomName) {
          const room = await db.room.findUnique({
            where: { id: roomName },
            select: { id: true, status: true },
          });

          if (room) {
            await db.room.updateMany({
              where: { id: room.id, status: { not: "ended" } },
              data: { status: "ended" },
            });
            await db.breakoutSession.updateMany({
              where: { roomId: room.id, status: "active" },
              data: { status: "ended" },
            });
          }
        }
        break;
      }

      case "participant_left": {
        const roomName = event.room?.name;
        const identity = event.participant?.identity;
        if (roomName && identity) {
          await db.participant.updateMany({
            where: { roomId: roomName, userId: identity },
            data: { leftAt: new Date() },
          });
        }
        break;
      }

      case "egress_ended": {
        const egressId = event.egressInfo?.egressId;
        if (egressId) {
          await db.recording.updateMany({
            where: { id: egressId, endedAt: null },
            data: { endedAt: new Date() },
          });
        }
        break;
      }

      default:
        break;
    }

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (error) {
    console.error("Error reconciling LiveKit webhook event:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
