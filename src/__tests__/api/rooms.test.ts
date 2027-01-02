import { beforeEach, describe, expect, it, vi } from "vitest";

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

interface MockRoomDetails extends MockRoom {
  lobbyEnabled: boolean;
  isLocked: boolean;
  recordings: Array<{ id: string }>;
  breakouts: Array<{ id: string }>;
}

interface MockParticipant {
  id: string;
  roomId: string;
  userId: string;
  role: string;
  status: string;
  joinedAt?: Date;
  user?: {
    name: string;
    avatarUrl: string | null;
  };
}

const mocks = vi.hoisted(() => ({
  syncUser: vi.fn<() => Promise<MockUser | null>>(),
  roomCreate: vi.fn<(args: unknown) => Promise<MockRoom>>(),
  roomFindUnique: vi.fn<(args: unknown) => Promise<MockRoomDetails | null>>(),
  roomUpdate: vi.fn<
    (args: unknown) => Promise<{
      id: string;
      lobbyEnabled: boolean;
      isLocked: boolean;
    }>
  >(),
  participantCreate: vi.fn<(args: unknown) => Promise<MockParticipant>>(),
  participantFindMany: vi.fn<(args: unknown) => Promise<MockParticipant[]>>(),
  participantFindUnique: vi.fn<
    (args: unknown) => Promise<{ status: string } | null>
  >(),
}));

vi.mock("@/lib/user", () => ({
  syncUser: mocks.syncUser,
}));

vi.mock("@/lib/db", () => ({
  db: {
    room: {
      create: mocks.roomCreate,
      findUnique: mocks.roomFindUnique,
      update: mocks.roomUpdate,
    },
    participant: {
      create: mocks.participantCreate,
      findMany: mocks.participantFindMany,
      findUnique: mocks.participantFindUnique,
    },
  },
}));

import { POST as createRoom } from "@/app/api/rooms/route";
import { GET as getRoom, PATCH as patchRoom } from "@/app/api/rooms/[id]/route";

const hostUser: MockUser = {
  id: "user_db_1",
  clerkId: "clerk_host_1",
  name: "Alice Host",
  email: "alice@example.com",
  avatarUrl: null,
};

const guestUser: MockUser = {
  id: "user_db_2",
  clerkId: "clerk_guest_2",
  name: "Bob Guest",
  email: "bob@example.com",
  avatarUrl: null,
};

describe("POST /api/rooms", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mocks.syncUser.mockResolvedValue(null);

    const req = new Request("http://localhost/api/rooms", {
      method: "POST",
      body: JSON.stringify({ name: "Standup" }),
    });
    const res = await createRoom(req);

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized" });
    expect(mocks.roomCreate).not.toHaveBeenCalled();
  });

  it("returns 400 on invalid JSON body", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);

    const req = new Request("http://localhost/api/rooms", {
      method: "POST",
      body: "{bad-json",
    });
    const res = await createRoom(req);

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Invalid JSON body" });
    expect(mocks.roomCreate).not.toHaveBeenCalled();
  });

  it("returns 400 when name is an empty string", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);

    const req = new Request("http://localhost/api/rooms", {
      method: "POST",
      body: JSON.stringify({ name: "" }),
    });
    const res = await createRoom(req);
    const json = (await res.json()) as { error: string };

    expect(res.status).toBe(400);
    expect(json.error).toBe("Invalid request body");
    expect(mocks.roomCreate).not.toHaveBeenCalled();
  });

  it("returns 400 when name exceeds 100 characters", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);

    const req = new Request("http://localhost/api/rooms", {
      method: "POST",
      body: JSON.stringify({ name: "a".repeat(101) }),
    });
    const res = await createRoom(req);
    const json = (await res.json()) as { error: string };

    expect(res.status).toBe(400);
    expect(json.error).toBe("Invalid request body");
    expect(mocks.roomCreate).not.toHaveBeenCalled();
  });

  it("returns 201 with roomId and generates a default name on empty body", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomCreate.mockResolvedValue({
      id: "room_123",
      name: "Meeting-abcde",
      hostId: hostUser.clerkId,
      status: "waiting",
    });
    mocks.participantCreate.mockResolvedValue({
      id: "part_1",
      roomId: "room_123",
      userId: hostUser.clerkId,
      role: "host",
      status: "admitted",
    });

    const req = new Request("http://localhost/api/rooms", {
      method: "POST",
      body: "",
    });
    const res = await createRoom(req);

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ roomId: "room_123" });
    expect(mocks.roomCreate).toHaveBeenCalledWith({
      data: {
        name: expect.stringMatching(/^Meeting-[a-z0-9]+$/i),
        hostId: hostUser.clerkId,
        status: "waiting",
      },
    });
    expect(mocks.participantCreate).toHaveBeenCalledWith({
      data: {
        roomId: "room_123",
        userId: hostUser.clerkId,
        role: "host",
        status: "admitted",
      },
    });
  });

  it("returns 201 with roomId and uses provided valid name", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomCreate.mockResolvedValue({
      id: "room_456",
      name: "Weekly Sync",
      hostId: hostUser.clerkId,
      status: "waiting",
    });
    mocks.participantCreate.mockResolvedValue({
      id: "part_2",
      roomId: "room_456",
      userId: hostUser.clerkId,
      role: "host",
      status: "admitted",
    });

    const req = new Request("http://localhost/api/rooms", {
      method: "POST",
      body: JSON.stringify({ name: "  Weekly Sync  " }),
    });
    const res = await createRoom(req);

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ roomId: "room_456" });
    expect(mocks.roomCreate).toHaveBeenCalledWith({
      data: {
        name: "Weekly Sync",
        hostId: hostUser.clerkId,
        status: "waiting",
      },
    });
    expect(mocks.participantCreate).toHaveBeenCalledWith({
      data: {
        roomId: "room_456",
        userId: hostUser.clerkId,
        role: "host",
        status: "admitted",
      },
    });
  });
});

