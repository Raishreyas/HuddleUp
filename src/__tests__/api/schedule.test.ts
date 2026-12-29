import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockSyncUser, mockDb, mockSendMeetingInvites } = vi.hoisted(() => ({
  mockSyncUser: vi.fn(),
  mockSendMeetingInvites: vi.fn(),
  mockDb: {
    schedule: {
      findMany: vi.fn(),
      create: vi.fn(),
    },
    room: {
      create: vi.fn(),
    },
    participant: {
      create: vi.fn(),
    },
  },
}));

vi.mock("@/lib/user", () => ({
  syncUser: mockSyncUser,
}));

vi.mock("@/lib/db", () => ({
  db: mockDb,
}));

vi.mock("@/lib/email", () => ({
  sendMeetingInvites: mockSendMeetingInvites,
}));

import { GET as getSchedules, POST as createSchedule } from "@/app/api/schedule/route";

describe("Schedule API routes", () => {
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.NEXT_PUBLIC_APP_URL;
    mockSendMeetingInvites.mockResolvedValue({
      status: "skipped",
      sentCount: 0,
      failedEmails: [],
    });
  });

  afterEach(() => {
    if (originalAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
    }
  });
  describe("GET /api/schedule", () => {
    it("returns 401 when unauthenticated", async () => {
      mockSyncUser.mockResolvedValueOnce(null);

      const res = await getSchedules();
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Unauthorized" });
    });

    it("returns 200 with upcoming schedules for host", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });
      const upcoming = [
        {
          id: "sched-1",
          roomId: "room-1",
          hostId: "host-1",
          title: "Weekly Sync",
          startAt: "2026-06-01T10:00:00.000Z",
          endAt: "2026-06-01T11:00:00.000Z",
          inviteeEmails: ["a@example.com"],
          room: { id: "room-1", name: "Weekly Sync" },
        },
      ];
      mockDb.schedule.findMany.mockResolvedValueOnce(upcoming);

      const res = await getSchedules();
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual(upcoming);

      expect(mockDb.schedule.findMany).toHaveBeenCalledWith({
        where: {
          hostId: "host-1",
          startAt: { gte: expect.any(Date) },
        },
        include: { room: true },
        orderBy: { startAt: "asc" },
      });
    });
  });

  describe("POST /api/schedule", () => {
    it("returns 401 when unauthenticated", async () => {
      mockSyncUser.mockResolvedValueOnce(null);

      const req = new Request("http://localhost/api/schedule", {
        method: "POST",
        body: JSON.stringify({}),
      });
      const res = await createSchedule(req);
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Unauthorized" });
    });

    it("returns 400 on invalid JSON", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });

      const req = new Request("http://localhost/api/schedule", {
        method: "POST",
        body: "{not-json",
      });
      const res = await createSchedule(req);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "Invalid JSON body" });
    });

    it("returns 400 when title is empty", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });

      const req = new Request("http://localhost/api/schedule", {
        method: "POST",
        body: JSON.stringify({
          title: "   ",
          startAt: "2026-06-01T10:00:00Z",
          endAt: "2026-06-01T11:00:00Z",
        }),
      });
      const res = await createSchedule(req);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error).toBe("Invalid request body");
    });

    it("returns 400 when endAt is equal to startAt", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });

      const req = new Request("http://localhost/api/schedule", {
        method: "POST",
        body: JSON.stringify({
          title: "Design Review",
          startAt: "2026-06-01T10:00:00Z",
          endAt: "2026-06-01T10:00:00Z",
        }),
      });
      const res = await createSchedule(req);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error).toBe("Invalid request body");
      expect(data.details.fieldErrors.endAt).toContain(
        "endAt must be after startAt"
      );
    });

    it("returns 400 when endAt is earlier than startAt", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });

      const req = new Request("http://localhost/api/schedule", {
        method: "POST",
        body: JSON.stringify({
          title: "Design Review",
          startAt: "2026-06-01T11:00:00Z",
          endAt: "2026-06-01T10:00:00Z",
        }),
      });
      const res = await createSchedule(req);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error).toBe("Invalid request body");
      expect(data.details.fieldErrors.endAt).toContain(
        "endAt must be after startAt"
      );
    });

    it("returns 400 when inviteeEmails array contains an invalid email", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });

      const req = new Request("http://localhost/api/schedule", {
        method: "POST",
        body: JSON.stringify({
          title: "Design Review",
          startAt: "2026-06-01T10:00:00Z",
          endAt: "2026-06-01T11:00:00Z",
          inviteeEmails: ["valid@example.com", "not-an-email"],
        }),
      });
      const res = await createSchedule(req);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error).toBe("Invalid request body");
    });

    it("returns 400 when inviteeEmails comma-separated string contains an invalid email", async () => {
      mockSyncUser.mockResolvedValueOnce({ clerkId: "host-1" });

      const req = new Request("http://localhost/api/schedule", {
        method: "POST",
        body: JSON.stringify({
          title: "Design Review",
          startAt: "2026-06-01T10:00:00Z",
          endAt: "2026-06-01T11:00:00Z",
          inviteeEmails: "valid@example.com, bad-email",
        }),
      });
      const res = await createSchedule(req);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error).toBe("Invalid request body");
    });

    it("returns 201 and creates room, host participant, and schedule with trimmed comma-separated inviteeEmails", async () => {
      mockSyncUser.mockResolvedValueOnce({
        clerkId: "host-1",
        name: "Host User",
        email: "host@example.com",
      });
      mockDb.room.create.mockResolvedValueOnce({
        id: "room-new-1",
        name: "Sprint Planning",
      });
      mockDb.participant.create.mockResolvedValueOnce({
        id: "part-host-1",
      });
      const createdSchedule = {
        id: "sched-new-1",
        roomId: "room-new-1",
        hostId: "host-1",
        title: "Sprint Planning",
        startAt: "2026-06-01T10:00:00.000Z",
        endAt: "2026-06-01T11:00:00.000Z",
        inviteeEmails: ["a@example.com", "b@example.com"],
      };
      mockDb.schedule.create.mockResolvedValueOnce(createdSchedule);

      const req = new Request("http://localhost/api/schedule", {
        method: "POST",
        body: JSON.stringify({
          title: "Sprint Planning",
          startAt: "2026-06-01T10:00:00Z",
          endAt: "2026-06-01T11:00:00Z",
          inviteeEmails: " a@example.com ,  b@example.com , ",
        }),
      });
      const res = await createSchedule(req);
      expect(res.status).toBe(201);
      expect(await res.json()).toEqual({
        ...createdSchedule,
        inviteDelivery: {
          status: "skipped",
          sentCount: 0,
          failedEmails: [],
        },
      });

      expect(mockDb.room.create).toHaveBeenCalledWith({
        data: {
          name: "Sprint Planning",
          hostId: "host-1",
          scheduledAt: new Date("2026-06-01T10:00:00Z"),
          status: "waiting",
        },
      });
      expect(mockDb.participant.create).toHaveBeenCalledWith({
        data: {
          roomId: "room-new-1",
          userId: "host-1",
          role: "host",
          status: "admitted",
        },
      });
      expect(mockDb.schedule.create).toHaveBeenCalledWith({
        data: {
          roomId: "room-new-1",
          hostId: "host-1",
          title: "Sprint Planning",
          startAt: new Date("2026-06-01T10:00:00Z"),
          endAt: new Date("2026-06-01T11:00:00Z"),
          inviteeEmails: ["a@example.com", "b@example.com"],
        },
      });
    });

    it("returns 201 and creates schedule when inviteeEmails is a valid array", async () => {
      mockSyncUser.mockResolvedValueOnce({
        clerkId: "host-1",
        name: "Host User",
        email: "host@example.com",
      });
      mockDb.room.create.mockResolvedValueOnce({
        id: "room-new-2",
        name: "1:1 Sync",
      });
      mockDb.participant.create.mockResolvedValueOnce({
        id: "part-host-2",
      });
      const createdSchedule = {
        id: "sched-new-2",
        roomId: "room-new-2",
        hostId: "host-1",
        title: "1:1 Sync",
        startAt: "2026-06-02T14:00:00.000Z",
        endAt: "2026-06-02T14:30:00.000Z",
        inviteeEmails: ["a@example.com"],
      };
      mockDb.schedule.create.mockResolvedValueOnce(createdSchedule);

      const req = new Request("http://localhost/api/schedule", {
        method: "POST",
        body: JSON.stringify({
          title: "1:1 Sync",
          startAt: "2026-06-02T14:00:00Z",
          endAt: "2026-06-02T14:30:00Z",
          inviteeEmails: ["a@example.com"],
        }),
      });
      const res = await createSchedule(req);
      expect(res.status).toBe(201);
      expect(await res.json()).toEqual({
        ...createdSchedule,
        inviteDelivery: {
          status: "skipped",
          sentCount: 0,
          failedEmails: [],
        },
      });

      expect(mockDb.schedule.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          roomId: "room-new-2",
          hostId: "host-1",
          title: "1:1 Sync",
          inviteeEmails: ["a@example.com"],
        }),
      });
    });

    it("dispatches invites with NEXT_PUBLIC_APP_URL joinUrl and valid .ics content", async () => {
      process.env.NEXT_PUBLIC_APP_URL = "https://app.huddleup.test/";
      mockSyncUser.mockResolvedValueOnce({
        clerkId: "host-1",
        name: "Host User",
        email: "host@example.com",
      });
      mockDb.room.create.mockResolvedValueOnce({
        id: "room-new-1",
        name: "Sprint Planning",
      });
      mockDb.participant.create.mockResolvedValueOnce({ id: "part-1" });
      const createdSchedule = {
        id: "sched-new-1",
        roomId: "room-new-1",
        hostId: "host-1",
        title: "Sprint Planning",
        startAt: "2026-06-01T10:00:00.000Z",
        endAt: "2026-06-01T11:00:00.000Z",
        inviteeEmails: ["a@example.com", "b@example.com"],
      };
      mockDb.schedule.create.mockResolvedValueOnce(createdSchedule);
      mockSendMeetingInvites.mockResolvedValueOnce({
        status: "sent",
        sentCount: 2,
        failedEmails: [],
      });

      const req = new Request("http://localhost/api/schedule", {
        method: "POST",
        headers: {
          "x-forwarded-host": "ignored.example.com",
          "x-forwarded-proto": "https",
        },
        body: JSON.stringify({
          title: "Sprint Planning",
          startAt: "2026-06-01T10:00:00Z",
          endAt: "2026-06-01T11:00:00Z",
          inviteeEmails: ["a@example.com", "b@example.com"],
        }),
      });
      const res = await createSchedule(req);
      expect(res.status).toBe(201);
      expect(await res.json()).toEqual({
        ...createdSchedule,
        inviteDelivery: {
          status: "sent",
          sentCount: 2,
          failedEmails: [],
        },
      });

      expect(mockSendMeetingInvites).toHaveBeenCalledTimes(1);
      const callArg = mockSendMeetingInvites.mock.calls[0][0];
      expect(callArg.joinUrl).toBe("https://app.huddleup.test/room/room-new-1");
      expect(callArg.organizerName).toBe("Host User");
      expect(callArg.inviteeEmails).toEqual(["a@example.com", "b@example.com"]);
      expect(callArg.icsContent).toContain("BEGIN:VCALENDAR");
      expect(callArg.icsContent).toContain("BEGIN:VEVENT");
      expect(callArg.icsContent).toContain("SUMMARY:Sprint Planning");
      expect(callArg.icsContent).toContain(
        "LOCATION:https://app.huddleup.test/room/room-new-1"
      );
    });

    it("falls back to x-forwarded-host and x-forwarded-proto when NEXT_PUBLIC_APP_URL is unset", async () => {
      mockSyncUser.mockResolvedValueOnce({
        clerkId: "host-1",
        name: "Host User",
        email: "host@example.com",
      });
      mockDb.room.create.mockResolvedValueOnce({
        id: "room-fwd-1",
        name: "Forwarded Sync",
      });
      mockDb.participant.create.mockResolvedValueOnce({ id: "part-fwd-1" });
      mockDb.schedule.create.mockResolvedValueOnce({
        id: "sched-fwd-1",
        roomId: "room-fwd-1",
        hostId: "host-1",
        title: "Forwarded Sync",
        startAt: "2026-06-01T10:00:00.000Z",
        endAt: "2026-06-01T11:00:00.000Z",
        inviteeEmails: ["a@example.com"],
      });

      const req = new Request("http://internal.local/api/schedule", {
        method: "POST",
        headers: {
          "x-forwarded-host": "meet.example.com",
          "x-forwarded-proto": "https",
        },
        body: JSON.stringify({
          title: "Forwarded Sync",
          startAt: "2026-06-01T10:00:00Z",
          endAt: "2026-06-01T11:00:00Z",
          inviteeEmails: ["a@example.com"],
        }),
      });
      const res = await createSchedule(req);
      expect(res.status).toBe(201);
      expect(mockSendMeetingInvites.mock.calls[0][0].joinUrl).toBe(
        "https://meet.example.com/room/room-fwd-1"
      );
    });

    it("falls back to request.url origin when neither NEXT_PUBLIC_APP_URL nor host headers are set", async () => {
      mockSyncUser.mockResolvedValueOnce({
        clerkId: "host-1",
        name: "Host User",
        email: "host@example.com",
      });
      mockDb.room.create.mockResolvedValueOnce({
        id: "room-url-1",
        name: "Origin Sync",
      });
      mockDb.participant.create.mockResolvedValueOnce({ id: "part-url-1" });
      mockDb.schedule.create.mockResolvedValueOnce({
        id: "sched-url-1",
        roomId: "room-url-1",
        hostId: "host-1",
        title: "Origin Sync",
        startAt: "2026-06-01T10:00:00.000Z",
        endAt: "2026-06-01T11:00:00.000Z",
        inviteeEmails: ["a@example.com"],
      });

      const req = new Request("http://localhost:3000/api/schedule", {
        method: "POST",
        body: JSON.stringify({
          title: "Origin Sync",
          startAt: "2026-06-01T10:00:00Z",
          endAt: "2026-06-01T11:00:00Z",
          inviteeEmails: ["a@example.com"],
        }),
      });
      const res = await createSchedule(req);
      expect(res.status).toBe(201);
      expect(mockSendMeetingInvites.mock.calls[0][0].joinUrl).toBe(
        "http://localhost:3000/room/room-url-1"
      );
    });

    it("returns 201 with partial inviteDelivery when some invites fail", async () => {
      mockSyncUser.mockResolvedValueOnce({
        clerkId: "host-1",
        name: "Host User",
        email: "host@example.com",
      });
      mockDb.room.create.mockResolvedValueOnce({
        id: "room-partial-1",
        name: "Partial Sync",
      });
      mockDb.participant.create.mockResolvedValueOnce({ id: "part-partial-1" });
      const createdSchedule = {
        id: "sched-partial-1",
        roomId: "room-partial-1",
        hostId: "host-1",
        title: "Partial Sync",
        startAt: "2026-06-01T10:00:00.000Z",
        endAt: "2026-06-01T11:00:00.000Z",
        inviteeEmails: ["a@example.com", "b@example.com"],
      };
      mockDb.schedule.create.mockResolvedValueOnce(createdSchedule);
      mockSendMeetingInvites.mockResolvedValueOnce({
        status: "partial",
        sentCount: 1,
        failedEmails: ["b@example.com"],
      });

      const req = new Request("http://localhost/api/schedule", {
        method: "POST",
        body: JSON.stringify({
          title: "Partial Sync",
          startAt: "2026-06-01T10:00:00Z",
          endAt: "2026-06-01T11:00:00Z",
          inviteeEmails: ["a@example.com", "b@example.com"],
        }),
      });
      const res = await createSchedule(req);
      expect(res.status).toBe(201);
      expect(await res.json()).toEqual({
        ...createdSchedule,
        inviteDelivery: {
          status: "partial",
          sentCount: 1,
          failedEmails: ["b@example.com"],
        },
      });
    });

    it("returns 201 with failed inviteDelivery when sendMeetingInvites throws", async () => {
      const consoleErrorSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      mockSyncUser.mockResolvedValueOnce({
        clerkId: "host-1",
        name: "Host User",
        email: "host@example.com",
      });
      mockDb.room.create.mockResolvedValueOnce({
        id: "room-err-1",
        name: "Resilient Sync",
      });
      mockDb.participant.create.mockResolvedValueOnce({ id: "part-err-1" });
      const createdSchedule = {
        id: "sched-err-1",
        roomId: "room-err-1",
        hostId: "host-1",
        title: "Resilient Sync",
        startAt: "2026-06-01T10:00:00.000Z",
        endAt: "2026-06-01T11:00:00.000Z",
        inviteeEmails: ["a@example.com", "b@example.com"],
      };
      mockDb.schedule.create.mockResolvedValueOnce(createdSchedule);
      mockSendMeetingInvites.mockRejectedValueOnce(new Error("Resend crashed"));

      const req = new Request("http://localhost/api/schedule", {
        method: "POST",
        body: JSON.stringify({
          title: "Resilient Sync",
          startAt: "2026-06-01T10:00:00Z",
          endAt: "2026-06-01T11:00:00Z",
          inviteeEmails: ["a@example.com", "b@example.com"],
        }),
      });
      const res = await createSchedule(req);
      expect(res.status).toBe(201);
      expect(await res.json()).toEqual({
        ...createdSchedule,
        inviteDelivery: {
          status: "failed",
          sentCount: 0,
          failedEmails: ["a@example.com", "b@example.com"],
        },
      });
      expect(consoleErrorSpy).toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });
  });
});
