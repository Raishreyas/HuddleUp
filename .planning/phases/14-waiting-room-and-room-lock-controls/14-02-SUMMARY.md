---
phase: 14-waiting-room-and-room-lock-controls
plan: 02
subsystem: ui
tags: [react, hooks, lobby, room-lock, waiting-room, vitest]

requires:
  - phase: 14-waiting-room-and-room-lock-controls
    plan: 01
    provides: "PATCH /api/rooms/[id], POST /api/rooms/[id]/admit-all, and 423 Locked response on POST /api/rooms/[id]/join"
provides:
  - "useRoomStatus polling and setters for lobbyEnabled and isLocked"
  - "LobbySidebar Waiting Room toggle, Lock Room toggle, and Admit All button"
  - "MeetingRoom wired handlers and Locked header badge"
  - "Participant lobby page 423 Room Locked UI state"
affects: []

tech-stack:
  added: []
  patterns:
    - "Role=switch accessible toggles in LobbySidebar with pending state guard"
    - "423 Locked status handling in participant lobby page"

key-files:
  created: []
  modified:
    - src/hooks/useRoomStatus.ts
    - src/app/room/[roomId]/lobby/page.tsx
    - src/components/meeting/LobbySidebar.tsx
    - src/components/MeetingRoom.tsx
    - src/__tests__/hooks/useRoomStatus.test.tsx
    - src/__tests__/components/meeting-ui.test.tsx

key-decisions:
  - "Made new LobbySidebar control props optional with safe defaults (lobbyEnabled=true, isLocked=false, controlsPending=false) so existing call sites stay compatible."

patterns-established: []

requirements-completed:
  - ROOM-02
  - ROOM-03

status: complete
completed: 2027-01-02
---

# Phase 14 Plan 02: Waiting Room & Room Lock Controls UI Summary

**Wired Waiting Room toggle, Room Lock toggle, Admit All action, Locked header badge, and 423 Room Locked participant screen across hooks, components, and tests.**

## Accomplishments

- **Task 1 (`useRoomStatus` + `lobby/page.tsx` + hook tests):**
  - Added `lobbyEnabled` (default `true`) and `isLocked` (default `false`) state and setters to `src/hooks/useRoomStatus.ts`, synced from `GET /api/rooms/[id]` polling.
  - Added `"locked"` status handling for HTTP `423` in `src/app/room/[roomId]/lobby/page.tsx` with a dedicated "Room Locked" UI screen.
  - Added unit tests in `src/__tests__/hooks/useRoomStatus.test.tsx` covering defaults, polling updates, and manual setters.
- **Task 2 (`LobbySidebar` + `MeetingRoom` + component tests):**
  - Added Waiting Room (`role="switch"`, `aria-label="Toggle waiting room"`), Lock Room (`role="switch"`, `aria-label="Toggle room lock"`), and `Admit All (N)` controls to `src/components/meeting/LobbySidebar.tsx`.
  - Wired `handleToggleLobbyEnabled` (`PATCH /api/rooms/${roomId}`), `handleToggleRoomLock` (`PATCH /api/rooms/${roomId}`), `handleAdmitAll` (`POST /api/rooms/${roomId}/admit-all`), and the `Locked` header badge in `src/components/MeetingRoom.tsx`.
  - Added `LobbySidebar` tests in `src/__tests__/components/meeting-ui.test.tsx`.
- **Task 3 (Full verification gate):**
  - `npm test`: 17 test files passed, 180 tests passed.
  - `npx tsc --noEmit`: exited 0.
  - `npm run lint`: exited 0 (`No ESLint warnings or errors`).
  - `npm run build`: exited 0 (`prisma generate && next build`).

## Deviations from Plan

None - plan executed exactly as written (no git commits performed per `auto_commit: false`).

## Self-Check: PASSED
