---
phase: 04-automated-testing-and-verification
plan: 03
subsystem: testing
tags: [vitest, livekit-server-sdk, aws-sdk, zod, api-routes]
dependency_graph:
  requires:
    - 04-01
  provides:
    - breakout-api-tests
    - recording-api-tests
    - schedule-api-tests
  affects:
    - src/__tests__/api/breakout.test.ts
    - src/__tests__/api/recording.test.ts
    - src/__tests__/api/schedule.test.ts
tech-stack:
  added: []
  patterns:
    - "Direct Next.js route handler invocation with vi.hoisted mocks for @/lib/user, @/lib/db, livekit-server-sdk, and @aws-sdk/*"
key-files:
  created:
    - src/__tests__/api/breakout.test.ts
    - src/__tests__/api/recording.test.ts
    - src/__tests__/api/schedule.test.ts
  modified: []
decisions:
  - "Used class-based mocks inside vi.mock factories with vi.hoisted spies so constructor and method calls on AccessToken, RoomServiceClient, EgressClient, S3Client, and GetObjectCommand are strictly typed without any."
status: complete
metrics:
  tasks: 3
  tests: 35
  completed: "2026-12-29"
coverage:
  - deliverable: "Breakout create and end API tests"
    covered: true
    verification:
      - "npx vitest run src/__tests__/api/breakout.test.ts (8/8 pass)"
  - deliverable: "Recording start, roomId-scoped stop, and presigned URL API tests"
    covered: true
    verification:
      - "npx vitest run src/__tests__/api/recording.test.ts (16/16 pass)"
  - deliverable: "Schedule GET and POST Zod validation API tests"
    covered: true
    verification:
      - "npx vitest run src/__tests__/api/schedule.test.ts (11/11 pass)"
---

# Phase 04 Plan 03: Breakout, Recording, and Schedule API Tests Summary

Implemented 35 Vitest unit/integration tests across three suites verifying host authorization, LiveKit sub-room `livekitRoomName` token mapping and `RoomServiceClient.sendData` signaling, `roomId`-scoped recording stop and host-only presigned R2 redirects, and `/api/schedule` Zod validation.

## Accomplishments

1. **Breakout API tests (`src/__tests__/api/breakout.test.ts` — 8 tests):**
   - Verified `POST /api/breakout/create` returns `401` when unauthenticated, `400` on missing fields, `403` for non-hosts, and creates `breakoutSession`, `breakoutRoom` (`${roomId}-breakout-1`), `breakoutAssignment`, and `AccessToken` grants returning `tokenMap` with `livekitRoomName`.
   - Verified `POST /api/breakout/end` returns `401`/`400`/`403` guards, updates session status to `"ended"`, calls `RoomServiceClient.sendData` for each sub-room with `{ type: "breakout_ended", roomId }`, and returns main-room `tokenMap` for admitted participants.

2. **Recording API tests (`src/__tests__/api/recording.test.ts` — 16 tests):**
   - Verified `POST /api/rooms/[id]/recording/start` auth/room/host/active-recording/R2-env guards and `EgressClient.startRoomCompositeEgress` + `db.recording.create` returning `{ recordingId, objectKey }`.
   - Verified `POST /api/rooms/[id]/recording/stop` auth/JSON/Zod/host guards, `roomId` scoping via `db.recording.findFirst({ where: { id: recordingId, roomId } })` (`404` when absent), and `EgressClient.stopEgress` + `endedAt` update.
   - Verified `GET /api/recordings/[recordingId]/url` auth/404/host-only `403` guards, `GetObjectCommand` key stripping, and `307` redirect to the presigned URL from `getSignedUrl`.

3. **Schedule API tests (`src/__tests__/api/schedule.test.ts` — 11 tests):**
   - Verified `GET /api/schedule` `401` guard and `200` upcoming schedule query for `hostId`.
   - Verified `POST /api/schedule` `401`/`400` invalid JSON, Zod rejections for empty `title`, `endAt <= startAt` (equal and earlier), and invalid `inviteeEmails` (array and comma-separated string), plus `201` creation of `room`, host `participant`, and `schedule` with trimmed `inviteeEmails`.

## Verification

- `npx vitest run src/__tests__/api/breakout.test.ts src/__tests__/api/recording.test.ts src/__tests__/api/schedule.test.ts`: **3 files passed, 35 tests passed** (`breakout.test.ts`: 8, `recording.test.ts`: 16, `schedule.test.ts`: 11).
- `npx tsc --noEmit`: **exited 0** (no TypeScript errors).

## Deviations from Plan

None - plan executed as written (no git commits created per `auto_commit: false`).

## Self-Check: PASSED
