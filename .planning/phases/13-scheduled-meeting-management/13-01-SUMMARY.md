---
phase: 13-scheduled-meeting-management
plan: 01
subsystem: api, calendar, email
tags: [ics, resend, zod, schedule, nextjs-api, vitest]
dependency_graph:
  requires: []
  provides:
    - "RFC 5545 METHOD:REQUEST/CANCEL, STATUS:CONFIRMED/CANCELLED, and SEQUENCE support in generateIcs"
    - "sendMeetingInvites kind ('invite' | 'update' | 'cancel') support"
    - "Shared resolveOrigin(request) helper in src/lib/origin.ts"
    - "Host-authenticated PATCH/DELETE /api/schedule/[id] and POST /api/schedule/[id]/resend"
  affects:
    - src/app/api/schedule/route.ts
tech-stack:
  added: []
  patterns:
    - "Discriminated union host-ownership helper (authorizeScheduleHost) for 401/404/403 API checks"
    - "Prisma $transaction for atomic Schedule + Room updates and deletions"
key-files:
  created:
    - src/lib/origin.ts
    - src/app/api/schedule/[id]/route.ts
    - src/app/api/schedule/[id]/resend/route.ts
    - src/__tests__/api/schedule-manage.test.ts
  modified:
    - src/lib/ics.ts
    - src/lib/email.ts
    - src/app/api/schedule/route.ts
    - src/__tests__/lib/ics.test.ts
    - src/__tests__/lib/email.test.ts
decisions:
  - "Used a discriminated union return ({ ok: true, user, schedule } | { ok: false, error }) in authorizeScheduleHost so TypeScript narrows PATCH/DELETE return types to NextResponse cleanly"
  - "Updated src/app/api/schedule/route.ts to import resolveOrigin from src/lib/origin.ts instead of keeping a duplicate local helper"
status: complete
---

# Phase 13 Plan 01: Scheduled Meeting Management Backend Summary

Implemented RFC 5545 `.ics` update/cancel lifecycle support, Resend email kinds (`invite` / `update` / `cancel`), shared `resolveOrigin`, and host-authenticated `PATCH`/`DELETE /api/schedule/[id]` and `POST /api/schedule/[id]/resend` endpoints with full Vitest coverage.

## Accomplishments

1. **ICS & Email Lifecycle Extensions (`src/lib/ics.ts`, `src/lib/email.ts`)**:
   - Extended `generateIcs` with optional `method` (`"REQUEST" | "CANCEL"`), `status` (`"CONFIRMED" | "CANCELLED"`), and `sequence` (`number`), defaulting to `REQUEST`, `CONFIRMED`, and `0` for backwards compatibility.
   - Extended `sendMeetingInvites` with `kind?: "invite" | "update" | "cancel"` (`"Invitation:"`, `"Updated:"`, and `"Cancelled:"` subjects; omits the Join Meeting CTA on `"cancel"`; sets `method=CANCEL` on cancellation attachments).
   - Added unit tests in `src/__tests__/lib/ics.test.ts` and `src/__tests__/lib/email.test.ts`.

2. **Shared Origin & Schedule Manage Endpoints (`src/lib/origin.ts`, `src/app/api/schedule/[id]/route.ts`)**:
   - Extracted `resolveOrigin` into `src/lib/origin.ts` and reused it in `src/app/api/schedule/route.ts`, `src/app/api/schedule/[id]/route.ts`, and `src/app/api/schedule/[id]/resend/route.ts`.
   - Implemented `PATCH /api/schedule/[id]` with 401/404/403 host ownership enforcement, Zod validation (including `effectiveEnd > effectiveStart`), atomic `db.$transaction` updating `Schedule` and linked `Room`, and `"update"` `.ics` (`SEQUENCE:1`) email dispatch unless `notifyInvitees` is `false`.
   - Implemented `DELETE /api/schedule/[id]` with 401/404/403 checks, atomic `db.$transaction` marking the linked `Room` as `"ended"` and deleting the `Schedule`, and `"cancel"` `.ics` (`METHOD:CANCEL`, `STATUS:CANCELLED`, `SEQUENCE:2`) email dispatch.

3. **Invite Resend Endpoint (`src/app/api/schedule/[id]/resend/route.ts`)**:
   - Implemented `POST /api/schedule/[id]/resend` with 401/404/403 checks, `400` when `inviteeEmails` is empty, and `"invite"` `.ics` (`SEQUENCE:0`) email dispatch returning `{ inviteDelivery }`.
   - Added 17 unit/integration tests in `src/__tests__/api/schedule-manage.test.ts`.

## Verification

- `npx tsc --noEmit`: Passed (0 errors)
- `npx vitest run`: Passed — 16 test files, 156 tests passed (`ics.test.ts` 6, `email.test.ts` 8, `schedule-manage.test.ts` 17, `schedule.test.ts` 16, plus all existing suites)
- `npm run lint`: Passed (`No ESLint warnings or errors`)

## Deviations from Plan

- **[Rule 2 / Code Quality]** Updated `src/app/api/schedule/route.ts` to import `resolveOrigin` from `src/lib/origin.ts` to avoid duplicating the helper.
- **[Rule 1 - TypeScript]** Refactored `authorizeScheduleHost` in `src/app/api/schedule/[id]/route.ts` to return a discriminated union (`ok: true | false`) after `npx tsc --noEmit` flagged `res` as possibly `undefined` in `schedule-manage.test.ts`.
- **Git commits skipped** per `auto_commit: false` in `.planning/config.json`.

## Self-Check: PASSED
