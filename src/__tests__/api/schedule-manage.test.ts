import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockSyncUser, mockDb, mockSendMeetingInvites } = vi.hoisted(() => {
  const schedule = {
    findUnique: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
  const room = {
    update: vi.fn(),
  };
  const mockDb = {
    schedule,
    room,
    $transaction: vi.fn(async (cb: (tx: { schedule: typeof schedule; room: typeof room }) => Promise<unknown>) =>
      cb({ schedule, room }),
    ),
  };

  return {
    mockSyncUser: vi.fn(),
    mockSendMeetingInvites: vi.fn(),
    mockDb,
  };
});

vi.mock("@/lib/user", () => ({
  syncUser: mockSyncUser,
}));

vi.mock("@/lib/db", () => ({
  db: mockDb,
}));

vi.mock("@/lib/email", () => ({
  sendMeetingInvites: mockSendMeetingInvites,
}));

import {
  PATCH as patchSchedule,
  DELETE as deleteSchedule,
} from "@/app/api/schedule/[id]/route";
import { POST as resendSchedule } from "@/app/api/schedule/[id]/resend/route";

describe("Schedule Management API routes", () => {
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  const baseSchedule = {
    id: "sched-1",
    roomId: "room-1",
    hostId: "host-1",
    title: "Weekly Sync",
    startAt: new Date("2026-06-01T10:00:00.000Z"),
    endAt: new Date("2026-06-01T11:00:00.000Z"),
    inviteeEmails: ["a@example.com", "b@example.com"],
  };

  const hostUser = {
    clerkId: "host-1",
    name: "Host User",
    email: "host@example.com",
  };

  const makeContext = (id = "sched-1") => ({
    params: Promise.resolve({ id }),
  });

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_APP_URL = "https://app.huddleup.test";
    mockSendMeetingInvites.mockResolvedValue({
      status: "sent",
      sentCount: 2,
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

  describe("PATCH /api/schedule/[id]", () => {
    it("returns 401 when unauthenticated", async () => {
      mockSyncUser.mockResolvedValueOnce(null);

      const req = new Request("http://localhost/api/schedule/sched-1", {
        method: "PATCH",
        body: JSON.stringify({ title: "Updated" }),
      });
      const res = await patchSchedule(req, makeContext());
      expect(res.status).toBe(401);
    });

    it("returns 404 when schedule is missing", async () => {
      mockSyncUser.mockResolvedValueOnce(hostUser);
      mockDb.schedule.findUnique.mockResolvedValueOnce(null);

      const req = new Request("http://localhost/api/schedule/missing", {
        method: "PATCH",
        body: JSON.stringify({ title: "Updated" }),
      });
      const res = await patchSchedule(req, makeContext("missing"));
      expect(res.status).toBe(404);
    });

    it("returns 403 when caller is not the host", async () => {
      mockSyncUser.mockResolvedValueOnce({ ...hostUser, clerkId: "other-user" });
      mockDb.schedule.findUnique.mockResolvedValueOnce(baseSchedule);

      const req = new Request("http://localhost/api/schedule/sched-1", {
        method: "PATCH",
        body: JSON.stringify({ title: "Updated" }),
      });
      const res = await patchSchedule(req, makeContext());
      expect(res.status).toBe(403);
    });

    it("returns 400 on invalid JSON", async () => {
      mockSyncUser.mockResolvedValueOnce(hostUser);
      mockDb.schedule.findUnique.mockResolvedValueOnce(baseSchedule);

      const req = new Request("http://localhost/api/schedule/sched-1", {
        method: "PATCH",
        body: "{bad-json",
      });
      const res = await patchSchedule(req, makeContext());
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "Invalid JSON body" });
    });

    it("returns 400 on empty title or invalid invitee email", async () => {
      mockSyncUser.mockResolvedValueOnce(hostUser);
      mockDb.schedule.findUnique.mockResolvedValueOnce(baseSchedule);

      const emptyTitleReq = new Request("http://localhost/api/schedule/sched-1", {
        method: "PATCH",
        body: JSON.stringify({ title: "   " }),
      });
      expect((await patchSchedule(emptyTitleReq, makeContext())).status).toBe(400);

      mockSyncUser.mockResolvedValueOnce(hostUser);
      mockDb.schedule.findUnique.mockResolvedValueOnce(baseSchedule);

      const badEmailReq = new Request("http://localhost/api/schedule/sched-1", {
        method: "PATCH",
        body: JSON.stringify({ inviteeEmails: ["not-an-email"] }),
      });
      expect((await patchSchedule(badEmailReq, makeContext())).status).toBe(400);
    });

    it("returns 400 when effective endAt <= startAt", async () => {
      mockSyncUser.mockResolvedValueOnce(hostUser);
      mockDb.schedule.findUnique.mockResolvedValueOnce(baseSchedule);

      const req = new Request("http://localhost/api/schedule/sched-1", {
        method: "PATCH",
        body: JSON.stringify({
          endAt: "2026-06-01T09:00:00.000Z",
        }),
      });
      const res = await patchSchedule(req, makeContext());
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.details.fieldErrors.endAt).toContain(
        "endAt must be after startAt",
      );
    });

    it("updates schedule and linked room and sends update .ics with sequence 1", async () => {
      mockSyncUser.mockResolvedValueOnce(hostUser);
      mockDb.schedule.findUnique.mockResolvedValueOnce(baseSchedule);
      const updatedSchedule = {
        ...baseSchedule,
        title: "Updated Sync",
        startAt: new Date("2026-06-01T12:00:00.000Z"),
        endAt: new Date("2026-06-01T13:00:00.000Z"),
      };
      mockDb.schedule.update.mockResolvedValueOnce(updatedSchedule);
      mockDb.room.update.mockResolvedValueOnce({ id: "room-1" });

      const req = new Request("http://localhost/api/schedule/sched-1", {
        method: "PATCH",
        body: JSON.stringify({
          title: "Updated Sync",
          startAt: "2026-06-01T12:00:00.000Z",
          endAt: "2026-06-01T13:00:00.000Z",
        }),
      });
      const res = await patchSchedule(req, makeContext());
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.title).toBe("Updated Sync");
      expect(json.inviteDelivery).toEqual({
        status: "sent",
        sentCount: 2,
        failedEmails: [],
      });

      expect(mockDb.room.update).toHaveBeenCalledWith({
        where: { id: "room-1" },
        data: {
          name: "Updated Sync",
          scheduledAt: new Date("2026-06-01T12:00:00.000Z"),
        },
      });
      expect(mockSendMeetingInvites).toHaveBeenCalledTimes(1);
      const emailCall = mockSendMeetingInvites.mock.calls[0][0];
      expect(emailCall.kind).toBe("update");
      expect(emailCall.joinUrl).toBe("https://app.huddleup.test/room/room-1");
      expect(emailCall.icsContent).toContain("UID:sched-1");
      expect(emailCall.icsContent).toContain("METHOD:REQUEST");
      expect(emailCall.icsContent).toContain("STATUS:CONFIRMED");
      expect(emailCall.icsContent).toContain("SEQUENCE:1");
    });

    it("skips sending emails when notifyInvitees is false", async () => {
      mockSyncUser.mockResolvedValueOnce(hostUser);
      mockDb.schedule.findUnique.mockResolvedValueOnce(baseSchedule);
      mockDb.schedule.update.mockResolvedValueOnce({
        ...baseSchedule,
        title: "Silent Update",
      });
      mockDb.room.update.mockResolvedValueOnce({ id: "room-1" });

      const req = new Request("http://localhost/api/schedule/sched-1", {
        method: "PATCH",
        body: JSON.stringify({
          title: "Silent Update",
          notifyInvitees: false,
        }),
      });
      const res = await patchSchedule(req, makeContext());
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.inviteDelivery).toEqual({
        status: "skipped",
        sentCount: 0,
        failedEmails: [],
      });
      expect(mockSendMeetingInvites).not.toHaveBeenCalled();
    });
  });

  describe("DELETE /api/schedule/[id]", () => {
    it("returns 401 when unauthenticated", async () => {
      mockSyncUser.mockResolvedValueOnce(null);

      const req = new Request("http://localhost/api/schedule/sched-1", {
        method: "DELETE",
      });
      expect((await deleteSchedule(req, makeContext())).status).toBe(401);
    });

    it("returns 404 when schedule is missing", async () => {
      mockSyncUser.mockResolvedValueOnce(hostUser);
      mockDb.schedule.findUnique.mockResolvedValueOnce(null);

      const req = new Request("http://localhost/api/schedule/missing", {
        method: "DELETE",
      });
      expect((await deleteSchedule(req, makeContext("missing"))).status).toBe(404);
    });

    it("returns 403 when caller is not the host", async () => {
      mockSyncUser.mockResolvedValueOnce({ ...hostUser, clerkId: "other" });
      mockDb.schedule.findUnique.mockResolvedValueOnce(baseSchedule);

      const req = new Request("http://localhost/api/schedule/sched-1", {
        method: "DELETE",
      });
      expect((await deleteSchedule(req, makeContext())).status).toBe(403);
    });

    it("marks room ended, deletes schedule, and sends cancel .ics with sequence 2", async () => {
      mockSyncUser.mockResolvedValueOnce(hostUser);
      mockDb.schedule.findUnique.mockResolvedValueOnce(baseSchedule);
      mockDb.room.update.mockResolvedValueOnce({ id: "room-1", status: "ended" });
      mockDb.schedule.delete.mockResolvedValueOnce(baseSchedule);

      const req = new Request("http://localhost/api/schedule/sched-1", {
        method: "DELETE",
      });
      const res = await deleteSchedule(req, makeContext());
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({
        deleted: true,
        id: "sched-1",
        inviteDelivery: {
          status: "sent",
          sentCount: 2,
          failedEmails: [],
        },
      });

      expect(mockDb.room.update).toHaveBeenCalledWith({
        where: { id: "room-1" },
        data: { status: "ended" },
      });
      expect(mockDb.schedule.delete).toHaveBeenCalledWith({
        where: { id: "sched-1" },
      });
      expect(mockSendMeetingInvites).toHaveBeenCalledTimes(1);
      const emailCall = mockSendMeetingInvites.mock.calls[0][0];
      expect(emailCall.kind).toBe("cancel");
      expect(emailCall.icsContent).toContain("UID:sched-1");
      expect(emailCall.icsContent).toContain("METHOD:CANCEL");
      expect(emailCall.icsContent).toContain("STATUS:CANCELLED");
      expect(emailCall.icsContent).toContain("SEQUENCE:2");
    });
  });

  describe("POST /api/schedule/[id]/resend", () => {
    it("returns 401 when unauthenticated", async () => {
      mockSyncUser.mockResolvedValueOnce(null);

      const req = new Request("http://localhost/api/schedule/sched-1/resend", {
        method: "POST",
      });
      expect((await resendSchedule(req, makeContext())).status).toBe(401);
    });

    it("returns 404 when schedule is missing", async () => {
      mockSyncUser.mockResolvedValueOnce(hostUser);
      mockDb.schedule.findUnique.mockResolvedValueOnce(null);

      const req = new Request("http://localhost/api/schedule/missing/resend", {
        method: "POST",
      });
      expect((await resendSchedule(req, makeContext("missing"))).status).toBe(404);
    });

    it("returns 403 when caller is not the host", async () => {
      mockSyncUser.mockResolvedValueOnce({ ...hostUser, clerkId: "other" });
      mockDb.schedule.findUnique.mockResolvedValueOnce(baseSchedule);

      const req = new Request("http://localhost/api/schedule/sched-1/resend", {
        method: "POST",
      });
      expect((await resendSchedule(req, makeContext())).status).toBe(403);
    });

    it("returns 400 when inviteeEmails is empty", async () => {
      mockSyncUser.mockResolvedValueOnce(hostUser);
      mockDb.schedule.findUnique.mockResolvedValueOnce({
        ...baseSchedule,
        inviteeEmails: [],
      });

      const req = new Request("http://localhost/api/schedule/sched-1/resend", {
        method: "POST",
      });
      const res = await resendSchedule(req, makeContext());
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "No invitees to resend to" });
    });

    it("resends invite .ics with kind 'invite' and returns inviteDelivery", async () => {
      mockSyncUser.mockResolvedValueOnce(hostUser);
      mockDb.schedule.findUnique.mockResolvedValueOnce(baseSchedule);

      const req = new Request("http://localhost/api/schedule/sched-1/resend", {
        method: "POST",
      });
      const res = await resendSchedule(req, makeContext());
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({
        inviteDelivery: {
          status: "sent",
          sentCount: 2,
          failedEmails: [],
        },
      });

      expect(mockSendMeetingInvites).toHaveBeenCalledTimes(1);
      const emailCall = mockSendMeetingInvites.mock.calls[0][0];
      expect(emailCall.kind).toBe("invite");
      expect(emailCall.joinUrl).toBe("https://app.huddleup.test/room/room-1");
      expect(emailCall.icsContent).toContain("UID:sched-1");
      expect(emailCall.icsContent).toContain("METHOD:REQUEST");
      expect(emailCall.icsContent).toContain("STATUS:CONFIRMED");
      expect(emailCall.icsContent).toContain("SEQUENCE:0");
    });
  });
});
