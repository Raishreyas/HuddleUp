---
phase: 06-livekit-webhooks-and-reconciliation
plan: 01
subsystem: api
tags: [livekit, webhooks, clerk, prisma, vitest]
requires:
  - phase: 02-rooms-and-livekit-video
    provides: LiveKit token identity mapping (`user.clerkId`) and Room/Participant models
  - phase: 04-breakout-rooms-and-recordings
    provides: BreakoutSession and Recording models
provides:
  - Public Clerk middleware exemption for `/api/webhooks/livekit`
  - Signed `POST /api/webhooks/livekit` webhook handler using `WebhookReceiver`
  - Idempotent reconciliation for `room_finished`, `participant_left`, and `egress_ended`
  - Vitest test suite `src/__tests__/api/livekit-webhook.test.ts`
affects: []
tech-stack:
  added: []
  patterns:
    - Raw request text signature verification with `WebhookReceiver.receive(rawBody, authHeader)`
    - Idempotent `updateMany` reconciliation guards (`status: { not: "ended" }`, `endedAt: null`)
key-files:
  created:
    - src/app/api/webhooks/livekit/route.ts
    - src/__tests__/api/livekit-webhook.test.ts
  modified:
    - src/middleware.ts
decisions:
  - Looked up `db.room.findUnique` before updating on `room_finished` so breakout sub-rooms (`${roomId}-breakout-N`) are ignored safely.
  - Used `updateMany` for `participant_left` and `egress_ended` (`endedAt: null`) to avoid P2025 errors and keep webhook retries idempotent.
metrics:
  completed: 2026-12-29
  tasks: 3
status: complete
coverage:
  - deliverable: "Public Clerk middleware route for /api/webhooks/livekit"
    covered: true
    verification:
      - "npx tsc --noEmit: pass"
      - "npm run build: pass"
  - deliverable: "Signed POST /api/webhooks/livekit handler and idempotent DB reconciliation"
    covered: true
    verification:
      - "npm test -- src/__tests__/api/livekit-webhook.test.ts: pass (8/8)"
      - "npm test: pass (13 files, 109 tests)"
      - "npm run lint: pass"
      - "npm run build: pass"
---

# Phase 06 Plan 01: LiveKit Webhooks & Reconciliation Summary

Implemented signed LiveKit webhook ingestion (`POST /api/webhooks/livekit`) with public Clerk middleware routing and idempotent Prisma reconciliation for `room_finished`, `participant_left`, and `egress_ended` events.

## Accomplishments

- **Task 1:** Added `"/api/webhooks/livekit"` to `isPublicRoute` in `src/middleware.ts` while keeping all other `/api/*` routes protected by `auth().protect()`, and created `src/app/api/webhooks/livekit/route.ts` with `WebhookReceiver` verification on raw `request.text()` and safe `room_finished` reconciliation.
- **Task 2:** Added idempotent `participant_left` (`db.participant.updateMany` scoped by `{ roomId, userId }`) and `egress_ended` (`db.recording.updateMany` scoped by `{ id: egressId, endedAt: null }`) handling, plus `200 { received: true }` for unknown/ignored events.
- **Task 3:** Created `src/__tests__/api/livekit-webhook.test.ts` (8 tests covering missing credentials, missing/invalid auth, `room_finished` main vs. breakout sub-room, `participant_left`, `egress_ended`, and unknown events) and ran the full verification gate.

## Verification

- `npm test`: 13 test files passed, 109 tests passed (including 8/8 in `src/__tests__/api/livekit-webhook.test.ts`)
- `npx tsc --noEmit`: passed (0 errors)
- `npm run lint`: passed (`✔ No ESLint warnings or errors`)
- `npm run build`: passed (`prisma generate && next build`, `/api/webhooks/livekit` built as dynamic route)

## Deviations from Plan

None - plan executed exactly as written. (`auto_commit: false` respected; no git commits created.)

## Self-Check: PASSED

- `src/middleware.ts` updated
- `src/app/api/webhooks/livekit/route.ts` created
- `src/__tests__/api/livekit-webhook.test.ts` created
- All verification gates passed
