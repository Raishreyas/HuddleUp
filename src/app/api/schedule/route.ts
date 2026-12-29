export const dynamic = "force-dynamic";





import { NextResponse } from "next/server";
import { z } from "zod";
import { syncUser } from "@/lib/user";
import { db } from "@/lib/db";
import { generateIcs } from "@/lib/ics";
import { sendMeetingInvites, type InviteDeliveryResult } from "@/lib/email";

function resolveOrigin(request: Request): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  if (appUrl) {
    return appUrl;
  }

  const rawHost =
    request.headers.get("x-forwarded-host") || request.headers.get("host");
  const host = rawHost?.split(",")[0]?.trim();
  if (host) {
    const rawProto = request.headers.get("x-forwarded-proto");
    const proto =
      rawProto?.split(",")[0]?.trim() ||
      (host.startsWith("localhost") || host.startsWith("127.0.0.1")
        ? "http"
        : "https");
    return `${proto}://${host}`;
  }

  return new URL(request.url).origin;
}

const createScheduleSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(150),
    startAt: z.coerce.date(),
    endAt: z.coerce.date(),
    inviteeEmails: z
      .union([z.array(z.string()), z.string()])
      .optional()
      .transform((val) => {
        if (!val) return [];
        const items = Array.isArray(val) ? val : val.split(",");
        return items.map((e) => e.trim()).filter(Boolean);
      })
      .pipe(z.array(z.string().email("Invalid invitee email address"))),
  })
  .refine((data) => data.endAt > data.startAt, {
    message: "endAt must be after startAt",
    path: ["endAt"],
  });

// GET: list upcoming schedules for host
export async function GET() {
  try {
    const user = await syncUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const schedules = await db.schedule.findMany({
      where: {
        hostId: user.clerkId,
        startAt: {
          gte: new Date(), // Only show upcoming or current
        },
      },
      include: {
        room: true,
      },
      orderBy: {
        startAt: "asc",
      },
    });

    return NextResponse.json(schedules);
  } catch (error) {
    console.error("Error fetching schedules:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

// POST: create a scheduled meeting
export async function POST(request: Request) {
  try {
    const user = await syncUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = createScheduleSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request body", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { title, startAt: start, endAt: end, inviteeEmails: emails } =
      parsed.data;

    // Create a Room for this schedule
    const room = await db.room.create({
      data: {
        name: title,
        hostId: user.clerkId,
        scheduledAt: start,
        status: "waiting",
      },
    });

    // Host is automatically a participant
    await db.participant.create({
      data: {
        roomId: room.id,
        userId: user.clerkId,
        role: "host",
        status: "admitted",
      },
    });

    // Create Schedule record
    const schedule = await db.schedule.create({
      data: {
        roomId: room.id,
        hostId: user.clerkId,
        title,
        startAt: start,
        endAt: end,
        inviteeEmails: emails,
      },
    });

    let inviteDelivery: InviteDeliveryResult;
    try {
      const joinUrl = `${resolveOrigin(request)}/room/${room.id}`;
      const icsContent = generateIcs({
        uid: schedule.id,
        title,
        startAt: start,
        endAt: end,
        joinUrl,
        organizerName: user.name,
        organizerEmail: user.email,
        inviteeEmails: emails,
      });
      inviteDelivery = await sendMeetingInvites({
        title,
        startAt: start,
        endAt: end,
        joinUrl,
        organizerName: user.name,
        inviteeEmails: emails,
        icsContent,
      });
    } catch (inviteError) {
      console.error("Error dispatching meeting invites:", inviteError);
      inviteDelivery = {
        status: "failed",
        sentCount: 0,
        failedEmails: emails,
      };
    }

    return NextResponse.json({ ...schedule, inviteDelivery }, { status: 201 });
  } catch (error) {
    console.error("Error creating schedule:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}



