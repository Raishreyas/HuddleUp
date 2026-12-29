export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { syncUser } from "@/lib/user";
import { db } from "@/lib/db";

export async function GET(
  _request: Request,
  { params }: { params: { recordingId: string } }
) {
  try {
    const user = await syncUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const recording = await db.recording.findUnique({
      where: { id: params.recordingId },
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

    const r2AccountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID;
    const r2AccessKey = process.env.CLOUDFLARE_R2_ACCESS_KEY;
    const r2SecretKey = process.env.CLOUDFLARE_R2_SECRET_KEY;
    const r2Bucket = process.env.CLOUDFLARE_R2_BUCKET_NAME;

    if (!r2AccountId || !r2AccessKey || !r2SecretKey || !r2Bucket) {
      return NextResponse.json(
        { error: "Cloudflare R2 is not fully configured" },
        { status: 500 }
      );
    }

    let objectKey = recording.r2Url;
    if (objectKey.startsWith("https://")) {
      const parsedUrl = new URL(objectKey);
      objectKey = parsedUrl.pathname.replace(/^\/+/, "");
      const bucketPrefix = `${r2Bucket}/`;
      if (objectKey.startsWith(bucketPrefix)) {
        objectKey = objectKey.slice(bucketPrefix.length);
      }
    }

    const s3 = new S3Client({
      region: "auto",
      endpoint: `https://${r2AccountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: r2AccessKey,
        secretAccessKey: r2SecretKey,
      },
    });

    const presignedUrl = await getSignedUrl(
      s3,
      new GetObjectCommand({
        Bucket: r2Bucket,
        Key: objectKey,
      }),
      { expiresIn: 300 }
    );

    return NextResponse.redirect(presignedUrl);
  } catch (error: unknown) {
    console.error("Error generating presigned recording URL:", error);
    const message =
      error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
