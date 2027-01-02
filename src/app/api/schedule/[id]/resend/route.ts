export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { syncUser } from "@/lib/user";
import { db } from "@/lib/db";
import { generateIcs } from "@/lib/ics";
import { sendMeetingInvites, type InviteDeliveryResult } from "@/lib/email";
import { resolveOrigin } from "@/lib/origin";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await syncUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const schedule = await db.schedule.findUnique({ where: { id } });
    if (!schedule) {
      return NextResponse.json(
        { error: "Schedule not found" },
        { status: 404 },
      );
    }

    if (schedule.hostId !== user.clerkId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (schedule.inviteeEmails.length === 0) {
      return NextResponse.json(
        { error: "No invitees to resend to" },
        { status: 400 },
      );
    }

    const origin = resolveOrigin(request);
    const joinUrl = schedule.roomId
      ? `${origin}/room/${schedule.roomId}`
      : `${origin}/schedule/${schedule.id}`;

    let inviteDelivery: InviteDeliveryResult;
    try {
      const icsContent = generateIcs({
        uid: schedule.id,
        title: schedule.title,
        startAt: schedule.startAt,
        endAt: schedule.endAt,
        joinUrl,
        organizerName: user.name,
        organizerEmail: user.email,
        inviteeEmails: schedule.inviteeEmails,
        method: "REQUEST",
        status: "CONFIRMED",
        sequence: 0,
      });

      inviteDelivery = await sendMeetingInvites({
        title: schedule.title,
        startAt: schedule.startAt,
        endAt: schedule.endAt,
        joinUrl,
        organizerName: user.name,
        inviteeEmails: schedule.inviteeEmails,
        icsContent,
        kind: "invite",
      });
    } catch (inviteError) {
      console.error("Error resending meeting invites:", inviteError);
      inviteDelivery = {
        status: "failed",
        sentCount: 0,
        failedEmails: schedule.inviteeEmails,
      };
    }

    return NextResponse.json({ inviteDelivery }, { status: 200 });
  } catch (error) {
    console.error("Error resending schedule invites:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