describe("GET /api/rooms/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mocks.syncUser.mockResolvedValue(null);

    const req = new Request("http://localhost/api/rooms/room_1");
    const res = await getRoom(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized" });
  });

  it("returns 404 when room does not exist", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue(null);

    const req = new Request("http://localhost/api/rooms/missing");
    const res = await getRoom(req, { params: Promise.resolve({ id: "missing" }) });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Room not found" });
  });

  it("returns host details including admitted, waiting, and hostId for the host", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      name: "Design Review",
      hostId: hostUser.clerkId,
      status: "active",
      lobbyEnabled: true,
      isLocked: false,
      recordings: [{ id: "rec_1" }],
      breakouts: [{ id: "brk_1" }],
    });

    const hostParticipant: MockParticipant = {
      id: "p_host",
      roomId: "room_1",
      userId: hostUser.clerkId,
      role: "host",
      status: "admitted",
      user: { name: "Alice Host", avatarUrl: null },
    };
    const waitingParticipant: MockParticipant = {
      id: "p_wait",
      roomId: "room_1",
      userId: guestUser.clerkId,
      role: "participant",
      status: "waiting",
      user: { name: "Bob Guest", avatarUrl: null },
    };
    mocks.participantFindMany.mockResolvedValue([
      hostParticipant,
      waitingParticipant,
    ]);

    const req = new Request("http://localhost/api/rooms/room_1");
    const res = await getRoom(req, { params: Promise.resolve({ id: "room_1" }) });
    const body = (await res.json()) as Record<string, unknown>;

    expect(res.status).toBe(200);
    expect(body).toEqual({
      id: "room_1",
      name: "Design Review",
      hostId: hostUser.clerkId,
      status: "active",
      lobbyEnabled: true,
      isLocked: false,
      isHost: true,
      currentUserStatus: "admitted",
      admitted: [hostParticipant],
      waiting: [waitingParticipant],
      activeRecordingId: "rec_1",
      activeBreakoutSessionId: "brk_1",
    });
    expect(mocks.participantFindUnique).not.toHaveBeenCalled();
  });

  it("omits admitted, waiting, and hostId for non-host participants", async () => {
    mocks.syncUser.mockResolvedValue(guestUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      name: "Design Review",
      hostId: hostUser.clerkId,
      status: "active",
      lobbyEnabled: true,
      isLocked: false,
      recordings: [],
      breakouts: [],
    });
    mocks.participantFindUnique.mockResolvedValue({ status: "admitted" });

    const req = new Request("http://localhost/api/rooms/room_1");
    const res = await getRoom(req, { params: Promise.resolve({ id: "room_1" }) });
    const body = (await res.json()) as Record<string, unknown>;

    expect(res.status).toBe(200);
    expect(body).toEqual({
      id: "room_1",
      name: "Design Review",
      status: "active",
      lobbyEnabled: true,
      isLocked: false,
      isHost: false,
      currentUserStatus: "admitted",
      activeRecordingId: null,
      activeBreakoutSessionId: null,
    });
    expect("admitted" in body).toBe(false);
    expect("waiting" in body).toBe(false);
    expect("hostId" in body).toBe(false);
    expect(mocks.participantFindUnique).toHaveBeenCalledWith({
      where: {
        roomId_userId: {
          roomId: "room_1",
          userId: guestUser.clerkId,
        },
      },
      select: { status: true },
    });
    expect(mocks.participantFindMany).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/rooms/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mocks.syncUser.mockResolvedValue(null);

    const req = new Request("http://localhost/api/rooms/room_1", {
      method: "PATCH",
      body: JSON.stringify({ isLocked: true }),
    });
    const res = await patchRoom(req, {
      params: Promise.resolve({ id: "room_1" }),
    });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized" });
  });

  it("returns 400 on invalid JSON body", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);

    const req = new Request("http://localhost/api/rooms/room_1", {
      method: "PATCH",
      body: "{bad-json",
    });
    const res = await patchRoom(req, {
      params: Promise.resolve({ id: "room_1" }),
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Invalid JSON body" });
    expect(mocks.roomUpdate).not.toHaveBeenCalled();
  });

  it("returns 400 when payload has invalid field types", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);

    const req = new Request("http://localhost/api/rooms/room_1", {
      method: "PATCH",
      body: JSON.stringify({ isLocked: "yes" }),
    });
    const res = await patchRoom(req, {
      params: Promise.resolve({ id: "room_1" }),
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Invalid request body" });
    expect(mocks.roomUpdate).not.toHaveBeenCalled();
  });

  it("returns 400 when payload is an empty object", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);

    const req = new Request("http://localhost/api/rooms/room_1", {
      method: "PATCH",
      body: JSON.stringify({}),
    });
    const res = await patchRoom(req, {
      params: Promise.resolve({ id: "room_1" }),
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Invalid request body" });
    expect(mocks.roomUpdate).not.toHaveBeenCalled();
  });

  it("returns 404 when room does not exist", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue(null);

    const req = new Request("http://localhost/api/rooms/missing", {
      method: "PATCH",
      body: JSON.stringify({ isLocked: true }),
    });
    const res = await patchRoom(req, {
      params: Promise.resolve({ id: "missing" }),
    });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Room not found" });
  });

  it("returns 403 when called by a non-host", async () => {
    mocks.syncUser.mockResolvedValue(guestUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      name: "Design Review",
      hostId: hostUser.clerkId,
      status: "active",
      lobbyEnabled: true,
      isLocked: false,
      recordings: [],
      breakouts: [],
    });

    const req = new Request("http://localhost/api/rooms/room_1", {
      method: "PATCH",
      body: JSON.stringify({ isLocked: true }),
    });
    const res = await patchRoom(req, {
      params: Promise.resolve({ id: "room_1" }),
    });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "Forbidden" });
    expect(mocks.roomUpdate).not.toHaveBeenCalled();
  });

  it("updates lobbyEnabled and isLocked when called by the host", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      name: "Design Review",
      hostId: hostUser.clerkId,
      status: "active",
      lobbyEnabled: true,
      isLocked: false,
      recordings: [],
      breakouts: [],
    });
    mocks.roomUpdate.mockResolvedValue({
      id: "room_1",
      lobbyEnabled: false,
      isLocked: true,
    });

    const req = new Request("http://localhost/api/rooms/room_1", {
      method: "PATCH",
      body: JSON.stringify({ lobbyEnabled: false, isLocked: true }),
    });
    const res = await patchRoom(req, {
      params: Promise.resolve({ id: "room_1" }),
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      id: "room_1",
      lobbyEnabled: false,
      isLocked: true,
    });
    expect(mocks.roomUpdate).toHaveBeenCalledWith({
      where: { id: "room_1" },
      data: { lobbyEnabled: false, isLocked: true },
      select: { id: true, lobbyEnabled: true, isLocked: true },
    });
  });
});
