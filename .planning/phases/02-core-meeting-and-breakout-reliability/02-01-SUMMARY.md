---
phase: 02-core-meeting-and-breakout-reliability
plan: 01
subsystem: api
tags: [prisma, nextjs, livekit, chat, breakout]
key-files:
  created:
    - src/app/api/rooms/[id]/end/route.ts
  modified:
    - prisma/schema.prisma
    - src/app/api/rooms/[id]/chat/route.ts
    - src/app/api/rooms/[id]/route.ts
    - src/app/api/breakout/create/route.ts
    - src/app/api/breakout/end/route.ts
decisions:
  - "Converted NEXT_PUBLIC_LIVEKIT_URL wss:// / ws:// scheme to https:// / http:// for RoomServiceClient HTTP data dispatch, wrapped in non-blocking try/catch so DB state transitions succeed even if LiveKit HTTP is unreachable."
status: complete
coverage:
  - deliverable: "Message-to-User relation and sender.name in chat API"
    covered: true
    verification:
      - "npx prisma generate (exit 0)"
      - "npx tsc --noEmit (exit 0)"
  - deliverable: "POST /api/rooms/[id]/end and activeBreakoutSessionId in GET /api/rooms/[id]"
    covered: true
    verification:
      - "npx tsc --noEmit (exit 0)"
  - deliverable: "livekitRoomName in breakout create and server-side sub-room signaling in breakout end"
    covered: true
    verification:
      - "npx tsc --noEmit (exit 0)"
---

# Phase 2 Plan 1: Backend Schema & Meeting/Breakout API Summary

Added `Message.sender` relation to `User`, host-only room termination endpoint, `activeBreakoutSessionId` room polling field, and breakout sub-room signaling.

## Accomplishments

1. **Task 1 (MEET-03):** Added `messages Message[]` on `User` and `sender User @relation(fields: [senderId], references: [clerkId], onDelete: Cascade)` on `Message` in `prisma/schema.prisma`. Updated `GET` and `POST` in `src/app/api/rooms/[id]/chat/route.ts` to include `sender: { select: { name: true } }`.
2. **Task 2 (MEET-04, MEET-05):** Created `src/app/api/rooms/[id]/end/route.ts` (`POST`) to verify `room.hostId === user.clerkId`, set `room.status = "ended"`, mark active breakout sessions `"ended"`, and send a best-effort `room_ended` LiveKit data packet. Updated `src/app/api/rooms/[id]/route.ts` (`GET`) to query active breakouts and return `activeBreakoutSessionId`.
3. **Task 3 (MEET-05):** Updated `src/app/api/breakout/create/route.ts` to include `livekitRoomName` in `tokenMap`. Updated `src/app/api/breakout/end/route.ts` to load the session's `rooms` and dispatch `breakout_ended` reliable data messages to each `breakoutRoom.livekitRoomName` via `RoomServiceClient.sendData` inside per-room `try/catch`.

## Deviations from Plan

None - plan executed as written.

## Verification

- `npx prisma generate` — exited 0 (generated Prisma Client v5.22.0)
- `npx tsc --noEmit` — exited 0

## Self-Check: PASSED
