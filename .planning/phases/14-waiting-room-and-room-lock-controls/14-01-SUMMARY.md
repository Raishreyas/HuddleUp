---
phase: 14-waiting-room-and-room-lock-controls
plan: 01
subsystem: api
tags: [prisma, nextjs, vitest, zod, waiting-room, room-lock]
requires: []
provides:
  - Room.lobbyEnabled and Room.isLocked schema fields
  - GET and PATCH /api/rooms/[id] with lobbyEnabled/isLocked
  - POST /api/rooms/[id]/join lock enforcement (423) and lobbyEnabled auto-admit
  - POST /api/rooms/[id]/admit-all bulk admit endpoint
affects: [phase-14-ui]
tech-stack:
  added: []
  patterns: [host-only PATCH with Zod refinement, 423 Locked status on join]
key-files:
  created:
    - src/app/api/rooms/[id]/admit-all/route.ts
  modified:
    - prisma/schema.prisma
    - src/app/api/rooms/[id]/route.ts
    - src/app/api/rooms/[id]/join/route.ts
    - src/__tests__/api/rooms.test.ts
    - src/__tests__/api/room-lifecycle.test.ts
decisions:
  - "PATCH /api/rooms/[id] requires at least one of lobbyEnabled or isLocked via Zod refine, returning 400 on empty payload."
  - "POST /api/rooms/[id]/join checks denied (403) before locked (423) and allows already-admitted participants or the host when locked."
status: complete
coverage:
  - deliverable: "Room schema lobbyEnabled & isLocked fields"
    covered: true
    verification:
      - command: "npx prisma generate"
        result: pass
  - deliverable: "GET/PATCH /api/rooms/[id]"
    covered: true
    verification:
      - command: "npx vitest run src/__tests__/api/rooms.test.ts"
        result: pass
  - deliverable: "POST /api/rooms/[id]/join lock & auto-admit + POST /api/rooms/[id]/admit-all"
    covered: true
    verification:
      - command: "npx vitest run src/__tests__/api/room-lifecycle.test.ts"
        result: pass
---

# Phase 14 Plan 01: Waiting Room & Room Lock Controls Backend Summary

Added `lobbyEnabled` (default `true`) and `isLocked` (default `false`) to Prisma `Room`, exposed and updated them via `GET`/`PATCH /api/rooms/[id]`, enforced lock/auto-admit in `POST /api/rooms/[id]/join`, and added host-only bulk admission at `POST /api/rooms/[id]/admit-all`.

## Accomplishments
- **Task 1:** Added `lobbyEnabled` and `isLocked` to `Room` in `prisma/schema.prisma` and regenerated `@prisma/client`; updated `GET /api/rooms/[id]` to return both flags for host and non-host callers; added host-only `PATCH /api/rooms/[id]` with Zod validation; updated and added tests in `src/__tests__/api/rooms.test.ts`.
- **Task 2:** Updated `POST /api/rooms/[id]/join` to return `423` when `room.isLocked` is true for non-admitted non-hosts and auto-admit non-denied non-hosts when `room.lobbyEnabled` is false (activating `"waiting"` rooms); created `POST /api/rooms/[id]/admit-all` for host-only bulk admission of waiting participants; added tests in `src/__tests__/api/room-lifecycle.test.ts`.

## Deviations from Plan

None - plan executed as written.

## Verification

- `npx prisma generate`: passed (`Prisma Client (v5.22.0)` generated)
- `npx vitest run src/__tests__/api/rooms.test.ts src/__tests__/api/room-lifecycle.test.ts`: 2 test files passed, 36 tests passed (`rooms.test.ts`: 17, `room-lifecycle.test.ts`: 19)
- `npx tsc --noEmit`: passed (0 errors)
- `npm run lint`: passed (`No ESLint warnings or errors`)

## Self-Check: PASSED
