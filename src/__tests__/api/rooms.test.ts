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
}

interface MockRoomDetails extends MockRoom {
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
    },
    participant: {
      create: mocks.participantCreate,
      findMany: mocks.participantFindMany,
      findUnique: mocks.participantFindUnique,
    },
  },
}));

import { POST as createRoom } from "@/app/api/rooms/route";
import { GET as getRoom } from "@/app/api/rooms/[id]/route";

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
