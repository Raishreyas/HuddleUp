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

interface MockTrack {
  sid: string;
  type: number;
  muted: boolean;
}

interface MockParticipantInfo {
  identity: string;
  tracks: MockTrack[];
}

const mocks = vi.hoisted(() => ({
  syncUser: vi.fn<() => Promise<MockUser | null>>(),
  roomFindUnique: vi.fn<(args: unknown) => Promise<MockRoom | null>>(),
  participantUpdateMany: vi.fn<(args: unknown) => Promise<{ count: number }>>(),
  roomServiceConstructor: vi.fn<
    (host: string, apiKey: string, apiSecret: string) => void
  >(),
  getParticipant: vi.fn<
    (room: string, identity: string) => Promise<MockParticipantInfo>
  >(),
  mutePublishedTrack: vi.fn<
    (
      room: string,
      identity: string,
      trackSid: string,
      muted: boolean
    ) => Promise<unknown>
  >(),
  removeParticipant: vi.fn<
    (room: string, identity: string) => Promise<void>
  >(),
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
      updateMany: mocks.participantUpdateMany,
    },
  },
}));

vi.mock("livekit-server-sdk", () => {
  class MockRoomServiceClient {
    constructor(host: string, apiKey: string, apiSecret: string) {
      mocks.roomServiceConstructor(host, apiKey, apiSecret);
    }

    getParticipant(room: string, identity: string) {
      return mocks.getParticipant(room, identity);
    }

    mutePublishedTrack(
      room: string,
      identity: string,
      trackSid: string,
      muted: boolean
    ) {
      return mocks.mutePublishedTrack(room, identity, trackSid, muted);
    }

    removeParticipant(room: string, identity: string) {
      return mocks.removeParticipant(room, identity);
    }
  }

  return {
    TrackType: {
      AUDIO: 0,
      VIDEO: 1,
      DATA: 2,
    },
    RoomServiceClient: MockRoomServiceClient,
  };
});

import { POST } from "@/app/api/rooms/[id]/participants/[identity]/route";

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

const activeRoom: MockRoom = {
  id: "room_1",
  name: "Active Room",
  hostId: hostUser.clerkId,
  status: "active",
};

