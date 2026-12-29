---
phase: 05-scheduled-meeting-email-invites
plan: 02
subsystem: email-invites
tags: [schedule, ics, resend, email, toast, vitest]
dependency_graph:
  requires:
    - src/lib/ics.ts
    - src/lib/email.ts
  provides:
    - src/app/api/schedule/route.ts
    - src/components/ScheduleModal.tsx
  affects:
    - src/__tests__/api/schedule.test.ts
tech-stack:
  added: []
  patterns:
    - Trusted-origin resolution (NEXT_PUBLIC_APP_URL -> x-forwarded-host/host + proto -> request.url origin)
    - Error-resilient invite dispatch returning non-breaking inviteDelivery on 201
key-files:
  created: []
  modified:
    - src/app/api/schedule/route.ts
    - src/components/ScheduleModal.tsx
    - src/__tests__/api/schedule.test.ts
decisions:
  - Passed organizerName (matching SendMeetingInvitesInput in src/lib/email.ts) rather than hostName to sendMeetingInvites.
status: complete
---

# Phase 05 Plan 02: Schedule API Invite Dispatch & Modal Feedback Summary

Wired `.ics` calendar generation and Resend email invite dispatch into `POST /api/schedule`, surfaced `inviteDelivery` status in `ScheduleModal.tsx` toast feedback, expanded `src/__tests__/api/schedule.test.ts`, and passed the full verification gate.

## Accomplishments

- **Schedule API Invite Dispatch (`src/app/api/schedule/route.ts`):**
  - Added `resolveOrigin(request)` preferring `NEXT_PUBLIC_APP_URL`, then `x-forwarded-host`/`host` + `x-forwarded-proto` (defaulting to `http` for `localhost`/`127.0.0.1` and `https` otherwise), then `new URL(request.url).origin`.
  - Generated `.ics` via `generateIcs` and dispatched invites via `sendMeetingInvites` inside a `try/catch` so unexpected failures log to `console.error` and fall back to `{ status: "failed", sentCount: 0, failedEmails: emails }` without failing schedule creation.
  - Returned `201` with `{ ...schedule, inviteDelivery }` preserving all top-level schedule fields.
- **Schedule Modal Toast Feedback (`src/components/ScheduleModal.tsx`):**
  - Updated `handleSubmit` toast description based on `data.inviteDelivery` (`sent`, `partial`, `failed`, `skipped` when invitees were provided, or default when no invitees were provided) while preserving form reset, `router.refresh()`, and `router.push(\`/schedule/${data.id}\`)`.
- **Integration Tests (`src/__tests__/api/schedule.test.ts`):**
  - Mocked `@/lib/email` (`sendMeetingInvites`) and updated existing `201` assertions to expect `inviteDelivery`.
  - Added tests for `NEXT_PUBLIC_APP_URL` `.ics` dispatch, `x-forwarded-host`/`x-forwarded-proto` fallback, `request.url` origin fallback, `"partial"` delivery, and error-resilient `"failed"` fallback when `sendMeetingInvites` throws.

## Verification

- `npx vitest run src/__tests__/api/schedule.test.ts`: **1 test file passed (16 tests passed)**
- `npm test`: **12 test files passed (101 tests passed)**
- `npx tsc --noEmit`: **Passed (exit code 0)**
- `npm run lint`: **Passed (`✔ No ESLint warnings or errors`, exit code 0)**
- `npm run build`: **Passed (`prisma generate && next build`, exit code 0)**

## Deviations from Plan

- **[Rule 1 - Bug] `SendMeetingInvitesInput` property name:** Plan 02 Task 1 text referenced `hostName: user.name`, whereas `src/lib/email.ts` defines `organizerName?: string | null`. Used `organizerName: user.name` to match the implemented interface.

## Self-Check: PASSED

- `src/app/api/schedule/route.ts` updated and verified
- `src/components/ScheduleModal.tsx` updated and verified
- `src/__tests__/api/schedule.test.ts` updated and passing (16/16)
- Full suite (`npm test`), `npx tsc --noEmit`, `npm run lint`, and `npm run build` all exited 0
