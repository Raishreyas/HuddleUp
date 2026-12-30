import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

interface MockUser {
  id: string;
  clerkId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
}

interface MockRoom {
  id: string;
  name: string;
  hostId: string;
  status: string;
}

interface MockParticipant {
  id: string;
  roomId: string;
  userId: string;
  role: string;
  status: string;
}

const mocks = vi.hoisted(() => ({
  syncUser: vi.fn<() => Promise<MockUser | null>>(),
  roomFindUnique: vi.fn<(args: unknown) => Promise<MockRoom | null>>(),
  roomUpdate: vi.fn<(args: unknown) => Promise<MockRoom>>(),
  participantUpsert: vi.fn<(args: unknown) => Promise<MockParticipant>>(),
  breakoutUpdateMany: vi.fn<(args: unknown) => Promise<{ count: number }>>(),
  roomServiceConstructor: vi.fn<
    (host: string, apiKey: string, apiSecret: string) => void
  >(),
  sendData: vi.fn<
    (
      room: string,
      data: Uint8Array,
      kind: number,
      options?: Record<string, unknown>
    ) => Promise<void>
  >(),
}));

vi.mock("@/lib/user", () => ({
  syncUser: mocks.syncUser,
}));

vi.mock("@/lib/db", () => ({
  db: {
    room: {
      findUnique: mocks.roomFindUnique,
      update: mocks.roomUpdate,
    },
    participant: {
      upsert: mocks.participantUpsert,
    },
    breakoutSession: {
      updateMany: mocks.breakoutUpdateMany,
    },
  },
}));

vi.mock("livekit-server-sdk", () => {
  class MockRoomServiceClient {
    constructor(host: string, apiKey: string, apiSecret: string) {
      mocks.roomServiceConstructor(host, apiKey, apiSecret);
    }

    sendData(
      room: string,
      data: Uint8Array,
      kind: number,
      options?: Record<string, unknown>
    ) {
      return mocks.sendData(room, data, kind, options);
    }
  }

  return {
    DataPacket_Kind: {
      RELIABLE: 0,
      LOSSY: 1,
    },
    RoomServiceClient: MockRoomServiceClient,
  };
});

import { POST as joinRoom } from "@/app/api/rooms/[id]/join/route";
import { POST as endRoom } from "@/app/api/rooms/[id]/end/route";

const hostUser: MockUser = {
  id: "u_host",
  clerkId: "clerk_host",
  name: "Host User",
  email: "host@example.com",
  avatarUrl: null,
};

const guestUser: MockUser = {
  id: "u_guest",
  clerkId: "clerk_guest",
  name: "Guest User",
  email: "guest@example.com",
  avatarUrl: null,
};

describe("POST /api/rooms/[id]/join", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mocks.syncUser.mockResolvedValue(null);

    const req = new Request("http://localhost/api/rooms/room_1/join", {
      method: "POST",
    });
    const res = await joinRoom(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized" });
  });

  it("returns 404 when room is not found", async () => {
    mocks.syncUser.mockResolvedValue(guestUser);
    mocks.roomFindUnique.mockResolvedValue(null);

    const req = new Request("http://localhost/api/rooms/missing/join", {
      method: "POST",
    });
    const res = await joinRoom(req, { params: Promise.resolve({ id: "missing" }) });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Room not found" });
  });

  it("returns 410 when room has ended", async () => {
    mocks.syncUser.mockResolvedValue(guestUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      name: "Ended Room",
      hostId: hostUser.clerkId,
      status: "ended",
    });

    const req = new Request("http://localhost/api/rooms/room_1/join", {
      method: "POST",
    });
    const res = await joinRoom(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(410);
    expect(await res.json()).toEqual({ error: "This meeting has ended" });
    expect(mocks.participantUpsert).not.toHaveBeenCalled();
  });

  it("upserts a new non-host participant with empty update and waiting status", async () => {
    mocks.syncUser.mockResolvedValue(guestUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      name: "Active Room",
      hostId: hostUser.clerkId,
      status: "active",
    });
    const waitingParticipant: MockParticipant = {
      id: "p_guest",
      roomId: "room_1",
      userId: guestUser.clerkId,
      role: "participant",
      status: "waiting",
    };
    mocks.participantUpsert.mockResolvedValue(waitingParticipant);

    const req = new Request("http://localhost/api/rooms/room_1/join", {
      method: "POST",
    });
    const res = await joinRoom(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(waitingParticipant);
    expect(mocks.participantUpsert).toHaveBeenCalledWith({
      where: {
        roomId_userId: {
          roomId: "room_1",
          userId: guestUser.clerkId,
        },
      },
      create: {
        roomId: "room_1",
        userId: guestUser.clerkId,
        role: "participant",
        status: "waiting",
      },
      update: {},
    });
  });

  it("upserts the host with admitted status", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      name: "Active Room",
      hostId: hostUser.clerkId,
      status: "waiting",
    });
    const hostParticipant: MockParticipant = {
      id: "p_host",
      roomId: "room_1",
      userId: hostUser.clerkId,
      role: "host",
      status: "admitted",
    };
    mocks.participantUpsert.mockResolvedValue(hostParticipant);

    const req = new Request("http://localhost/api/rooms/room_1/join", {
      method: "POST",
    });
    const res = await joinRoom(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(hostParticipant);
    expect(mocks.participantUpsert).toHaveBeenCalledWith({
      where: {
        roomId_userId: {
          roomId: "room_1",
          userId: hostUser.clerkId,
        },
      },
      create: {
        roomId: "room_1",
        userId: hostUser.clerkId,
        role: "host",
        status: "admitted",
      },
      update: {
        role: "host",
        status: "admitted",
      },
    });
  });

  it("returns 403 without resetting status when non-host participant is denied", async () => {
    mocks.syncUser.mockResolvedValue(guestUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      name: "Active Room",
      hostId: hostUser.clerkId,
      status: "active",
    });
    mocks.participantUpsert.mockResolvedValue({
      id: "p_guest",
      roomId: "room_1",
      userId: guestUser.clerkId,
      role: "participant",
      status: "denied",
    });

    const req = new Request("http://localhost/api/rooms/room_1/join", {
      method: "POST",
    });
    const res = await joinRoom(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      error: "Access denied by host",
      status: "denied",
    });
    expect(mocks.participantUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: {},
      })
    );
  });
});