describe("POST /api/rooms/[id]/participants/[identity]", () => {
  const originalEnv = {
    NEXT_PUBLIC_LIVEKIT_URL: process.env.NEXT_PUBLIC_LIVEKIT_URL,
    LIVEKIT_API_KEY: process.env.LIVEKIT_API_KEY,
    LIVEKIT_API_SECRET: process.env.LIVEKIT_API_SECRET,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_LIVEKIT_URL = "wss://livekit.example.com";
    process.env.LIVEKIT_API_KEY = "lk_key";
    process.env.LIVEKIT_API_SECRET = "lk_secret";
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_LIVEKIT_URL = originalEnv.NEXT_PUBLIC_LIVEKIT_URL;
    process.env.LIVEKIT_API_KEY = originalEnv.LIVEKIT_API_KEY;
    process.env.LIVEKIT_API_SECRET = originalEnv.LIVEKIT_API_SECRET;
  });

  it("returns 401 when unauthenticated", async () => {
    mocks.syncUser.mockResolvedValue(null);

    const req = new Request(
      "http://localhost/api/rooms/room_1/participants/clerk_guest",
      {
        method: "POST",
        body: JSON.stringify({ action: "mute" }),
      }
    );
    const res = await POST(req, {
      params: Promise.resolve({ id: "room_1", identity: "clerk_guest" }),
    });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized" });
  });

  it("returns 400 on invalid JSON body or invalid action value", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);

    const badJsonReq = new Request(
      "http://localhost/api/rooms/room_1/participants/clerk_guest",
      {
        method: "POST",
        body: "{not-json",
      }
    );
    const badJsonRes = await POST(badJsonReq, {
      params: Promise.resolve({ id: "room_1", identity: "clerk_guest" }),
    });
    expect(badJsonRes.status).toBe(400);
    expect(await badJsonRes.json()).toEqual({ error: "Invalid JSON body" });

    const invalidActionReq = new Request(
      "http://localhost/api/rooms/room_1/participants/clerk_guest",
      {
        method: "POST",
        body: JSON.stringify({ action: "ban" }),
      }
    );
    const invalidActionRes = await POST(invalidActionReq, {
      params: Promise.resolve({ id: "room_1", identity: "clerk_guest" }),
    });
    expect(invalidActionRes.status).toBe(400);
    const body = await invalidActionRes.json();
    expect(body.error).toBe("Invalid request body");
  });

  it("returns 404 when room does not exist", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue(null);

    const req = new Request(
      "http://localhost/api/rooms/missing/participants/clerk_guest",
      {
        method: "POST",
        body: JSON.stringify({ action: "mute" }),
      }
    );
    const res = await POST(req, {
      params: Promise.resolve({ id: "missing", identity: "clerk_guest" }),
    });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Room not found" });
  });

  it("returns 403 when caller is not the room host", async () => {
    mocks.syncUser.mockResolvedValue(guestUser);
    mocks.roomFindUnique.mockResolvedValue(activeRoom);

    const req = new Request(
      "http://localhost/api/rooms/room_1/participants/clerk_other",
      {
        method: "POST",
        body: JSON.stringify({ action: "mute" }),
      }
    );
    const res = await POST(req, {
      params: Promise.resolve({ id: "room_1", identity: "clerk_other" }),
    });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      error: "Forbidden: Only the host can manage participants",
    });
    expect(mocks.getParticipant).not.toHaveBeenCalled();
    expect(mocks.removeParticipant).not.toHaveBeenCalled();
  });

  it("returns 400 when host tries to remove themselves", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue(activeRoom);

    const req = new Request(
      `http://localhost/api/rooms/room_1/participants/${hostUser.clerkId}`,
      {
        method: "POST",
        body: JSON.stringify({ action: "remove" }),
      }
    );
    const res = await POST(req, {
      params: Promise.resolve({ id: "room_1", identity: hostUser.clerkId }),
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: "Host cannot remove themselves from the room",
    });
    expect(mocks.removeParticipant).not.toHaveBeenCalled();
    expect(mocks.participantUpdateMany).not.toHaveBeenCalled();
  });

  it("mutes only unmuted audio tracks and skips video and already-muted audio tracks", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue(activeRoom);
    mocks.getParticipant.mockResolvedValue({
      identity: guestUser.clerkId,
      tracks: [
        { sid: "TR_audio_unmuted", type: 0, muted: false },
        { sid: "TR_audio_muted", type: 0, muted: true },
        { sid: "TR_video_unmuted", type: 1, muted: false },
      ],
    });
    mocks.mutePublishedTrack.mockResolvedValue({});

    const req = new Request(
      `http://localhost/api/rooms/room_1/participants/${guestUser.clerkId}`,
      {
        method: "POST",
        body: JSON.stringify({ action: "mute" }),
      }
    );
    const res = await POST(req, {
      params: Promise.resolve({ id: "room_1", identity: guestUser.clerkId }),
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "muted", mutedTracks: 1 });
    expect(mocks.roomServiceConstructor).toHaveBeenCalledWith(
      "https://livekit.example.com",
      "lk_key",
      "lk_secret"
    );
    expect(mocks.getParticipant).toHaveBeenCalledWith(
      "room_1",
      guestUser.clerkId
    );
    expect(mocks.mutePublishedTrack).toHaveBeenCalledTimes(1);
    expect(mocks.mutePublishedTrack).toHaveBeenCalledWith(
      "room_1",
      guestUser.clerkId,
      "TR_audio_unmuted",
      true
    );
  });

  it("removes participant from LiveKit and marks them denied with leftAt in Prisma", async () => {
    mocks.syncUser.mockResolvedValue(hostUser);
    mocks.roomFindUnique.mockResolvedValue(activeRoom);
    mocks.removeParticipant.mockResolvedValue(undefined);
    mocks.participantUpdateMany.mockResolvedValue({ count: 1 });

    const req = new Request(
      `http://localhost/api/rooms/room_1/participants/${guestUser.clerkId}`,
      {
        method: "POST",
        body: JSON.stringify({ action: "remove" }),
      }
    );
    const res = await POST(req, {
      params: Promise.resolve({ id: "room_1", identity: guestUser.clerkId }),
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "removed" });
    expect(mocks.roomServiceConstructor).toHaveBeenCalledWith(
      "https://livekit.example.com",
      "lk_key",
      "lk_secret"
    );
    expect(mocks.removeParticipant).toHaveBeenCalledWith(
      "room_1",
      guestUser.clerkId
    );
    expect(mocks.participantUpdateMany).toHaveBeenCalledWith({
      where: {
        roomId: "room_1",
        userId: guestUser.clerkId,
      },
      data: {
        status: "denied",
        leftAt: expect.any(Date),
      },
    });
  });
});
