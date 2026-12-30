export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { syncUser } from "@/lib/user";
import { db } from "@/lib/db";
import { deleteR2Object } from "@/lib/r2";

export async function DELETE(
  _request: Request,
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
        { error: "Forbidden: Only the host can delete recordings" },
        { status: 403 }
      );
    }

    if (recording.r2Url) {
      await deleteR2Object(recording.r2Url);
    }

    await db.recording.delete({
      where: { id: recordingId },
    });

    return NextResponse.json({ deleted: true, id: recordingId });
  } catch (error: unknown) {
    console.error("Error deleting recording:", error);
    const message =
      error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
