export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { syncUser } from "@/lib/user";
import { db } from "@/lib/db";
import { generateIcs } from "@/lib/ics";
import { sendMeetingInvites, type InviteDeliveryResult } from "@/lib/email";
import { resolveOrigin } from "@/lib/origin";

const updateScheduleSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(150).optional(),
  startAt: z.coerce.date().optional(),
  endAt: z.coerce.date().optional(),
  inviteeEmails: z
    .union([z.array(z.string()), z.string()])
    .transform((val) => {
      const items = Array.isArray(val) ? val : val.split(",");
      return items.map((e) => e.trim()).filter(Boolean);
    })
    .pipe(z.array(z.string().email("Invalid invitee email address")))
    .optional(),
  notifyInvitees: z.boolean().optional().default(true),
});

async function authorizeScheduleHost(id: string) {
  const user = await syncUser();
  if (!user) {
    return {
      ok: false as const,
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const schedule = await db.schedule.findUnique({ where: { id } });
  if (!schedule) {
    return {
      ok: false as const,
      error: NextResponse.json({ error: "Schedule not found" }, { status: 404 }),
    };
  }

  if (schedule.hostId !== user.clerkId) {
    return {
      ok: false as const,
      error: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return { ok: true as const, user, schedule };
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const auth = await authorizeScheduleHost(id);
    if (!auth.ok) {
      return auth.error;
    }
    const { user, schedule } = auth;

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = updateScheduleSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request body", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const effectiveTitle = parsed.data.title ?? schedule.title;
    const effectiveStart = parsed.data.startAt ?? schedule.startAt;
    const effectiveEnd = parsed.data.endAt ?? schedule.endAt;
    const effectiveEmails = parsed.data.inviteeEmails ?? schedule.inviteeEmails;

    if (effectiveEnd <= effectiveStart) {
      return NextResponse.json(
        {
          error: "Invalid request body",
          details: {
            formErrors: [],
            fieldErrors: {
              endAt: ["endAt must be after startAt"],
            },
          },
        },
        { status: 400 },
      );
    }

    const updated = await db.$transaction(async (tx) => {
      const updatedSchedule = await tx.schedule.update({
        where: { id },
        data: {
          title: effectiveTitle,
          startAt: effectiveStart,
          endAt: effectiveEnd,
          inviteeEmails: effectiveEmails,
        },
      });

      if (schedule.roomId) {
        await tx.room.update({
          where: { id: schedule.roomId },
          data: {
            name: effectiveTitle,
            scheduledAt: effectiveStart,
          },
        });
      }

      return updatedSchedule;
    });

    let inviteDelivery: InviteDeliveryResult = {
      status: "skipped",
      sentCount: 0,
      failedEmails: [],
    };

    if (
      parsed.data.notifyInvitees &&
      effectiveEmails.length > 0 &&
      updated.roomId
    ) {
      try {
        const joinUrl = `${resolveOrigin(request)}/room/${updated.roomId}`;
        const icsContent = generateIcs({
          uid: updated.id,
          title: effectiveTitle,
          startAt: effectiveStart,
          endAt: effectiveEnd,
          joinUrl,
          organizerName: user.name,
          organizerEmail: user.email,
          inviteeEmails: effectiveEmails,
          method: "REQUEST",
          status: "CONFIRMED",
          sequence: 1,
        });
        inviteDelivery = await sendMeetingInvites({
          title: effectiveTitle,
          startAt: effectiveStart,
          endAt: effectiveEnd,
          joinUrl,
          organizerName: user.name,
          inviteeEmails: effectiveEmails,
          icsContent,
          kind: "update",
        });
      } catch (inviteError) {
        console.error("Error dispatching updated meeting invites:", inviteError);
        inviteDelivery = {
          status: "failed",
          sentCount: 0,
          failedEmails: effectiveEmails,
        };
      }
    }

    return NextResponse.json({ ...updated, inviteDelivery }, { status: 200 });
  } catch (error) {
    console.error("Error updating schedule:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const auth = await authorizeScheduleHost(id);
    if (!auth.ok) {
      return auth.error;
    }
    const { user, schedule } = auth;

    await db.$transaction(async (tx) => {
      if (schedule.roomId) {
        await tx.room.update({
          where: { id: schedule.roomId },
          data: { status: "ended" },
        });
      }
      await tx.schedule.delete({ where: { id } });
    });

    let inviteDelivery: InviteDeliveryResult = {
      status: "skipped",
      sentCount: 0,
      failedEmails: [],
    };

    if (schedule.inviteeEmails.length > 0) {
      try {
        const origin = resolveOrigin(request);
        const joinUrl = schedule.roomId
          ? `${origin}/room/${schedule.roomId}`
          : origin;
        const icsContent = generateIcs({
          uid: schedule.id,
          title: schedule.title,
          startAt: schedule.startAt,
          endAt: schedule.endAt,
          joinUrl,
          organizerName: user.name,
          organizerEmail: user.email,
          inviteeEmails: schedule.inviteeEmails,
          method: "CANCEL",
          status: "CANCELLED",
          sequence: 2,
        });
        inviteDelivery = await sendMeetingInvites({
          title: schedule.title,
          startAt: schedule.startAt,
          endAt: schedule.endAt,
          joinUrl,
          organizerName: user.name,
          inviteeEmails: schedule.inviteeEmails,
          icsContent,
          kind: "cancel",
        });
      } catch (inviteError) {
        console.error(
          "Error dispatching meeting cancellation emails:",
          inviteError,
        );
        inviteDelivery = {
          status: "failed",
          sentCount: 0,
          failedEmails: schedule.inviteeEmails,
        };
      }
    }

    return NextResponse.json(
      { deleted: true, id, inviteDelivery },
      { status: 200 },
    );
  } catch (error) {
    console.error("Error deleting schedule:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
