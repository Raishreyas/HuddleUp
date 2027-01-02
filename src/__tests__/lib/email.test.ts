import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockSend, MockResend } = vi.hoisted(() => {
  const mockSend = vi.fn();
  const MockResend = vi.fn(function () {
    return {
      emails: {
        send: mockSend,
      },
    };
  });
  return { mockSend, MockResend };
});

vi.mock("resend", () => ({
  Resend: MockResend,
}));

import { sendMeetingInvites } from "@/lib/email";

describe("sendMeetingInvites", () => {
  const originalApiKey = process.env.RESEND_API_KEY;
  const originalFromEmail = process.env.RESEND_FROM_EMAIL;

  const baseInput = {
    title: "Design Review",
    startAt: "2026-06-01T10:00:00.000Z",
    endAt: "2026-06-01T11:00:00.000Z",
    joinUrl: "https://huddleup.example.com/room/design-review",
    organizerName: "Alice",
    inviteeEmails: ["a@example.com", "b@example.com"],
    icsContent: "BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_FROM_EMAIL;
  });

  afterEach(() => {
    if (originalApiKey === undefined) {
      delete process.env.RESEND_API_KEY;
    } else {
      process.env.RESEND_API_KEY = originalApiKey;
    }

    if (originalFromEmail === undefined) {
      delete process.env.RESEND_FROM_EMAIL;
    } else {
      process.env.RESEND_FROM_EMAIL = originalFromEmail;
    }
  });

  it("logs a warning and returns skipped when RESEND_API_KEY is missing or empty", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const missingResult = await sendMeetingInvites(baseInput);
    expect(missingResult).toEqual({
      status: "skipped",
      sentCount: 0,
      failedEmails: [],
    });
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(mockSend).not.toHaveBeenCalled();

    process.env.RESEND_API_KEY = "   ";
    const emptyResult = await sendMeetingInvites(baseInput);
    expect(emptyResult).toEqual({
      status: "skipped",
      sentCount: 0,
      failedEmails: [],
    });
    expect(warnSpy).toHaveBeenCalledTimes(2);
    expect(mockSend).not.toHaveBeenCalled();

    warnSpy.mockRestore();
  });

  it("returns skipped without calling Resend when inviteeEmails is empty", async () => {
    process.env.RESEND_API_KEY = "re_test_123";
    const result = await sendMeetingInvites({
      ...baseInput,
      inviteeEmails: [],
    });

    expect(result).toEqual({
      status: "skipped",
      sentCount: 0,
      failedEmails: [],
    });
    expect(MockResend).not.toHaveBeenCalled();
    expect(mockSend).not.toHaveBeenCalled();
  });

  it("uses default from address, attaches invite.ics, and returns sent on success", async () => {
    process.env.RESEND_API_KEY = "re_test_123";
    mockSend.mockResolvedValue({ data: { id: "msg_1" }, error: null });

    const result = await sendMeetingInvites(baseInput);

    expect(MockResend).toHaveBeenCalledWith("re_test_123");
    expect(mockSend).toHaveBeenCalledTimes(2);
    expect(mockSend).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        from: "HuddleUp <onboarding@resend.dev>",
        to: ["a@example.com"],
        subject: "Invitation: Design Review",
        html: expect.stringContaining(baseInput.joinUrl),
        text: expect.stringContaining(baseInput.joinUrl),
        attachments: [
          {
            filename: "invite.ics",
            content: Buffer.from(baseInput.icsContent, "utf-8"),
            contentType: "text/calendar; charset=utf-8; method=REQUEST",
          },
        ],
      }),
    );
    expect(result).toEqual({
      status: "sent",
      sentCount: 2,
      failedEmails: [],
    });
  });

  it("respects RESEND_FROM_EMAIL when configured", async () => {
    process.env.RESEND_API_KEY = "re_test_123";
    process.env.RESEND_FROM_EMAIL = "Meetings <invites@huddleup.io>";
    mockSend.mockResolvedValue({ data: { id: "msg_1" }, error: null });

    await sendMeetingInvites({
      ...baseInput,
      inviteeEmails: ["a@example.com"],
    });

    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "Meetings <invites@huddleup.io>",
      }),
    );
  });

  it("returns partial when some recipients succeed and others fail via error or rejection", async () => {
    process.env.RESEND_API_KEY = "re_test_123";
    mockSend
      .mockResolvedValueOnce({ data: { id: "msg_1" }, error: null })
      .mockResolvedValueOnce({ data: null, error: { message: "bounce" } })
      .mockRejectedValueOnce(new Error("network timeout"));

    const result = await sendMeetingInvites({
      ...baseInput,
      inviteeEmails: ["a@example.com", "b@example.com", "c@example.com"],
    });

    expect(result).toEqual({
      status: "partial",
      sentCount: 1,
      failedEmails: ["b@example.com", "c@example.com"],
    });
  });

  it("returns failed when all recipients fail", async () => {
    process.env.RESEND_API_KEY = "re_test_123";
    mockSend
      .mockResolvedValueOnce({ data: null, error: { message: "invalid" } })
      .mockRejectedValueOnce(new Error("boom"));

    const result = await sendMeetingInvites(baseInput);

    expect(result).toEqual({
      status: "failed",
      sentCount: 0,
      failedEmails: ["a@example.com", "b@example.com"],
    });
  });

  it("supports kind: 'update' with Updated subject, Join Meeting CTA, and method=REQUEST", async () => {
    process.env.RESEND_API_KEY = "re_test_123";
    mockSend.mockResolvedValue({ data: { id: "msg_upd" }, error: null });

    const result = await sendMeetingInvites({
      ...baseInput,
      inviteeEmails: ["a@example.com"],
      kind: "update",
    });

    expect(result).toEqual({ status: "sent", sentCount: 1, failedEmails: [] });
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: "Updated: Design Review",
        html: expect.stringContaining("Join Meeting"),
        text: expect.stringContaining("Meeting updated: Design Review"),
        attachments: [
          {
            filename: "invite.ics",
            content: Buffer.from(baseInput.icsContent, "utf-8"),
            contentType: "text/calendar; charset=utf-8; method=REQUEST",
          },
        ],
      }),
    );
  });

  it("supports kind: 'cancel' with Cancelled subject, omits Join Meeting CTA, and uses method=CANCEL", async () => {
    process.env.RESEND_API_KEY = "re_test_123";
    mockSend.mockResolvedValue({ data: { id: "msg_can" }, error: null });

    const result = await sendMeetingInvites({
      ...baseInput,
      inviteeEmails: ["a@example.com"],
      kind: "cancel",
    });

    expect(result).toEqual({ status: "sent", sentCount: 1, failedEmails: [] });
    const payload = mockSend.mock.calls[0][0];
    expect(payload.subject).toBe("Cancelled: Design Review");
    expect(payload.html).toContain("This meeting has been cancelled: Design Review");
    expect(payload.html).not.toContain("Join Meeting");
    expect(payload.html).not.toContain(baseInput.joinUrl);
    expect(payload.text).toContain("This meeting has been cancelled: Design Review");
    expect(payload.text).not.toContain(baseInput.joinUrl);
    expect(payload.attachments).toEqual([
      {
        filename: "invite.ics",
        content: Buffer.from(baseInput.icsContent, "utf-8"),
        contentType: "text/calendar; charset=utf-8; method=CANCEL",
      },
    ]);
  });
});
