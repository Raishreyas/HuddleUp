import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockSyncUser,
  mockDb,
  addGrantSpy,
  toJwtSpy,
  accessTokenConstructorSpy,
  sendDataSpy,
  roomServiceConstructorSpy,
} = vi.hoisted(() => ({
  mockSyncUser: vi.fn(),
  mockDb: {
    room: {
      findUnique: vi.fn(),
    },
    breakoutSession: {
      create: vi.fn(),
      update: vi.fn(),
    },
    breakoutRoom: {
      create: vi.fn(),
    },
    participant: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
    breakoutAssignment: {
      create: vi.fn(),
    },
  },
  addGrantSpy: vi.fn(),
  toJwtSpy: vi.fn(),
  accessTokenConstructorSpy: vi.fn(),
  sendDataSpy: vi.fn(),
  roomServiceConstructorSpy: vi.fn(),
}));

vi.mock("@/lib/user", () => ({
  syncUser: mockSyncUser,
}));

vi.mock("@/lib/db", () => ({
  db: mockDb,
}));

vi.mock("livekit-server-sdk", () => {
  class MockAccessToken {
    constructor(
      apiKey?: string,
      apiSecret?: string,
      options?: { identity?: string; name?: string }
    ) {
      accessTokenConstructorSpy(apiKey, apiSecret, options);
    }
    addGrant = addGrantSpy;
    toJwt = toJwtSpy;
  }

  class MockRoomServiceClient {
    constructor(host: string, apiKey?: string, apiSecret?: string) {
      roomServiceConstructorSpy(host, apiKey, apiSecret);
    }
    sendData = sendDataSpy;
  }

  return {
    AccessToken: MockAccessToken,
    RoomServiceClient: MockRoomServiceClient,
    DataPacket_Kind: {
      RELIABLE: 0,
      LOSSY: 1,
    },
  };
});

import { POST as createBreakout } from "@/app/api/breakout/create/route";
import { POST as endBreakout } from "@/app/api/breakout/end/route";

