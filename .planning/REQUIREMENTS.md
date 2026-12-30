# Requirements — Milestone v1.4: Scheduling Lifecycle, Room Controls, Devices & Polls

## Scheduled Meeting Management (SCHED)

- **SCHED-01:** Extend `src/lib/ics.ts` (`method`, `status`, `sequence`) and `src/lib/email.ts` (`kind: "invite" | "update" | "cancel"`) to support updated and cancelled calendar invites (`METHOD:CANCEL` / `STATUS:CANCELLED`).
- **SCHED-02:** Implement host-authenticated `PATCH /api/schedule/[id]`, `DELETE /api/schedule/[id]` (ends linked `Room` and sends cancellation `.ics` emails), and `POST /api/schedule/[id]/resend` with Zod validation, plus a `ScheduleActions` client component on `src/app/schedule/[id]/page.tsx` and `src/app/dashboard/page.tsx`.
- **SCHED-03:** Add Vitest unit/integration tests covering `.ics` cancellation/update formatting, `/api/schedule/[id]` (`PATCH`/`DELETE`), `/api/schedule/[id]/resend`, and `ScheduleActions` UI.

## Waiting Room & Room Lock Controls (ROOM)

- **ROOM-01:** Add `lobbyEnabled Boolean @default(true)` and `isLocked Boolean @default(false)` to `Room` in `prisma/schema.prisma`, implement host-only `PATCH /api/rooms/[id]` and `POST /api/rooms/[id]/admit-all`, and update `GET /api/rooms/[id]` and `POST /api/rooms/[id]/join` (`423` when locked, auto-admit when `!lobbyEnabled`).
- **ROOM-02:** Update `useRoomStatus.ts`, `LobbySidebar.tsx` (lobby toggle, lock toggle, Admit All button), and `src/app/room/[roomId]/lobby/page.tsx` (`423` locked-room state).
- **ROOM-03:** Add Vitest tests for `PATCH /api/rooms/[id]`, `POST /api/rooms/[id]/admit-all`, `join` lock/auto-admit behavior, and `LobbySidebar` controls.

## Pre-Join Device Preview & In-Meeting Selector (DEV)

- **DEV-01:** Create `src/components/PreJoinPreview.tsx` on `src/app/room/[roomId]/lobby/page.tsx` allowing camera/mic preview, device selection, and initial mute/cam toggles persisted to `sessionStorage` with clean track teardown on unmount.
- **DEV-02:** Apply persisted device preferences in `src/components/MeetingRoom.tsx` (`<LiveKitRoom>`) and add an in-meeting audio/video device selector popover/modal in `src/components/meeting/ControlBar.tsx` using `useMediaDeviceSelect`.
- **DEV-03:** Add Vitest component tests for `PreJoinPreview` and the in-meeting device selector.

## Real-Time Meeting Polls (POLL)

- **POLL-01:** Add `MeetingPoll` types (`src/components/meeting/types.ts`) and LiveKit DataChannel signaling (`poll_created`, `poll_vote`, `poll_closed`, and `poll_sync` for late joiners) in `src/components/MeetingRoom.tsx`.
- **POLL-02:** Create `src/components/meeting/PollsSidebar.tsx` (host poll creation, live vote count/percentage bars, single-vote-per-participant enforcement, host close poll) and add a `Polls` toggle button (`aria-label="Toggle polls"`) to `src/components/meeting/ControlBar.tsx`.
- **POLL-03:** Add Vitest component tests covering `PollsSidebar` creation, voting, live tallying, closing, and `ControlBar` polls toggle.

