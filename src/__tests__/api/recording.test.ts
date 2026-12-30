import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockSyncUser,
  mockDb,
  startRoomCompositeEgressSpy,
  stopEgressSpy,
  egressClientConstructorSpy,
  encodedFileOutputSpy,
  s3UploadSpy,
  s3ClientConstructorSpy,
  s3SendSpy,
  getObjectCommandSpy,
  deleteObjectCommandSpy,
  mockGetSignedUrl,
} = vi.hoisted(() => ({
  mockSyncUser: vi.fn(),
  mockDb: {
    room: {
      findUnique: vi.fn(),
    },
    recording: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
  startRoomCompositeEgressSpy: vi.fn(),
  stopEgressSpy: vi.fn(),
  egressClientConstructorSpy: vi.fn(),
  encodedFileOutputSpy: vi.fn(),
  s3UploadSpy: vi.fn(),
  s3ClientConstructorSpy: vi.fn(),
  s3SendSpy: vi.fn(),
  getObjectCommandSpy: vi.fn(),
  deleteObjectCommandSpy: vi.fn(),
  mockGetSignedUrl: vi.fn(),
}));

vi.mock("@/lib/user", () => ({
  syncUser: mockSyncUser,
}));

vi.mock("@/lib/db", () => ({
  db: mockDb,
}));

vi.mock("livekit-server-sdk", () => {
  class MockEgressClient {
    constructor(url: string, apiKey?: string, apiSecret?: string) {
      egressClientConstructorSpy(url, apiKey, apiSecret);
    }
    startRoomCompositeEgress = startRoomCompositeEgressSpy;
    stopEgress = stopEgressSpy;
  }

  class MockEncodedFileOutput {
    config: Record<string, unknown>;
    constructor(config: Record<string, unknown>) {
      this.config = config;
      encodedFileOutputSpy(config);
    }
  }

  class MockS3Upload {
    config: Record<string, unknown>;
    constructor(config: Record<string, unknown>) {
      this.config = config;
      s3UploadSpy(config);
    }
  }

  return {
    EgressClient: MockEgressClient,
    EncodedFileOutput: MockEncodedFileOutput,
    EncodedFileType: {
      MP4: 1,
    },
    S3Upload: MockS3Upload,
  };
});

vi.mock("@aws-sdk/client-s3", () => {
  class MockS3Client {
    config: Record<string, unknown>;
    constructor(config: Record<string, unknown>) {
      this.config = config;
      s3ClientConstructorSpy(config);
    }
    send = s3SendSpy;
  }

  class MockGetObjectCommand {
    input: { Bucket: string; Key: string };
    constructor(input: { Bucket: string; Key: string }) {
      this.input = input;
      getObjectCommandSpy(input);
    }
  }

  class MockDeleteObjectCommand {
    input: { Bucket: string; Key: string };
    constructor(input: { Bucket: string; Key: string }) {
      this.input = input;
      deleteObjectCommandSpy(input);
    }
  }

  return {
    S3Client: MockS3Client,
    GetObjectCommand: MockGetObjectCommand,
    DeleteObjectCommand: MockDeleteObjectCommand,
  };
});

vi.mock("@aws-sdk/s3-request-presigner", () => ({
  getSignedUrl: mockGetSignedUrl,
}));

import { POST as startRecording } from "@/app/api/rooms/[id]/recording/start/route";
import { POST as stopRecording } from "@/app/api/rooms/[id]/recording/stop/route";
import { GET as getRecordingUrl } from "@/app/api/recordings/[recordingId]/url/route";
import { DELETE as deleteRecording } from "@/app/api/recordings/[recordingId]/route";

describe("Recording API routes", () => {
  beforeEach(() => {
    process.env.LIVEKIT_API_KEY = "lk-test-key";
    process.env.LIVEKIT_API_SECRET = "lk-test-secret";
    process.env.NEXT_PUBLIC_LIVEKIT_URL = "wss://livekit.example.com";
    process.env.CLOUDFLARE_R2_ACCOUNT_ID = "r2-account";
    process.env.CLOUDFLARE_R2_ACCESS_KEY = "r2-access";
    process.env.CLOUDFLARE_R2_SECRET_KEY = "r2-secret";
    process.env.CLOUDFLARE_R2_BUCKET_NAME = "wemeet-recordings";

    startRoomCompositeEgressSpy.mockResolvedValue({ egressId: "egress-123" });
    stopEgressSpy.mockResolvedValue({});
    s3SendSpy.mockResolvedValue({});
    mockGetSignedUrl.mockResolvedValue("https://signed.r2.example.com/file.mp4");
  });

  describe("POST /api/rooms/[id]/recording/start", () => {
    it("returns 401 when unauthenticated", async () => {
      mockSyncUser.mockResolvedValueOnce(null);

      const req = new Request("http://localhost/api/rooms/room-1/recording/start", {
        method: "POST",
      });
      const res = await startRecording(req, { params: Promise.resolve({ id: "room-1" }) });
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Unauthorized" });
    });

    it("returns 404 when room does not exist", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });
      mockDb.room.findUnique.mockResolvedValueOnce(null);

      const req = new Request("http://localhost/api/rooms/room-1/recording/start", {
        method: "POST",
      });
      const res = await startRecording(req, { params: Promise.resolve({ id: "room-1" }) });
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: "Room not found" });
    });

    it("returns 403 when caller is not the host", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "guest-1" });
      mockDb.room.findUnique.mockResolvedValueOnce({
        id: "room-1",
        hostId: "host-1",
      });

      const req = new Request("http://localhost/api/rooms/room-1/recording/start", {
        method: "POST",
      });
      const res = await startRecording(req, { params: Promise.resolve({ id: "room-1" }) });
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({
        error: "Forbidden: Only the host can record",
      });
    });

    it("returns 400 when an active recording already exists", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });
      mockDb.room.findUnique.mockResolvedValueOnce({
        id: "room-1",
        hostId: "host-1",
      });
      mockDb.recording.findFirst.mockResolvedValueOnce({
        id: "egress-existing",
        roomId: "room-1",
        endedAt: null,
      });

      const req = new Request("http://localhost/api/rooms/room-1/recording/start", {
        method: "POST",
      });
      const res = await startRecording(req, { params: Promise.resolve({ id: "room-1" }) });
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({
        error: "Recording is already active",
      });
    });

    it("returns 500 when R2 env vars are missing", async () => {
      delete process.env.CLOUDFLARE_R2_BUCKET_NAME;
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });
      mockDb.room.findUnique.mockResolvedValueOnce({
        id: "room-1",
        hostId: "host-1",
      });
      mockDb.recording.findFirst.mockResolvedValueOnce(null);

      const req = new Request("http://localhost/api/rooms/room-1/recording/start", {
        method: "POST",
      });
      const res = await startRecording(req, { params: Promise.resolve({ id: "room-1" }) });
      expect(res.status).toBe(500);
      expect(await res.json()).toEqual({
        error: "Cloudflare R2 is not fully configured",
      });
    });

    it("starts egress and stores objectKey on valid host request", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });
      mockDb.room.findUnique.mockResolvedValueOnce({
        id: "room-1",
        hostId: "host-1",
      });
      mockDb.recording.findFirst.mockResolvedValueOnce(null);
      mockDb.recording.create.mockImplementationOnce(
        async ({ data }: { data: { id: string; r2Url: string } }) => ({
          id: data.id,
          r2Url: data.r2Url,
        })
      );

      const req = new Request("http://localhost/api/rooms/room-1/recording/start", {
        method: "POST",
      });
      const res = await startRecording(req, { params: Promise.resolve({ id: "room-1" }) });
      expect(res.status).toBe(200);

      const body = (await res.json()) as {
        recordingId: string;
        objectKey: string;
      };
      expect(body.recordingId).toBe("egress-123");
      expect(body.objectKey).toMatch(/^recordings\/room-1-\d+\.mp4$/);

      expect(egressClientConstructorSpy).toHaveBeenCalledWith(
        "wss://livekit.example.com",
        "lk-test-key",
        "lk-test-secret"
      );
      expect(startRoomCompositeEgressSpy).toHaveBeenCalledWith(
        "room-1",
        expect.objectContaining({
          file: expect.anything(),
        })
      );
      expect(mockDb.recording.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          id: "egress-123",
          roomId: "room-1",
          r2Url: body.objectKey,
          startedAt: expect.any(Date),
        }),
      });
    });
  });

  describe("POST /api/rooms/[id]/recording/stop", () => {
    it("returns 401 when unauthenticated", async () => {
      mockSyncUser.mockResolvedValueOnce(null);

      const req = new Request("http://localhost/api/rooms/room-1/recording/stop", {
        method: "POST",
        body: JSON.stringify({ recordingId: "egress-123" }),
      });
      const res = await stopRecording(req, { params: Promise.resolve({ id: "room-1" }) });
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Unauthorized" });
    });

    it("returns 400 on invalid JSON", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });

      const req = new Request("http://localhost/api/rooms/room-1/recording/stop", {
        method: "POST",
        body: "{bad-json",
      });
      const res = await stopRecording(req, { params: Promise.resolve({ id: "room-1" }) });
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "Invalid JSON body" });
    });

    it("returns 400 when recordingId is missing", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });

      const req = new Request("http://localhost/api/rooms/room-1/recording/stop", {
        method: "POST",
        body: JSON.stringify({ recordingId: "   " }),
      });
      const res = await stopRecording(req, { params: Promise.resolve({ id: "room-1" }) });
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error).toBe("Invalid request body");
    });

    it("returns 403 when caller is not the host", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "guest-1" });
      mockDb.room.findUnique.mockResolvedValueOnce({
        id: "room-1",
        hostId: "host-1",
      });

      const req = new Request("http://localhost/api/rooms/room-1/recording/stop", {
        method: "POST",
        body: JSON.stringify({ recordingId: "egress-123" }),
      });
      const res = await stopRecording(req, { params: Promise.resolve({ id: "room-1" }) });
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({
        error: "Forbidden: Only the host can stop recordings",
      });
    });

    it("enforces roomId scoping and returns 404 when recording is not in this room", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });
      mockDb.room.findUnique.mockResolvedValueOnce({
        id: "room-1",
        hostId: "host-1",
      });
      mockDb.recording.findFirst.mockResolvedValueOnce(null);

      const req = new Request("http://localhost/api/rooms/room-1/recording/stop", {
        method: "POST",
        body: JSON.stringify({ recordingId: "egress-other-room" }),
      });
      const res = await stopRecording(req, { params: Promise.resolve({ id: "room-1" }) });
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({
        error: "Recording not found in this room",
      });
      expect(mockDb.recording.findFirst).toHaveBeenCalledWith({
        where: { id: "egress-other-room", roomId: "room-1" },
      });
      expect(stopEgressSpy).not.toHaveBeenCalled();
    });

    it("stops egress and updates endedAt on valid match", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });
      mockDb.room.findUnique.mockResolvedValueOnce({
        id: "room-1",
        hostId: "host-1",
      });
      mockDb.recording.findFirst.mockResolvedValueOnce({
        id: "egress-123",
        roomId: "room-1",
      });
      const updatedRecord = {
        id: "egress-123",
        roomId: "room-1",
        endedAt: new Date("2026-01-01T00:10:00Z").toISOString(),
      };
      mockDb.recording.update.mockResolvedValueOnce(updatedRecord);

      const req = new Request("http://localhost/api/rooms/room-1/recording/stop", {
        method: "POST",
        body: JSON.stringify({ recordingId: "egress-123" }),
      });
      const res = await stopRecording(req, { params: Promise.resolve({ id: "room-1" }) });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual(updatedRecord);

      expect(stopEgressSpy).toHaveBeenCalledWith("egress-123");
      expect(mockDb.recording.update).toHaveBeenCalledWith({
        where: { id: "egress-123" },
        data: { endedAt: expect.any(Date) },
      });
    });
  });

  describe("GET /api/recordings/[recordingId]/url", () => {
    it("returns 401 when unauthenticated", async () => {
      mockSyncUser.mockResolvedValueOnce(null);

      const req = new Request("http://localhost/api/recordings/rec-1/url");
      const res = await getRecordingUrl(req, { params: Promise.resolve({ recordingId: "rec-1" }) });
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Unauthorized" });
    });

    it("returns 404 when recording is not found", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });
      mockDb.recording.findUnique.mockResolvedValueOnce(null);

      const req = new Request("http://localhost/api/recordings/rec-1/url");
      const res = await getRecordingUrl(req, { params: Promise.resolve({ recordingId: "rec-1" }) });
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: "Recording not found" });
    });

    it("returns 403 when caller is not the room host", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "guest-1" });
      mockDb.recording.findUnique.mockResolvedValueOnce({
        id: "rec-1",
        r2Url: "recordings/room-1-123.mp4",
        room: { hostId: "host-1" },
      });

      const req = new Request("http://localhost/api/recordings/rec-1/url");
      const res = await getRecordingUrl(req, { params: Promise.resolve({ recordingId: "rec-1" }) });
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({
        error: "Forbidden: Only the host can access recordings",
      });
    });

    it("generates presigned URL with stripped key and returns 307 redirect for host", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });
      mockDb.recording.findUnique.mockResolvedValueOnce({
        id: "rec-1",
        r2Url:
          "https://r2-account.r2.cloudflarestorage.com/wemeet-recordings/recordings/room-1-123.mp4",
        room: { hostId: "host-1" },
      });
      mockGetSignedUrl.mockResolvedValueOnce(
        "https://presigned.example.com/recordings/room-1-123.mp4?sig=abc"
      );

      const req = new Request("http://localhost/api/recordings/rec-1/url");
      const res = await getRecordingUrl(req, { params: Promise.resolve({ recordingId: "rec-1" }) });

      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe(
        "https://presigned.example.com/recordings/room-1-123.mp4?sig=abc"
      );

      expect(s3ClientConstructorSpy).toHaveBeenCalledWith({
        region: "auto",
        endpoint: "https://r2-account.r2.cloudflarestorage.com",
        credentials: {
          accessKeyId: "r2-access",
          secretAccessKey: "r2-secret",
        },
      });
      expect(getObjectCommandSpy).toHaveBeenCalledWith({
        Bucket: "wemeet-recordings",
        Key: "recordings/room-1-123.mp4",
      });
      expect(mockGetSignedUrl).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          input: {
            Bucket: "wemeet-recordings",
            Key: "recordings/room-1-123.mp4",
          },
        }),
        { expiresIn: 300 }
      );
    });

    it("returns 200 JSON { url } when ?mode=json is passed for host", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });
      mockDb.recording.findUnique.mockResolvedValueOnce({
        id: "rec-1",
        r2Url: "recordings/room-1-123.mp4",
        room: { hostId: "host-1" },
      });
      mockGetSignedUrl.mockResolvedValueOnce(
        "https://presigned.example.com/recordings/room-1-123.mp4?sig=json"
      );

      const req = new Request(
        "http://localhost/api/recordings/rec-1/url?mode=json"
      );
      const res = await getRecordingUrl(req, {
        params: Promise.resolve({ recordingId: "rec-1" }),
      });

      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({
        url: "https://presigned.example.com/recordings/room-1-123.mp4?sig=json",
      });
    });
  });

  describe("DELETE /api/recordings/[recordingId]", () => {
    it("returns 401 when unauthenticated", async () => {
      mockSyncUser.mockResolvedValueOnce(null);

      const req = new Request("http://localhost/api/recordings/rec-1", {
        method: "DELETE",
      });
      const res = await deleteRecording(req, {
        params: Promise.resolve({ recordingId: "rec-1" }),
      });

      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Unauthorized" });
    });

    it("returns 404 when recording does not exist", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });
      mockDb.recording.findUnique.mockResolvedValueOnce(null);

      const req = new Request("http://localhost/api/recordings/rec-1", {
        method: "DELETE",
      });
      const res = await deleteRecording(req, {
        params: Promise.resolve({ recordingId: "rec-1" }),
      });

      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: "Recording not found" });
    });

    it("returns 403 when caller is not the room host and does not delete R2 object or DB row", async () => {
      s3SendSpy.mockClear();
      mockDb.recording.delete.mockClear();
      mockSyncUser.mockResolvedValueOnce({ clerkId: "guest-1" });
      mockDb.recording.findUnique.mockResolvedValueOnce({
        id: "rec-1",
        r2Url: "recordings/room-1-123.mp4",
        room: { hostId: "host-1" },
      });

      const req = new Request("http://localhost/api/recordings/rec-1", {
        method: "DELETE",
      });
      const res = await deleteRecording(req, {
        params: Promise.resolve({ recordingId: "rec-1" }),
      });

      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({
        error: "Forbidden: Only the host can delete recordings",
      });
      expect(s3SendSpy).not.toHaveBeenCalled();
      expect(mockDb.recording.delete).not.toHaveBeenCalled();
    });

    it("deletes R2 object and Prisma Recording row and returns 200 for host", async () => {
      s3SendSpy.mockClear();
      deleteObjectCommandSpy.mockClear();
      mockDb.recording.delete.mockClear();
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });
      mockDb.recording.findUnique.mockResolvedValueOnce({
        id: "rec-1",
        r2Url:
          "https://r2-account.r2.cloudflarestorage.com/wemeet-recordings/recordings/room-1-123.mp4",
        room: { hostId: "host-1" },
      });
      mockDb.recording.delete.mockResolvedValueOnce({ id: "rec-1" });

      const req = new Request("http://localhost/api/recordings/rec-1", {
        method: "DELETE",
      });
      const res = await deleteRecording(req, {
        params: Promise.resolve({ recordingId: "rec-1" }),
      });

      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ deleted: true, id: "rec-1" });

      expect(deleteObjectCommandSpy).toHaveBeenCalledWith({
        Bucket: "wemeet-recordings",
        Key: "recordings/room-1-123.mp4",
      });
      expect(s3SendSpy).toHaveBeenCalledTimes(1);
      expect(mockDb.recording.delete).toHaveBeenCalledWith({
        where: { id: "rec-1" },
      });
    });
  });
});
