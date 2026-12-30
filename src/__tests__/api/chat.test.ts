import { beforeEach, describe, expect, it, vi } from "vitest";

interface MockUser {
  id: string;
  clerkId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
}

interface MockRoomRef {
  id: string;
  hostId: string;
}

interface MockMessage {
  id: string;
  roomId: string;
  senderId: string;
  content: string;
  sentAt: string;
  sender: {
    name: string;
  };
}

const mocks = vi.hoisted(() => ({
  syncUser: vi.fn<() => Promise<MockUser | null>>(),
  roomFindUnique: vi.fn<(args: unknown) => Promise<MockRoomRef | null>>(),
  participantFindUnique: vi.fn<
    (args: unknown) => Promise<{ status: string } | null>
  >(),
  messageFindMany: vi.fn<(args: unknown) => Promise<MockMessage[]>>(),
  messageCreate: vi.fn<(args: unknown) => Promise<MockMessage>>(),
}));

vi.mock("@/lib/user", () => ({
  syncUser: mocks.syncUser,
}));

vi.mock("@/lib/db", () => ({
  db: {
    room: {
      findUnique: mocks.roomFindUnique,
    },
    participant: {
      findUnique: mocks.participantFindUnique,
    },
    message: {
      findMany: mocks.messageFindMany,
      create: mocks.messageCreate,
    },
  },
}));

import { GET as getMessages, POST as postMessage } from "@/app/api/rooms/[id]/chat/route";

const hostUser: MockUser = {
  id: "u_host",
  clerkId: "clerk_host",
  name: "Alice Host",
  email: "alice@example.com",
  avatarUrl: null,
};

const guestUser: MockUser = {
  id: "u_guest",
  clerkId: "clerk_guest",
  name: "Bob Guest",
  email: "bob@example.com",
  avatarUrl: null,
};

describe("GET /api/rooms/[id]/chat", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mocks.syncUser.mockResolvedValue(null);

    const req = new Request("http://localhost/api/rooms/room_1/chat");
    const res = await getMessages(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized" });
  });

  it("returns 404 when room does not exist", async () => {
    mocks.syncUser.mockResolvedValue(guestUser);
    mocks.roomFindUnique.mockResolvedValue(null);

    const req = new Request("http://localhost/api/rooms/missing/chat");
    const res = await getMessages(req, { params: Promise.resolve({ id: "missing" }) });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Room not found" });
  });

  it.each([
    { label: "missing participant", participant: null },
    { label: "waiting participant", participant: { status: "waiting" } },
    { label: "denied participant", participant: { status: "denied" } },
  ])("returns 403 for $label", async ({ participant }) => {
    mocks.syncUser.mockResolvedValue(guestUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      hostId: hostUser.clerkId,
    });
    mocks.participantFindUnique.mockResolvedValue(participant);

    const req = new Request("http://localhost/api/rooms/room_1/chat");
    const res = await getMessages(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "Forbidden" });
    expect(mocks.messageFindMany).not.toHaveBeenCalled();
  });

  it("returns 200 with ordered messages for the host", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      hostId: hostUser.clerkId,
    });
    const messages: MockMessage[] = [
      {
        id: "m_1",
        roomId: "room_1",
        senderId: hostUser.clerkId,
        content: "Welcome!",
        sentAt: "2026-01-01T00:00:00.000Z",
        sender: { name: "Alice Host" },
      },
    ];
    mocks.messageFindMany.mockResolvedValue(messages);

    const req = new Request("http://localhost/api/rooms/room_1/chat");
    const res = await getMessages(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(messages);
    expect(mocks.messageFindMany).toHaveBeenCalledWith({
      where: { roomId: "room_1" },
      orderBy: { sentAt: "asc" },
      include: {
        sender: {
          select: { name: true },
        },
      },
    });
  });

  it("returns 200 with ordered messages for an admitted participant", async () => {
    mocks.syncUser.mockResolvedValue(guestUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      hostId: hostUser.clerkId,
    });
    mocks.participantFindUnique.mockResolvedValue({ status: "admitted" });
    const messages: MockMessage[] = [
      {
        id: "m_2",
        roomId: "room_1",
        senderId: guestUser.clerkId,
        content: "Hello everyone",
        sentAt: "2026-01-01T00:01:00.000Z",
        sender: { name: "Bob Guest" },
      },
    ];
    mocks.messageFindMany.mockResolvedValue(messages);

    const req = new Request("http://localhost/api/rooms/room_1/chat");
    const res = await getMessages(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(messages);
  });
});

