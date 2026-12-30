import {
  DeleteObjectCommand,
  GetObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
}

export function getR2Config(): R2Config {
  const accountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID;
  const accessKeyId = process.env.CLOUDFLARE_R2_ACCESS_KEY;
  const secretAccessKey = process.env.CLOUDFLARE_R2_SECRET_KEY;
  const bucketName = process.env.CLOUDFLARE_R2_BUCKET_NAME;

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
    throw new Error("Cloudflare R2 is not fully configured");
  }

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
  };
}

export function createR2Client(config: R2Config): S3Client {
  return new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
}

export function normalizeR2ObjectKey(
  r2Url: string,
  bucketName: string
): string {
  let objectKey = r2Url;
  if (objectKey.startsWith("https://")) {
    const parsedUrl = new URL(objectKey);
    objectKey = parsedUrl.pathname.replace(/^\/+/, "");
    const bucketPrefix = `${bucketName}/`;
    if (objectKey.startsWith(bucketPrefix)) {
      objectKey = objectKey.slice(bucketPrefix.length);
    }
  }
  return objectKey;
}

export async function getPresignedRecordingUrl(
  r2Url: string,
  expiresIn = 300
): Promise<string> {
  const config = getR2Config();
  const s3 = createR2Client(config);
  const objectKey = normalizeR2ObjectKey(r2Url, config.bucketName);

  return getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: config.bucketName,
      Key: objectKey,
    }),
    { expiresIn }
  );
}

export async function deleteR2Object(r2Url: string): Promise<void> {
  const config = getR2Config();
  const s3 = createR2Client(config);
  const objectKey = normalizeR2ObjectKey(r2Url, config.bucketName);

  if (!objectKey) {
    return;
  }

  await s3.send(
    new DeleteObjectCommand({
      Bucket: config.bucketName,
      Key: objectKey,
    })
  );
}
