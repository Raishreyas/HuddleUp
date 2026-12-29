# Phase 5: Scheduled Meeting Email Invites & Calendar Attachments — Context

**Gathered:** 2026-12-29
**Status:** Ready for planning

## Phase Boundary

- **In scope (`MAIL-01`, `MAIL-02`, `MAIL-03`):**
  - Install `resend` npm package.
  - Create RFC 5545 `.ics` calendar generator (`src/lib/ics.ts`) with `VCALENDAR`/`VEVENT`, `UID`, `DTSTAMP`, `DTSTART`, `DTEND`, `SUMMARY`, `DESCRIPTION`, `LOCATION` (join URL), `ORGANIZER`, and `ATTENDEE` lines (properly escaped/folded).
  - Create Resend email helper (`src/lib/email.ts`) with graceful no-op/warning fallback when `RESEND_API_KEY` is unconfigured.
  - Update `POST /api/schedule` (`src/app/api/schedule/route.ts`) to build the absolute join URL (`NEXT_PUBLIC_APP_URL` or request `headers()`/`request.url` origin), generate the `.ics` attachment, and dispatch invite emails to `inviteeEmails` without failing schedule creation if delivery is skipped or partially fails.
  - Return a non-breaking `inviteDelivery` summary on `POST /api/schedule` and surface it in `src/components/ScheduleModal.tsx` toast feedback.
  - Add Vitest unit and integration tests for `.ics` formatting, `email.ts` fallback/sending, and `POST /api/schedule` invite dispatch.
- **Out of scope (deferred to Phase 6):**
  - LiveKit webhook handler and lifecycle reconciliation (`HOOK-01..03`).

## Locked Decisions

1. **Resend Client:**
   - Install and use the official `resend` npm package in `src/lib/email.ts`.
2. **Sender Address Configuration:**
   - Read `process.env.RESEND_FROM_EMAIL` with fallback `"HuddleUp <onboarding@resend.dev>"`.
   - When `process.env.RESEND_API_KEY` is missing/empty, log a warning and return `{ status: "skipped", sentCount: 0, failedEmails: [] }` without throwing.
3. **Delivery Reporting & Non-Breaking Response:**
   - Keep all top-level `schedule` fields (`id`, `roomId`, `title`, `startAt`, `endAt`, `inviteeEmails`, etc.) on the `201` response from `POST /api/schedule`, and attach `inviteDelivery: { status: "sent" | "skipped" | "partial" | "failed", sentCount: number, failedEmails: string[] }`.
   - Update `src/components/ScheduleModal.tsx` toast description to reflect `inviteDelivery` status (e.g., invites sent vs skipped/unconfigured vs partial failure) while still redirecting to `/schedule/${data.id}`.

