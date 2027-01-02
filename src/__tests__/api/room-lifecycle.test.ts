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
  lobbyEnabled?: boolean;
  isLocked?: boolean;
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
  participantFindUnique: vi.fn<
    (args: unknown) => Promise<{ status: string } | null>
  >(),
  participantUpsert: vi.fn<(args: unknown) => Promise<MockParticipant>>(),
  participantUpdateMany: vi.fn<(args: unknown) => Promise<{ count: number }>>(),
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
      findUnique: mocks.participantFindUnique,
      upsert: mocks.participantUpsert,
      updateMany: mocks.participantUpdateMany,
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
import { POST as admitAll } from "@/app/api/rooms/[id]/admit-all/route";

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
      lobbyEnabled: true,
      isLocked: false,
    });
    mocks.participantFindUnique.mockResolvedValue(null);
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
      lobbyEnabled: true,
      isLocked: false,
    });
    mocks.participantFindUnique.mockResolvedValue(null);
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
      lobbyEnabled: true,
      isLocked: false,
    });
    mocks.participantFindUnique.mockResolvedValue({ status: "denied" });

    const req = new Request("http://localhost/api/rooms/room_1/join", {
      method: "POST",
    });
    const res = await joinRoom(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      error: "Access denied by host",
      status: "denied",
    });
    expect(mocks.participantUpsert).not.toHaveBeenCalled();
  });

  it("returns 423 when room is locked for a non-admitted non-host", async () => {
    mocks.syncUser.mockResolvedValue(guestUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      name: "Locked Room",
      hostId: hostUser.clerkId,
      status: "active",
      lobbyEnabled: true,
      isLocked: true,
    });
    mocks.participantFindUnique.mockResolvedValue(null);

    const req = new Request("http://localhost/api/rooms/room_1/join", {
      method: "POST",
    });
    const res = await joinRoom(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(423);
    expect(await res.json()).toEqual({
      error: "Room is locked by the host",
      status: "locked",
    });
    expect(mocks.participantUpsert).not.toHaveBeenCalled();
  });

  it("allows an already-admitted non-host when room is locked", async () => {
    mocks.syncUser.mockResolvedValue(guestUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      name: "Locked Room",
      hostId: hostUser.clerkId,
      status: "active",
      lobbyEnabled: true,
      isLocked: true,
    });
    mocks.participantFindUnique.mockResolvedValue({ status: "admitted" });
    const admittedParticipant: MockParticipant = {
      id: "p_guest",
      roomId: "room_1",
      userId: guestUser.clerkId,
      role: "participant",
      status: "admitted",
    };
    mocks.participantUpsert.mockResolvedValue(admittedParticipant);

    const req = new Request("http://localhost/api/rooms/room_1/join", {
      method: "POST",
    });
    const res = await joinRoom(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(admittedParticipant);
  });

  it("allows the host when room is locked", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      name: "Locked Room",
      hostId: hostUser.clerkId,
      status: "active",
      lobbyEnabled: true,
      isLocked: true,
    });
    mocks.participantFindUnique.mockResolvedValue(null);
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
  });

  it("auto-admits non-host and activates waiting room when lobbyEnabled is false", async () => {
    mocks.syncUser.mockResolvedValue(guestUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      name: "Open Room",
      hostId: hostUser.clerkId,
      status: "waiting",
      lobbyEnabled: false,
      isLocked: false,
    });
    mocks.participantFindUnique.mockResolvedValue({ status: "waiting" });
    const admittedParticipant: MockParticipant = {
      id: "p_guest",
      roomId: "room_1",
      userId: guestUser.clerkId,
      role: "participant",
      status: "admitted",
    };
    mocks.participantUpsert.mockResolvedValue(admittedParticipant);
    mocks.roomUpdate.mockResolvedValue({
      id: "room_1",
      name: "Open Room",
      hostId: hostUser.clerkId,
      status: "active",
      lobbyEnabled: false,
      isLocked: false,
    });

    const req = new Request("http://localhost/api/rooms/room_1/join", {
      method: "POST",
    });
    const res = await joinRoom(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(admittedParticipant);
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
        status: "admitted",
      },
      update: { status: "admitted" },
    });
    expect(mocks.roomUpdate).toHaveBeenCalledWith({
      where: { id: "room_1" },
      data: { status: "active" },
    });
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

describe("POST /api/rooms/[id]/admit-all", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mocks.syncUser.mockResolvedValue(null);

    const req = new Request("http://localhost/api/rooms/room_1/admit-all", {
      method: "POST",
    });
    const res = await admitAll(req, {
      params: Promise.resolve({ id: "room_1" }),
    });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized" });
  });

  it("returns 404 when room is not found", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue(null);

    const req = new Request("http://localhost/api/rooms/missing/admit-all", {
      method: "POST",
    });
    const res = await admitAll(req, {
      params: Promise.resolve({ id: "missing" }),
    });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Room not found" });
  });

  it("returns 403 when called by a non-host", async () => {
    mocks.syncUser.mockResolvedValue(guestUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      name: "Active Room",
      hostId: hostUser.clerkId,
      status: "waiting",
    });

    const req = new Request("http://localhost/api/rooms/room_1/admit-all", {
      method: "POST",
    });
    const res = await admitAll(req, {
      params: Promise.resolve({ id: "room_1" }),
    });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      error: "Forbidden: Only the host can manage the lobby",
    });
    expect(mocks.participantUpdateMany).not.toHaveBeenCalled();
  });

  it("admits all waiting participants and activates waiting room for host", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      name: "Waiting Room",
      hostId: hostUser.clerkId,
      status: "waiting",
    });
    mocks.participantUpdateMany.mockResolvedValue({ count: 3 });
    mocks.roomUpdate.mockResolvedValue({
      id: "room_1",
      name: "Waiting Room",
      hostId: hostUser.clerkId,
      status: "active",
    });

    const req = new Request("http://localhost/api/rooms/room_1/admit-all", {
      method: "POST",
    });
    const res = await admitAll(req, {
      params: Promise.resolve({ id: "room_1" }),
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ admittedCount: 3 });
    expect(mocks.participantUpdateMany).toHaveBeenCalledWith({
      where: { roomId: "room_1", status: "waiting" },
      data: { status: "admitted" },
    });
    expect(mocks.roomUpdate).toHaveBeenCalledWith({
      where: { id: "room_1" },
      data: { status: "active" },
    });
  });

  it("returns admittedCount 0 without updating room status when no one is waiting", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      name: "Waiting Room",
      hostId: hostUser.clerkId,
      status: "waiting",
    });
    mocks.participantUpdateMany.mockResolvedValue({ count: 0 });

    const req = new Request("http://localhost/api/rooms/room_1/admit-all", {
      method: "POST",
    });
    const res = await admitAll(req, {
      params: Promise.resolve({ id: "room_1" }),
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ admittedCount: 0 });
    expect(mocks.roomUpdate).not.toHaveBeenCalled();
  });
});
