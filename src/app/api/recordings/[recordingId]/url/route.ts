export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { syncUser } from "@/lib/user";
import { db } from "@/lib/db";
import { getPresignedRecordingUrl } from "@/lib/r2";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ recordingId: string }> }
) {
  try {
    const user = await syncUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { recordingId } = await params;

    const recording = await db.recording.findUnique({
      where: { id: recordingId },
      include: {
        room: {
          select: { hostId: true },
        },
      },
    });

    if (!recording) {
      return NextResponse.json(
        { error: "Recording not found" },
        { status: 404 }
      );
    }

    if (recording.room.hostId !== user.clerkId) {
      return NextResponse.json(
        { error: "Forbidden: Only the host can access recordings" },
        { status: 403 }
      );
    }

    const presignedUrl = await getPresignedRecordingUrl(recording.r2Url);

    const { searchParams } = new URL(request.url);
    if (searchParams.get("mode") === "json") {
      return NextResponse.json({ url: presignedUrl });
    }

    return NextResponse.redirect(presignedUrl);
  } catch (error: unknown) {
    console.error("Error generating presigned recording URL:", error);
    const message =
      error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
