import { Resend } from "resend";

export type InviteDeliveryStatus = "sent" | "skipped" | "partial" | "failed";

export type MeetingEmailKind = "invite" | "update" | "cancel";

export interface InviteDeliveryResult {
  status: InviteDeliveryStatus;
  sentCount: number;
  failedEmails: string[];
}

export interface SendMeetingInvitesInput {
  title: string;
  startAt: Date | string;
  endAt: Date | string;
  joinUrl: string;
  organizerName?: string | null;
  inviteeEmails: string[];
  icsContent: string;
  kind?: MeetingEmailKind;
}

const DEFAULT_FROM_EMAIL = "HuddleUp <onboarding@resend.dev>";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatUtcRange(startAt: Date | string, endAt: Date | string): string {
  const start = startAt instanceof Date ? startAt : new Date(startAt);
  const end = endAt instanceof Date ? endAt : new Date(endAt);

  const startStr = Number.isNaN(start.getTime())
    ? String(startAt)
    : start.toISOString().replace("T", " ").replace(/\.\d{3}Z$/, " UTC");
  const endStr = Number.isNaN(end.getTime())
    ? String(endAt)
    : end.toISOString().replace("T", " ").replace(/\.\d{3}Z$/, " UTC");

  return `${startStr} – ${endStr}`;
}

function buildSubject(kind: MeetingEmailKind, title: string): string {
  switch (kind) {
    case "update":
      return `Updated: ${title}`;
    case "cancel":
      return `Cancelled: ${title}`;
    case "invite":
    default:
      return `Invitation: ${title}`;
  }
}

function buildEmailBodies(
  input: SendMeetingInvitesInput,
  kind: MeetingEmailKind,
): {
  html: string;
  text: string;
} {
  const timeRange = formatUtcRange(input.startAt, input.endAt);
  const hostLine = input.organizerName?.trim()
    ? `Host: ${input.organizerName.trim()}`
    : null;

  const introText =
    kind === "cancel"
      ? `This meeting has been cancelled: ${input.title}`
      : kind === "update"
        ? `Meeting updated: ${input.title}`
        : `You are invited to: ${input.title}`;

  const footerText =
    kind === "cancel"
      ? "A calendar cancellation (invite.ics) is attached to remove this event from your calendar."
      : "A calendar invite (invite.ics) is attached to this email.";

  const textParts = [
    introText,
    `When: ${timeRange}`,
    ...(hostLine ? [hostLine] : []),
    ...(kind === "cancel" ? [] : [`Join URL: ${input.joinUrl}`]),
    "",
    footerText,
  ];

  const html = [
    `<div style="font-family: sans-serif; line-height: 1.5; color: #111827;">`,
    `  <h2 style="margin: 0 0 12px;">${escapeHtml(input.title)}</h2>`,
    `  <p style="margin: 0 0 8px;">${escapeHtml(introText)}</p>`,
    `  <p style="margin: 0 0 8px;"><strong>When:</strong> ${escapeHtml(timeRange)}</p>`,
    ...(hostLine
      ? [
          `  <p style="margin: 0 0 8px;"><strong>Host:</strong> ${escapeHtml(input.organizerName!.trim())}</p>`,
        ]
      : []),
    ...(kind === "cancel"
      ? []
      : [
          `  <p style="margin: 16px 0;">`,
          `    <a href="${escapeHtml(input.joinUrl)}" style="display: inline-block; padding: 10px 18px; background: #2563eb; color: #ffffff; text-decoration: none; border-radius: 6px;">Join Meeting</a>`,
          `  </p>`,
          `  <p style="margin: 0 0 8px; font-size: 14px; color: #4b5563;">Or copy this link: <a href="${escapeHtml(input.joinUrl)}">${escapeHtml(input.joinUrl)}</a></p>`,
        ]),
    `  <p style="margin: 16px 0 0; font-size: 13px; color: #6b7280;">${escapeHtml(footerText)}</p>`,
    `</div>`,
  ].join("\n");

  return {
    html,
    text: textParts.join("\n"),
  };
}

export async function sendMeetingInvites(
  input: SendMeetingInvitesInput,
): Promise<InviteDeliveryResult> {
  if (input.inviteeEmails.length === 0) {
    return { status: "skipped", sentCount: 0, failedEmails: [] };
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    console.warn(
      "RESEND_API_KEY is not configured; skipping meeting invite emails.",
    );
    return { status: "skipped", sentCount: 0, failedEmails: [] };
  }

  const kind: MeetingEmailKind = input.kind ?? "invite";
  const from = process.env.RESEND_FROM_EMAIL?.trim() || DEFAULT_FROM_EMAIL;
  const resend = new Resend(apiKey);
  const { html, text } = buildEmailBodies(input, kind);
  const subject = buildSubject(kind, input.title);
  const calendarMethod = kind === "cancel" ? "CANCEL" : "REQUEST";
  const icsBuffer = Buffer.from(input.icsContent, "utf-8");

  let sentCount = 0;
  const failedEmails: string[] = [];

  for (const email of input.inviteeEmails) {
    try {
      const { error } = await resend.emails.send({
        from,
        to: [email],
        subject,
        html,
        text,
        attachments: [
          {
            filename: "invite.ics",
            content: icsBuffer,
            contentType: `text/calendar; charset=utf-8; method=${calendarMethod}`,
          },
        ],
      });

      if (error) {
        failedEmails.push(email);
      } else {
        sentCount += 1;
      }
    } catch {
      failedEmails.push(email);
    }
  }

  if (failedEmails.length === 0) {
    return { status: "sent", sentCount, failedEmails: [] };
  }

  if (sentCount > 0) {
    return { status: "partial", sentCount, failedEmails };
  }

  return { status: "failed", sentCount: 0, failedEmails };
}