describe("POST /api/rooms/[id]/chat", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 403 for a non-admitted non-host participant", async () => {
    mocks.syncUser.mockResolvedValue(guestUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      hostId: hostUser.clerkId,
    });
    mocks.participantFindUnique.mockResolvedValue({ status: "waiting" });

    const req = new Request("http://localhost/api/rooms/room_1/chat", {
      method: "POST",
      body: JSON.stringify({ content: "Can I speak?" }),
    });
    const res = await postMessage(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "Forbidden" });
    expect(mocks.messageCreate).not.toHaveBeenCalled();
  });

  it("returns 400 on invalid JSON body", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      hostId: hostUser.clerkId,
    });

    const req = new Request("http://localhost/api/rooms/room_1/chat", {
      method: "POST",
      body: "{not-json",
    });
    const res = await postMessage(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Invalid JSON body" });
    expect(mocks.messageCreate).not.toHaveBeenCalled();
  });

  it("returns 400 on empty or whitespace-only content", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      hostId: hostUser.clerkId,
    });

    const req = new Request("http://localhost/api/rooms/room_1/chat", {
      method: "POST",
      body: JSON.stringify({ content: "   " }),
    });
    const res = await postMessage(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Message cannot be empty" });
    expect(mocks.messageCreate).not.toHaveBeenCalled();
  });

  it("returns 400 when content exceeds 2000 characters", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      hostId: hostUser.clerkId,
    });

    const req = new Request("http://localhost/api/rooms/room_1/chat", {
      method: "POST",
      body: JSON.stringify({ content: "x".repeat(2001) }),
    });
    const res = await postMessage(req, { params: Promise.resolve({ id: "room_1" }) });
    const body = (await res.json()) as { error: string };

    expect(res.status).toBe(400);
    expect(body.error).toBeTruthy();
    expect(mocks.messageCreate).not.toHaveBeenCalled();
  });

  it("returns 201 with created message when admitted participant sends valid content", async () => {
    mocks.syncUser.mockResolvedValue(guestUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      hostId: hostUser.clerkId,
    });
    mocks.participantFindUnique.mockResolvedValue({ status: "admitted" });

    const created: MockMessage = {
      id: "m_10",
      roomId: "room_1",
      senderId: guestUser.clerkId,
      content: "Hello team",
      sentAt: "2026-01-01T00:02:00.000Z",
      sender: { name: "Bob Guest" },
    };
    mocks.messageCreate.mockResolvedValue(created);

    const req = new Request("http://localhost/api/rooms/room_1/chat", {
      method: "POST",
      body: JSON.stringify({ content: "  Hello team  " }),
    });
    const res = await postMessage(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual(created);
    expect(mocks.messageCreate).toHaveBeenCalledWith({
      data: {
        roomId: "room_1",
        senderId: guestUser.clerkId,
        content: "Hello team",
      },
      include: {
        sender: {
          select: { name: true },
        },
      },
    });
  });

  it("returns 201 with created message when host sends valid content", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue({
      id: "room_1",
      hostId: hostUser.clerkId,
    });

    const created: MockMessage = {
      id: "m_11",
      roomId: "room_1",
      senderId: hostUser.clerkId,
      content: "Starting now",
      sentAt: "2026-01-01T00:03:00.000Z",
      sender: { name: "Alice Host" },
    };
    mocks.messageCreate.mockResolvedValue(created);

    const req = new Request("http://localhost/api/rooms/room_1/chat", {
      method: "POST",
      body: JSON.stringify({ content: "Starting now" }),
    });
    const res = await postMessage(req, { params: Promise.resolve({ id: "room_1" }) });

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual(created);
  });
});