describe("POST /api/rooms/[id]/end", () => {
  const originalEnv = {
    NEXT_PUBLIC_LIVEKIT_URL: process.env.NEXT_PUBLIC_LIVEKIT_URL,
    LIVEKIT_API_KEY: process.env.LIVEKIT_API_KEY,
    LIVEKIT_API_SECRET: process.env.LIVEKIT_API_SECRET,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_LIVEKIT_URL = originalEnv.NEXT_PUBLIC_LIVEKIT_URL;
    process.env.LIVEKIT_API_KEY = originalEnv.LIVEKIT_API_KEY;
    process.env.LIVEKIT_API_SECRET = originalEnv.LIVEKIT_API_SECRET;
  });

  it("returns 401 when unauthenticated", async () => {
    mocks.syncUser.mockResolvedValue(null);

    const req = new Request("http://localhost/api/rooms/room_1/end", {
      method: "POST",
    });
    const res = await endRoom(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized" });
  });

  it("returns 404 when room is not found", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue(null);

    const req = new Request("http://localhost/api/rooms/missing/end", {
      method: "POST",
    });
    const res = await endRoom(req, { params: Promise.resolve({ id: "missing" }) });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Room not found" });
  });

  it("returns 403 when called by a non-host", async () => {
    mocks.syncUser.mockResolvedValue(guestUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      name: "Active Room",
      hostId: hostUser.clerkId,
      status: "active",
    });

    const req = new Request("http://localhost/api/rooms/room_1/end", {
      method: "POST",
    });
    const res = await endRoom(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "Forbidden" });
    expect(mocks.roomUpdate).not.toHaveBeenCalled();
    expect(mocks.sendData).not.toHaveBeenCalled();
  });

  it("marks room and active breakouts ended and broadcasts room_ended via LiveKit", async () => {
    process.env.NEXT_PUBLIC_LIVEKIT_URL = "wss://livekit.example.com";
    process.env.LIVEKIT_API_KEY = "lk_key";
    process.env.LIVEKIT_API_SECRET = "lk_secret";

    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      name: "Active Room",
      hostId: hostUser.clerkId,
      status: "active",
    });
    mocks.roomUpdate.mockResolvedValue({
      id: "room_1",
      name: "Active Room",
      hostId: hostUser.clerkId,
      status: "ended",
    });
    mocks.breakoutUpdateMany.mockResolvedValue({ count: 2 });
    mocks.sendData.mockResolvedValue(undefined);

    const req = new Request("http://localhost/api/rooms/room_1/end", {
      method: "POST",
    });
    const res = await endRoom(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ended" });

    expect(mocks.roomUpdate).toHaveBeenCalledWith({
      where: { id: "room_1" },
      data: { status: "ended" },
    });
    expect(mocks.breakoutUpdateMany).toHaveBeenCalledWith({
      where: { roomId: "room_1", status: "active" },
      data: { status: "ended" },
    });
    expect(mocks.roomServiceConstructor).toHaveBeenCalledWith(
      "https://livekit.example.com",
      "lk_key",
      "lk_secret"
    );
    expect(mocks.sendData).toHaveBeenCalledTimes(1);
    const [roomArg, payloadArg, kindArg, optionsArg] =
      mocks.sendData.mock.calls[0];
    expect(roomArg).toBe("room_1");
    expect(JSON.parse(new TextDecoder().decode(payloadArg))).toEqual({
      type: "room_ended",
    });
    expect(kindArg).toBe(0);
    expect(optionsArg).toEqual({});
  });
});
