# Roadmap

## Completed Milestones

- [x] **v1.3 — Clerk v6, Recording Management & Live Engagement** (3 phases, 5 plans, 9/9 requirements) — [Archived Roadmap](milestones/v1.3-ROADMAP.md) · [Requirements](milestones/v1.3-REQUIREMENTS.md) · [Audit](v1.3-MILESTONE-AUDIT.md)
- [x] **v1.2 — E2E Quality, UX Polish & Platform Upgrade** (3 phases, 5 plans, 9/9 requirements) — [Archived Roadmap](milestones/v1.2-ROADMAP.md) · [Requirements](milestones/v1.2-REQUIREMENTS.md) · [Audit](v1.2-MILESTONE-AUDIT.md)
- [x] **v1.1 — Production Automation & Reliability** (2 phases, 3 plans, 6/6 requirements) — [Archived Roadmap](milestones/v1.1-ROADMAP.md) · [Requirements](milestones/v1.1-REQUIREMENTS.md) · [Audit](v1.1-MILESTONE-AUDIT.md)
- [x] **v1.0 — Core Stabilization & Hardening** (4 phases, 12 plans, 18/18 requirements) — [Archived Roadmap](milestones/v1.0-ROADMAP.md) · [Requirements](milestones/v1.0-REQUIREMENTS.md) · [Audit](v1.0-MILESTONE-AUDIT.md)

---

# Milestone v1.4: Scheduling Lifecycle, Room Controls, Devices & Polls

## Phase 13: Scheduled Meeting Management
**Goal:** Enable hosts to edit, cancel (with `METHOD:CANCEL` `.ics` emails), and resend invitations for scheduled meetings.
- **Requirements:** `SCHED-01`, `SCHED-02`, `SCHED-03`
- **Key Targets:** `src/lib/ics.ts`, `src/lib/email.ts`, `src/app/api/schedule/[id]/route.ts`, `src/app/api/schedule/[id]/resend/route.ts`, `src/components/ScheduleActions.tsx`, `src/app/schedule/[id]/page.tsx`, `src/app/dashboard/page.tsx`

## Phase 14: Waiting Room & Room Lock Controls
**Goal:** Allow hosts to toggle lobby requirement, lock/unlock rooms, and admit all waiting participants in one click.
- **Requirements:** `ROOM-01`, `ROOM-02`, `ROOM-03`
- **Key Targets:** `prisma/schema.prisma`, `src/app/api/rooms/[id]/route.ts`, `src/app/api/rooms/[id]/join/route.ts`, `src/app/api/rooms/[id]/admit-all/route.ts`, `src/hooks/useRoomStatus.ts`, `src/components/meeting/LobbySidebar.tsx`, `src/app/room/[roomId]/lobby/page.tsx`

## Phase 15: Pre-Join Device Preview & In-Meeting Selector
**Goal:** Provide camera/mic preview on the lobby page and in-meeting audio/video device switching in `ControlBar`.
- **Requirements:** `DEV-01`, `DEV-02`, `DEV-03`
- **Key Targets:** `src/components/PreJoinPreview.tsx`, `src/app/room/[roomId]/lobby/page.tsx`, `src/components/MeetingRoom.tsx`, `src/components/meeting/ControlBar.tsx`

## Phase 16: Real-Time Meeting Polls
**Goal:** Add live DataChannel polls with host creation, single-vote tallying, and poll closing in `PollsSidebar`.
- **Requirements:** `POLL-01`, `POLL-02`, `POLL-03`
- **Key Targets:** `src/components/meeting/types.ts`, `src/components/meeting/PollsSidebar.tsx`, `src/components/meeting/ControlBar.tsx`, `src/components/MeetingRoom.tsx`
