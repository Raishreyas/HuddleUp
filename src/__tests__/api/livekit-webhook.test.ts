import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  roomFindUnique: vi.fn<(args: unknown) => Promise<{ id: string; status: string } | null>>(),
  roomUpdateMany: vi.fn<(args: unknown) => Promise<{ count: number }>>(),
  breakoutSessionUpdateMany: vi.fn<(args: unknown) => Promise<{ count: number }>>(),
  participantUpdateMany: vi.fn<(args: unknown) => Promise<{ count: number }>>(),
  recordingUpdateMany: vi.fn<(args: unknown) => Promise<{ count: number }>>(),
  webhookReceiverConstructor: vi.fn<(apiKey: string, apiSecret: string) => void>(),
  webhookReceive: vi.fn<(body: string, authHeader: string) => Promise<Record<string, unknown>>>(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    room: {
      findUnique: mocks.roomFindUnique,
      updateMany: mocks.roomUpdateMany,
    },
    breakoutSession: {
      updateMany: mocks.breakoutSessionUpdateMany,
    },
    participant: {
      updateMany: mocks.participantUpdateMany,
    },
    recording: {
      updateMany: mocks.recordingUpdateMany,
    },
  },
}));

vi.mock("livekit-server-sdk", () => {
  class MockWebhookReceiver {
    constructor(apiKey: string, apiSecret: string) {
      mocks.webhookReceiverConstructor(apiKey, apiSecret);
    }

    receive(body: string, authHeader: string) {
      return mocks.webhookReceive(body, authHeader);
    }
  }

  return {
    WebhookReceiver: MockWebhookReceiver,
  };
});

import { POST } from "@/app/api/webhooks/livekit/route";

