export interface IcsEventInput {
  uid: string;
  title: string;
  description?: string | null;
  startAt: Date | string;
  endAt: Date | string;
  joinUrl: string;
  organizerName?: string | null;
  organizerEmail?: string | null;
  inviteeEmails: string[];
  method?: "REQUEST" | "CANCEL";
  status?: "CONFIRMED" | "CANCELLED";
  sequence?: number;
}

const MAX_OCTETS_PER_LINE = 75;

function toValidDate(value: Date | string, fieldName: string): Date {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid date for ICS field "${fieldName}"`);
  }
  return date;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatUtcTimestamp(value: Date | string, fieldName: string): string {
  const date = toValidDate(value, fieldName);
  return (
    `${date.getUTCFullYear()}` +
    `${pad2(date.getUTCMonth() + 1)}` +
    `${pad2(date.getUTCDate())}T` +
    `${pad2(date.getUTCHours())}` +
    `${pad2(date.getUTCMinutes())}` +
    `${pad2(date.getUTCSeconds())}Z`
  );
}

/**
 * Strip CR/LF from single-line properties (UID, URL, email) to prevent property injection.
 */
function sanitizeSingleLine(value: string): string {
  return value.replace(/[\r\n]+/g, "").trim();
}

/**
 * Escape text values per RFC 5545 Section 3.3.11.
 */
function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

/**
 * Sanitize and quote a parameter value (such as CN) per RFC 5545 Section 3.2.
 */
function formatParamValue(value: string): string {
  const cleaned = value.replace(/[\r\n]+/g, " ").replace(/"/g, "'").trim();
  return `"${cleaned}"`;
}

/**
 * Fold a content line so no line exceeds 75 UTF-8 octets (RFC 5545 Section 3.1).
 */
function foldIcsLine(line: string): string[] {
  if (Buffer.byteLength(line, "utf8") <= MAX_OCTETS_PER_LINE) {
    return [line];
  }

  const folded: string[] = [];
  let current = "";
  let currentBytes = 0;

  for (const char of line) {
    const charBytes = Buffer.byteLength(char, "utf8");
    if (currentBytes + charBytes > MAX_OCTETS_PER_LINE) {
      folded.push(current);
      current = ` ${char}`;
      currentBytes = 1 + charBytes;
    } else {
      current += char;
      currentBytes += charBytes;
    }
  }

  if (current.length > 0) {
    folded.push(current);
  }

  return folded;
}

export function generateIcs(input: IcsEventInput): string {
  const uid = sanitizeSingleLine(input.uid);
  const joinUrl = sanitizeSingleLine(input.joinUrl);
  const dtStamp = formatUtcTimestamp(new Date(), "dtStamp");
  const dtStart = formatUtcTimestamp(input.startAt, "startAt");
  const dtEnd = formatUtcTimestamp(input.endAt, "endAt");
  const method = input.method ?? "REQUEST";
  const status = input.status ?? "CONFIRMED";
  const rawSequence = input.sequence ?? 0;
  const sequence = Number.isFinite(rawSequence)
    ? Math.max(0, Math.floor(rawSequence))
    : 0;

  const trimmedDescription = input.description?.trim();
  const fullDescription = trimmedDescription
    ? `${trimmedDescription}\n\nJoin meeting: ${joinUrl}`
    : `Join meeting: ${joinUrl}`;

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//HuddleUp//Meeting Invite//EN",
    "CALSCALE:GREGORIAN",
    `METHOD:${method}`,
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SEQUENCE:${sequence}`,
    `SUMMARY:${escapeIcsText(input.title)}`,
    `DESCRIPTION:${escapeIcsText(fullDescription)}`,
    `LOCATION:${escapeIcsText(joinUrl)}`,
    `URL:${joinUrl}`,
  ];

  const organizerEmail = input.organizerEmail
    ? sanitizeSingleLine(input.organizerEmail)
    : "";
  if (organizerEmail) {
    const organizerName = input.organizerName?.trim();
    if (organizerName) {
      lines.push(
        `ORGANIZER;CN=${formatParamValue(organizerName)}:mailto:${organizerEmail}`,
      );
    } else {
      lines.push(`ORGANIZER:mailto:${organizerEmail}`);
    }
  }

  for (const rawEmail of input.inviteeEmails) {
    const email = sanitizeSingleLine(rawEmail);
    if (email) {
      lines.push(`ATTENDEE;RSVP=TRUE;PARTSTAT=NEEDS-ACTION:mailto:${email}`);
    }
  }

  lines.push(`STATUS:${status}`, "END:VEVENT", "END:VCALENDAR");

  const foldedLines = lines.flatMap(foldIcsLine);
  return `${foldedLines.join("\r\n")}\r\n`;
}
