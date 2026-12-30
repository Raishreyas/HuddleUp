---
phase: 07-meeting-ux-polish-and-accessibility
plan: 01
subsystem: api
tags: [livekit, prisma, nextjs, vitest, zod]
requires: []
provides:
  - "Host-authenticated POST /api/rooms/[id]/participants/[identity] endpoint for remote mute and remove"
  - "Vitest unit/integration suite for participant controls"
affects:
  - "Phase 07 participant roster UI integration"
tech-stack:
  added: []
  patterns:
    - "Host-gated LiveKit RoomServiceClient moderation with Prisma participant status sync"
    - "vi.hoisted() module mocking for Next.js App Router API routes"
key-files:
  created:
    - src/app/api/rooms/[id]/participants/[identity]/route.ts
    - src/__tests__/api/participant-controls.test.ts
  modified: []
decisions:
  - "Convert wss:// and ws:// LiveKit URLs to https:// and http:// before instantiating RoomServiceClient, matching existing end-room route"
  - "Reject host self-removal with 400 Bad Request before invoking LiveKit or Prisma"
status: complete
completed: 2026-12-29
---

# Phase 07 Plan 01: Host Participant Control API Summary

Implemented the host-only `POST /api/rooms/[id]/participants/[identity]` endpoint supporting remote audio muting and participant removal via LiveKit `RoomServiceClient` and Prisma, backed by 7 Vitest unit/integration tests.

## Accomplishments

- Created `src/app/api/rooms/[id]/participants/[identity]/route.ts` with `export const dynamic = "force-dynamic"`:
  - Authenticates caller via `syncUser()` (401 when null).
  - Safely parses JSON and validates `{ action: "mute" | "remove" }` with Zod (400 on invalid JSON/schema).
  - Verifies room existence (404) and `room.hostId === user.clerkId` (403).
  - Blocks host self-removal (400).
  - On `"mute"`, queries `roomService.getParticipant` and calls `mutePublishedTrack` only for unmuted `TrackType.AUDIO` tracks, returning `{ status: "muted", mutedTracks }`.
  - On `"remove"`, calls `roomService.removeParticipant` and updates Prisma `participant` rows (`status: "denied"`, `leftAt: new Date()`), returning `{ status: "removed" }`.
- Created `src/__tests__/api/participant-controls.test.ts` covering all 7 auth, validation, host-check, self-removal, mute filtering, and remove persistence cases.

## Verification

- `npx vitest run src/__tests__/api/participant-controls.test.ts`: 7/7 tests passed.
- `npx tsc --noEmit`: exited 0.
- `npm run lint`: passed with no ESLint warnings or errors.

## Deviations from Plan

None - plan executed as written (no git commits created per `auto_commit: false`).

## Self-Check: PASSED