describe("POST /api/webhooks/livekit", () => {
  const originalApiKey = process.env.LIVEKIT_API_KEY;
  const originalApiSecret = process.env.LIVEKIT_API_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.LIVEKIT_API_KEY = "lk_test_key";
    process.env.LIVEKIT_API_SECRET = "lk_test_secret";
  });

  afterEach(() => {
    if (originalApiKey === undefined) {
      delete process.env.LIVEKIT_API_KEY;
    } else {
      process.env.LIVEKIT_API_KEY = originalApiKey;
    }

    if (originalApiSecret === undefined) {
      delete process.env.LIVEKIT_API_SECRET;
    } else {
      process.env.LIVEKIT_API_SECRET = originalApiSecret;
    }
  });

  it("returns 500 when LIVEKIT_API_KEY or LIVEKIT_API_SECRET is missing", async () => {
    delete process.env.LIVEKIT_API_KEY;

    const req = new Request("http://localhost/api/webhooks/livekit", {
      method: "POST",
      headers: { Authorization: "Bearer valid.jwt.token" },
      body: JSON.stringify({ event: "room_finished" }),
    });
    const res = await POST(req);

    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({
      error: "LiveKit webhook credentials are not configured",
    });
    expect(mocks.webhookReceive).not.toHaveBeenCalled();
  });

  it("returns 401 when Authorization header is missing", async () => {
    const req = new Request("http://localhost/api/webhooks/livekit", {
      method: "POST",
      body: JSON.stringify({ event: "room_finished" }),
    });
    const res = await POST(req);

    expect(res.status).toBe(401);
    await expect(res.json()).resolves.toEqual({
      error: "Missing Authorization header",
    });
    expect(mocks.webhookReceive).not.toHaveBeenCalled();
  });

  it("returns 401 when WebhookReceiver.receive rejects invalid signature", async () => {
    mocks.webhookReceive.mockRejectedValue(new Error("Invalid signature"));

    const rawBody = JSON.stringify({ event: "room_finished", room: { name: "room_1" } });
    const req = new Request("http://localhost/api/webhooks/livekit", {
      method: "POST",
      headers: { Authorization: "Bearer bad.jwt.token" },
      body: rawBody,
    });
    const res = await POST(req);

    expect(res.status).toBe(401);
    await expect(res.json()).resolves.toEqual({
      error: "Invalid webhook signature",
    });
    expect(mocks.webhookReceiverConstructor).toHaveBeenCalledWith(
      "lk_test_key",
      "lk_test_secret"
    );
    expect(mocks.webhookReceive).toHaveBeenCalledWith(rawBody, "Bearer bad.jwt.token");
  });

  it("reconciles room_finished for a main room by ending the room and active breakout sessions", async () => {
    const rawBody = JSON.stringify({
      event: "room_finished",
      room: { name: "room_1" },
    });
    mocks.webhookReceive.mockResolvedValue({
      event: "room_finished",
      room: { name: "room_1" },
    });
    mocks.roomFindUnique.mockResolvedValue({ id: "room_1", status: "active" });
    mocks.roomUpdateMany.mockResolvedValue({ count: 1 });
    mocks.breakoutSessionUpdateMany.mockResolvedValue({ count: 1 });

    const req = new Request("http://localhost/api/webhooks/livekit", {
      method: "POST",
      headers: { Authorization: "Bearer valid.jwt.token" },
      body: rawBody,
    });
    const res = await POST(req);

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ received: true });
    expect(mocks.webhookReceive).toHaveBeenCalledWith(rawBody, "Bearer valid.jwt.token");
    expect(mocks.roomFindUnique).toHaveBeenCalledWith({
      where: { id: "room_1" },
      select: { id: true, status: true },
    });
    expect(mocks.roomUpdateMany).toHaveBeenCalledWith({
      where: { id: "room_1", status: { not: "ended" } },
      data: { status: "ended" },
    });
    expect(mocks.breakoutSessionUpdateMany).toHaveBeenCalledWith({
      where: { roomId: "room_1", status: "active" },
      data: { status: "ended" },
    });
  });

  it("ignores room_finished for a breakout sub-room when no matching Room exists", async () => {
    const rawBody = JSON.stringify({
      event: "room_finished",
      room: { name: "room_1-breakout-1" },
    });
    mocks.webhookReceive.mockResolvedValue({
      event: "room_finished",
      room: { name: "room_1-breakout-1" },
    });
    mocks.roomFindUnique.mockResolvedValue(null);

    const req = new Request("http://localhost/api/webhooks/livekit", {
      method: "POST",
      headers: { Authorization: "Bearer valid.jwt.token" },
      body: rawBody,
    });
    const res = await POST(req);

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ received: true });
    expect(mocks.roomFindUnique).toHaveBeenCalledWith({
      where: { id: "room_1-breakout-1" },
      select: { id: true, status: true },
    });
    expect(mocks.roomUpdateMany).not.toHaveBeenCalled();
    expect(mocks.breakoutSessionUpdateMany).not.toHaveBeenCalled();
  });

  it("reconciles participant_left using updateMany scoped by roomId and userId", async () => {
    const rawBody = JSON.stringify({
      event: "participant_left",
      room: { name: "room_1" },
      participant: { identity: "clerk_user_1" },
    });
    mocks.webhookReceive.mockResolvedValue({
      event: "participant_left",
      room: { name: "room_1" },
      participant: { identity: "clerk_user_1" },
    });
    mocks.participantUpdateMany.mockResolvedValue({ count: 1 });

    const req = new Request("http://localhost/api/webhooks/livekit", {
      method: "POST",
      headers: { Authorization: "Bearer valid.jwt.token" },
      body: rawBody,
    });
    const res = await POST(req);

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ received: true });
    expect(mocks.participantUpdateMany).toHaveBeenCalledWith({
      where: { roomId: "room_1", userId: "clerk_user_1" },
      data: { leftAt: expect.any(Date) },
    });
  });

  it("reconciles egress_ended idempotently using updateMany with endedAt: null", async () => {
    const rawBody = JSON.stringify({
      event: "egress_ended",
      egressInfo: { egressId: "EG_123" },
    });
    mocks.webhookReceive.mockResolvedValue({
      event: "egress_ended",
      egressInfo: { egressId: "EG_123" },
    });
    mocks.recordingUpdateMany.mockResolvedValue({ count: 1 });

    const req = new Request("http://localhost/api/webhooks/livekit", {
      method: "POST",
      headers: { Authorization: "Bearer valid.jwt.token" },
      body: rawBody,
    });
    const res = await POST(req);

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ received: true });
    expect(mocks.recordingUpdateMany).toHaveBeenCalledWith({
      where: { id: "EG_123", endedAt: null },
      data: { endedAt: expect.any(Date) },
    });
  });

  it("returns 200 with no DB mutations for unknown or unhandled events", async () => {
    const rawBody = JSON.stringify({
      event: "participant_joined",
      room: { name: "room_1" },
      participant: { identity: "clerk_user_1" },
    });
    mocks.webhookReceive.mockResolvedValue({
      event: "participant_joined",
      room: { name: "room_1" },
      participant: { identity: "clerk_user_1" },
    });

    const req = new Request("http://localhost/api/webhooks/livekit", {
      method: "POST",
      headers: { Authorization: "Bearer valid.jwt.token" },
      body: rawBody,
    });
    const res = await POST(req);

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ received: true });
    expect(mocks.roomFindUnique).not.toHaveBeenCalled();
    expect(mocks.roomUpdateMany).not.toHaveBeenCalled();
    expect(mocks.breakoutSessionUpdateMany).not.toHaveBeenCalled();
    expect(mocks.participantUpdateMany).not.toHaveBeenCalled();
    expect(mocks.recordingUpdateMany).not.toHaveBeenCalled();
  });
});
