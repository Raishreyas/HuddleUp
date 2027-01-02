import { describe, expect, it } from "vitest";
import { generateIcs } from "@/lib/ics";

function unfoldIcs(ics: string): string {
  return ics.replace(/\r\n /g, "");
}

describe("generateIcs", () => {
  const baseInput = {
    uid: "meeting-123@huddleup.app",
    title: "Weekly Product Sync",
    description: "Review roadmap and sprint goals.",
    startAt: "2026-06-01T10:00:00.000Z",
    endAt: new Date("2026-06-01T11:00:00.000Z"),
    joinUrl: "https://huddleup.example.com/room/weekly-sync",
    organizerName: "Alice Host",
    organizerEmail: "alice@example.com",
    inviteeEmails: ["bob@example.com", "carol@example.com"],
  };

  it("produces valid VCALENDAR/VEVENT structure with CRLF line endings", () => {
    const ics = generateIcs(baseInput);

    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toContain("\n");
    expect(ics.replace(/\r\n/g, "")).not.toContain("\r");

    const unfolded = unfoldIcs(ics);
    const lines = unfolded.split("\r\n").filter(Boolean);

    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines).toContain("VERSION:2.0");
    expect(lines).toContain("PRODID:-//HuddleUp//Meeting Invite//EN");
    expect(lines).toContain("CALSCALE:GREGORIAN");
    expect(lines).toContain("METHOD:REQUEST");
    expect(lines).toContain("BEGIN:VEVENT");
    expect(lines).toContain("UID:meeting-123@huddleup.app");
    expect(lines.some((l) => /^DTSTAMP:\d{8}T\d{6}Z$/.test(l))).toBe(true);
    expect(lines).toContain("DTSTART:20260601T100000Z");
    expect(lines).toContain("DTEND:20260601T110000Z");
    expect(lines).toContain("SUMMARY:Weekly Product Sync");
    expect(lines).toContain(
      "LOCATION:https://huddleup.example.com/room/weekly-sync",
    );
    expect(lines).toContain(
      "URL:https://huddleup.example.com/room/weekly-sync",
    );
    expect(lines).toContain(
      'ORGANIZER;CN="Alice Host":mailto:alice@example.com',
    );
    expect(lines).toContain(
      "ATTENDEE;RSVP=TRUE;PARTSTAT=NEEDS-ACTION:mailto:bob@example.com",
    );
    expect(lines).toContain(
      "ATTENDEE;RSVP=TRUE;PARTSTAT=NEEDS-ACTION:mailto:carol@example.com",
    );
    expect(lines).toContain("STATUS:CONFIRMED");
    expect(lines).toContain("END:VEVENT");
    expect(lines[lines.length - 1]).toBe("END:VCALENDAR");

    const descriptionLine = lines.find((l) => l.startsWith("DESCRIPTION:"));
    expect(descriptionLine).toContain("Review roadmap and sprint goals.");
    expect(descriptionLine).toContain(
      "https://huddleup.example.com/room/weekly-sync",
    );
  });

  it("omits ORGANIZER when organizerEmail is missing and handles missing CN", () => {
    const withoutOrganizer = unfoldIcs(
      generateIcs({
        ...baseInput,
        organizerEmail: null,
        organizerName: null,
      }),
    );
    expect(withoutOrganizer).not.toContain("ORGANIZER");

    const emailOnlyOrganizer = unfoldIcs(
      generateIcs({
        ...baseInput,
        organizerName: "",
      }),
    );
    expect(emailOnlyOrganizer).toContain("ORGANIZER:mailto:alice@example.com");
  });

  it("escapes special RFC 5545 characters and strips CR/LF from single-line fields", () => {
    const ics = generateIcs({
      ...baseInput,
      uid: "id-1\r\nINJECTED:VALUE",
      title: "Q1, Q2; Planning \\ Review\nPart 2",
      description: "Line 1; item, two\\three\r\nLine 2",
      organizerName: 'Bob "The Host"\r\nX-EVIL:1',
    });

    const unfolded = unfoldIcs(ics);
    const lines = unfolded.split("\r\n").filter(Boolean);

    expect(lines).toContain("UID:id-1INJECTED:VALUE");
    expect(lines).toContain(
      "SUMMARY:Q1\\, Q2\\; Planning \\\\ Review\\nPart 2",
    );
    expect(lines).toContain(
      "DESCRIPTION:Line 1\\; item\\, two\\\\three\\nLine 2\\n\\nJoin meeting: https://huddleup.example.com/room/weekly-sync",
    );
    expect(lines).toContain(
      "ORGANIZER;CN=\"Bob 'The Host' X-EVIL:1\":mailto:alice@example.com",
    );
  });

  it("folds lines exceeding 75 UTF-8 octets with CRLF + single space", () => {
    const longTitle =
      "Quarterly Architecture Alignment & Cross-Team Engineering Synchronization 🚀🔥 Meeting";
    const longUrl =
      "https://huddleup.example.com/room/very-long-room-identifier-for-testing-rfc-5545-line-folding-behavior";

    const ics = generateIcs({
      ...baseInput,
      title: longTitle,
      joinUrl: longUrl,
    });

    const rawLines = ics.split("\r\n");
    for (const rawLine of rawLines) {
      expect(Buffer.byteLength(rawLine, "utf8")).toBeLessThanOrEqual(75);
    }

    expect(ics).toContain("\r\n ");
    const unfolded = unfoldIcs(ics);
    expect(unfolded).toContain(`SUMMARY:${longTitle}`);
    expect(unfolded).toContain(`LOCATION:${longUrl}`);
  });

  it("throws on invalid startAt or endAt", () => {
    expect(() =>
      generateIcs({
        ...baseInput,
        startAt: "not-a-date",
      }),
    ).toThrow(/startAt/);
  });

  it("defaults SEQUENCE to 0 and supports METHOD:CANCEL, STATUS:CANCELLED, and custom SEQUENCE", () => {
    const defaultLines = unfoldIcs(generateIcs(baseInput))
      .split("\r\n")
      .filter(Boolean);
    expect(defaultLines).toContain("METHOD:REQUEST");
    expect(defaultLines).toContain("STATUS:CONFIRMED");
    expect(defaultLines).toContain("SEQUENCE:0");

    const cancelLines = unfoldIcs(
      generateIcs({
        ...baseInput,
        method: "CANCEL",
        status: "CANCELLED",
        sequence: 2,
      }),
    )
      .split("\r\n")
      .filter(Boolean);

    expect(cancelLines).toContain("METHOD:CANCEL");
    expect(cancelLines).toContain("STATUS:CANCELLED");
    expect(cancelLines).toContain("SEQUENCE:2");
    expect(cancelLines).not.toContain("METHOD:REQUEST");
    expect(cancelLines).not.toContain("STATUS:CONFIRMED");
  });
});