describe("Breakout API routes", () => {
  beforeEach(() => {
    process.env.LIVEKIT_API_KEY = "lk-test-key";
    process.env.LIVEKIT_API_SECRET = "lk-test-secret";
    process.env.NEXT_PUBLIC_LIVEKIT_URL = "wss://livekit.example.com";

    toJwtSpy.mockResolvedValue("mock-jwt-token");
    sendDataSpy.mockResolvedValue(undefined);
  });

  describe("POST /api/breakout/create", () => {
    it("returns 401 when unauthenticated", async () => {
      mockSyncUser.mockResolvedValueOnce(null);

      const req = new Request("http://localhost/api/breakout/create", {
        method: "POST",
        body: JSON.stringify({ roomId: "room-1", rooms: [] }),
      });

      const res = await createBreakout(req);
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Unauthorized" });
    });

    it("returns 400 when roomId or rooms are missing", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1", name: "Host" });

      const req = new Request("http://localhost/api/breakout/create", {
        method: "POST",
        body: JSON.stringify({ roomId: "room-1" }),
      });

      const res = await createBreakout(req);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "Missing required fields" });
    });

    it("returns 403 when caller is not room host", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "user-2", name: "Guest" });
      mockDb.room.findUnique.mockResolvedValueOnce({
        id: "room-1",
        hostId: "host-1",
      });

      const req = new Request("http://localhost/api/breakout/create", {
        method: "POST",
        body: JSON.stringify({
          roomId: "room-1",
          rooms: [{ name: "Group A", participants: ["user-2"] }],
        }),
      });

      const res = await createBreakout(req);
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ error: "Forbidden" });
    });

    it("creates breakout session, rooms, assignments, and returns tokenMap with livekitRoomName", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1", name: "Host" });
      mockDb.room.findUnique.mockResolvedValueOnce({
        id: "room-1",
        hostId: "host-1",
      });
      mockDb.breakoutSession.create.mockResolvedValueOnce({
        id: "session-1",
        roomId: "room-1",
        status: "active",
      });
      mockDb.breakoutRoom.create.mockResolvedValueOnce({
        id: "br-1",
        sessionId: "session-1",
        name: "Alpha",
        livekitRoomName: "room-1-breakout-1",
      });
      mockDb.participant.findFirst.mockResolvedValueOnce({
        id: "part-1",
        roomId: "room-1",
        userId: "user-2",
        user: {
          clerkId: "user-2",
          name: "Alice",
        },
      });
      mockDb.breakoutAssignment.create.mockResolvedValueOnce({
        id: "assign-1",
        breakoutRoomId: "br-1",
        participantId: "part-1",
      });
      toJwtSpy.mockResolvedValueOnce("subroom-jwt-1");

      const req = new Request("http://localhost/api/breakout/create", {
        method: "POST",
        body: JSON.stringify({
          roomId: "room-1",
          rooms: [{ name: "Alpha", participants: ["user-2"] }],
        }),
      });

      const res = await createBreakout(req);
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data).toEqual({
        sessionId: "session-1",
        tokenMap: {
          "user-2": {
            token: "subroom-jwt-1",
            roomName: "Alpha",
            livekitRoomName: "room-1-breakout-1",
            userName: "Alice",
          },
        },
      });

      expect(mockDb.breakoutSession.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          roomId: "room-1",
          status: "active",
        }),
      });
      expect(mockDb.breakoutRoom.create).toHaveBeenCalledWith({
        data: {
          sessionId: "session-1",
          name: "Alpha",
          livekitRoomName: "room-1-breakout-1",
        },
      });
      expect(mockDb.breakoutAssignment.create).toHaveBeenCalledWith({
        data: {
          breakoutRoomId: "br-1",
          participantId: "part-1",
        },
      });
      expect(accessTokenConstructorSpy).toHaveBeenCalledWith(
        "lk-test-key",
        "lk-test-secret",
        { identity: "user-2", name: "Alice" }
      );
      expect(addGrantSpy).toHaveBeenCalledWith({
        roomJoin: true,
        room: "room-1-breakout-1",
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
      });
    });
  });

  describe("POST /api/breakout/end", () => {
    it("returns 401 when unauthenticated", async () => {
      mockSyncUser.mockResolvedValueOnce(null);

      const req = new Request("http://localhost/api/breakout/end", {
        method: "POST",
        body: JSON.stringify({ roomId: "room-1", sessionId: "session-1" }),
      });

      const res = await endBreakout(req);
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Unauthorized" });
    });

    it("returns 400 when roomId or sessionId is missing", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1", name: "Host" });

      const req = new Request("http://localhost/api/breakout/end", {
        method: "POST",
        body: JSON.stringify({ roomId: "room-1" }),
      });

      const res = await endBreakout(req);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "Missing required fields" });
    });

    it("returns 403 when caller is not room host", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "user-2", name: "Guest" });
      mockDb.room.findUnique.mockResolvedValueOnce({
        id: "room-1",
        hostId: "host-1",
      });

      const req = new Request("http://localhost/api/breakout/end", {
        method: "POST",
        body: JSON.stringify({ roomId: "room-1", sessionId: "session-1" }),
      });

      const res = await endBreakout(req);
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ error: "Forbidden" });
    });

    it("ends session, notifies sub-rooms via RoomServiceClient.sendData, and returns main-room tokens", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1", name: "Host" });
      mockDb.room.findUnique.mockResolvedValueOnce({
        id: "room-1",
        hostId: "host-1",
      });
      mockDb.breakoutSession.update.mockResolvedValueOnce({
        id: "session-1",
        roomId: "room-1",
        status: "ended",
        rooms: [
          { id: "br-1", livekitRoomName: "room-1-breakout-1" },
          { id: "br-2", livekitRoomName: "room-1-breakout-2" },
        ],
      });
      mockDb.participant.findMany.mockResolvedValueOnce([
        {
          id: "part-1",
          userId: "user-2",
          user: { clerkId: "user-2", name: "Alice" },
        },
        {
          id: "part-2",
          userId: "host-1",
          user: { clerkId: "host-1", name: "Host" },
        },
      ]);
      toJwtSpy
        .mockResolvedValueOnce("main-token-alice")
        .mockResolvedValueOnce("main-token-host");

      const req = new Request("http://localhost/api/breakout/end", {
        method: "POST",
        body: JSON.stringify({ roomId: "room-1", sessionId: "session-1" }),
      });

      const res = await endBreakout(req);
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data).toEqual({
        tokenMap: {
          "user-2": "main-token-alice",
          "host-1": "main-token-host",
        },
      });

      expect(mockDb.breakoutSession.update).toHaveBeenCalledWith({
        where: { id: "session-1" },
        data: { status: "ended" },
        include: { rooms: true },
      });

      expect(roomServiceConstructorSpy).toHaveBeenCalledWith(
        "https://livekit.example.com",
        "lk-test-key",
        "lk-test-secret"
      );

      expect(sendDataSpy).toHaveBeenCalledTimes(2);
      const expectedPayload = new TextEncoder().encode(
        JSON.stringify({ type: "breakout_ended", roomId: "room-1" })
      );
      expect(sendDataSpy).toHaveBeenNthCalledWith(
        1,
        "room-1-breakout-1",
        expectedPayload,
        0,
        {}
      );
      expect(sendDataSpy).toHaveBeenNthCalledWith(
        2,
        "room-1-breakout-2",
        expectedPayload,
        0,
        {}
      );

      expect(addGrantSpy).toHaveBeenCalledTimes(2);
      expect(addGrantSpy).toHaveBeenCalledWith({
        roomJoin: true,
        room: "room-1",
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
      });
    });
  });
});
