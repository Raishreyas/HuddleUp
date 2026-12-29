# Codebase Concerns

**Analysis Date:** 2026-12-29

## Tech Debt

**Monolithic Meeting Room Component:**
- Issue: All LiveKit room connection logic, media controls, screen-share layout, participant grid, chat sidebar, lobby queue, breakout room management, broadcast modal, and recording controls live in a single 1,224-line client component.
- Files: `src/components/MeetingRoom.tsx` (lines 1-1224)
- Impact: High coupling between unrelated features, difficult debugging, and re-render cascades across the entire meeting UI on state changes (e.g., chat input, polling intervals).
- Fix approach: Split into focused subcomponents and hooks (`useLobbyPolling`, `useRoomStatusPolling`, `ChatSidebar`, `LobbySidebar`, `BreakoutModal`, `MeetingControls`, `VideoGrid`).

**Suppressed TypeScript & ESLint Build Checks:**
- Issue: Next.js config disables typechecking and linting during production builds (`ignoreBuildErrors: true`, `ignoreDuringBuilds: true`), allowing broken code to compile and deploy silently.
- Files: `next.config.mjs` (lines 3-8)
- Impact: `npx tsc --noEmit` currently fails with 9 type errors across `src/app/schedule/[id]/page.tsx`, `src/components/MeetingRoom.tsx`, and `src/app/api/rooms/[id]/recording/start/route.ts`, including missing imports and invalid SDK property access.
- Fix approach: Remove `ignoreBuildErrors` and `ignoreDuringBuilds` from `next.config.mjs` and resolve all TypeScript and ESLint errors.

**Stale Project Task Tracker:**
- Issue: `task.md` still marks Steps 6-17 as incomplete (`[ ]`), even though UI components, dashboard, lobby, meeting room, breakout routes, scheduling, and recording routes have been implemented.
- Files: `task.md` (lines 8-19)
- Impact: Misleading project status for contributors and planning tools.
- Fix approach: Reconcile `task.md` against actual implementation state or archive it into `.planning/`.

**Hardcoded/Placeholder Fallbacks & Unused Dependencies:**
- Issue: `@aws-sdk/client-s3` is declared in `package.json` but unused anywhere in `src/`; `src/app/schedule/[id]/page.tsx` defines a local `Badge` fallback helper instead of importing `src/components/ui/badge.tsx` and uses a relative `joinUrl` (`/room/${schedule.roomId}`) with a comment noting production should resolve the host header.
- Files: `package.json` (line 14), `src/app/schedule/[id]/page.tsx` (lines 32-34, 132-138)
- Impact: Unused package bloat and broken copy-paste meeting URLs when shared externally.
- Fix approach: Remove `@aws-sdk/client-s3` or use it to generate presigned R2 playback URLs; construct absolute join URLs using `NEXT_PUBLIC_APP_URL` or request headers, and import `Badge` from `@/components/ui/badge`.

## Known Bugs

**`localParticipant.room` Is `undefined` (Breaks Chat, Breakouts, Broadcasts, and Leave):**
- Issue: `MeetingLayout` accesses `const room = localParticipant?.room;` (`src/components/MeetingRoom.tsx:219`), which does not exist on LiveKit's `LocalParticipant` type (`tsc` error `TS2339`). Because `room` is always `undefined`:
  - `RoomEvent.DataReceived` listener never attaches (`src/components/MeetingRoom.tsx:307`).
  - `handleSendMessage` exits early at `if (!chatInput.trim() || !room) return;` (`src/components/MeetingRoom.tsx:450`), preventing chat sending and DB persistence.
  - `handleBroadcastMessage` exits early at `if (!broadcastMessage.trim() || !room) return;` (`src/components/MeetingRoom.tsx:614`).
  - `handleStartBreakout` (`src/components/MeetingRoom.tsx:553`), `handleEndBreakout` (`src/components/MeetingRoom.tsx:599`), and `handleLeaveMeeting` (`src/components/MeetingRoom.tsx:698`) call `room?.localParticipant.publishData(...)` and `room?.disconnect()` as no-ops.
- Files: `src/components/MeetingRoom.tsx` (lines 219, 307, 450, 553, 599, 614, 698)
- Trigger: Any user attempting to send chat, start/end breakouts, broadcast, or disconnect.
- Workaround: None; replace `localParticipant?.room` with `useRoomContext()` from `@livekit/components-react`.

**Missing `Button` Import Causes Runtime Crash on Schedule Details Page:**
- Issue: `<Button>` is rendered in JSX without being imported (`tsc` error `TS2304: Cannot find name 'Button'`).
- Files: `src/app/schedule/[id]/page.tsx` (lines 1-9, 119-123)
- Trigger: Navigating to `/schedule/[id]` when `schedule.roomId` is non-null.
- Workaround: Import `Button` from `@/components/ui/button`.

**Host Cannot End Meeting for Everyone:**
- Issue: `handleLeaveMeeting` sends `POST /api/rooms/${roomId}/admit/host` with `{ action: "end_room" }` and silently catches errors (`catch (e) {}`). However, `/api/rooms/[id]/admit/[userId]` only handles `action === "deny" ? "denied" : "admitted"`, looks up a participant with `userId: "host"` (returning 404), and never sets `room.status = "ended"`.
- Files: `src/components/MeetingRoom.tsx` (lines 686-698), `src/app/api/rooms/[id]/admit/[userId]/route.ts` (lines 44-75)
- Trigger: Host clicks Leave and confirms "Do you want to end this meeting for everyone?".
- Workaround: Add a dedicated `POST /api/rooms/[id]/end` endpoint (or handle `end_room` in `PATCH /api/rooms/[id]`) that verifies `room.hostId === user.clerkId` and updates `room.status = "ended"`.

**Breakout Room Token & Reconnection Flow Is Broken:**
- Issue: Multiple compounding defects prevent breakout rooms from working:
  1. `handleStartBreakout` (`src/components/MeetingRoom.tsx:546-548`) sets `livekitRoomName: target.roomName` (display name e.g. `"Breakout Room 1"`), whereas `src/app/api/breakout/create/route.ts:48` creates the LiveKit room with `${roomId}-breakout-${i + 1}`.
  2. The participant's `breakout_started` handler (`src/components/MeetingRoom.tsx:339-346`) ignores `data.token` and calls `fetchNewToken(data.livekitRoomName || data.roomName)`, which posts to `/api/livekit/token`. That route (`src/app/api/livekit/token/route.ts:25-39`) queries `db.room.findUnique({ where: { id: roomId } })`, which 404s for breakout rooms and redirects the user to `/dashboard`.
  3. Calling `room.disconnect()` triggers `LiveKitRoom`'s `onDisconnected` handler (`src/components/MeetingRoom.tsx:107-113`), immediately redirecting the user to `/dashboard`.
  4. `handleEndBreakout` (`src/components/MeetingRoom.tsx:591-602`) publishes `breakout_ended` on the main room's data channel, which participants who moved to breakout sub-rooms cannot receive.
- Files: `src/components/MeetingRoom.tsx` (lines 107-113, 339-360, 540-605), `src/app/api/breakout/create/route.ts` (lines 48-100), `src/app/api/livekit/token/route.ts` (lines 25-39)
- Trigger: Host starts or ends a breakout session.
- Workaround: Pass the pre-signed `data.token` directly into `setToken(data.token)` without triggering `/dashboard` redirect on intentional room switches, and poll `BreakoutSession.status` (or use server-side LiveKit room data messages) to return participants to the main room.

**Chat History Loses Sender Names:**
- Issue: `fetchChatHistory` maps all non-self messages to `"Participant"` because `GET /api/rooms/[id]/chat` does not include sender names and `Message` in `prisma/schema.prisma` has no relation to `User`.
- Files: `src/components/MeetingRoom.tsx` (lines 228-235), `src/app/api/rooms/[id]/chat/route.ts` (lines 54-57), `prisma/schema.prisma` (lines 102-110)
- Trigger: Any user joins a room with existing chat history.
- Workaround: Add a `User` relation on `Message.senderId` (referencing `User.clerkId`) and include `sender: { select: { name: true } }` in `GET /api/rooms/[id]/chat`.

**`VideoTrack` Receives Placeholder TrackReferences Without Guard:**
- Issue: `useTracks([{ source: Track.Source.Camera, withPlaceholder: true }])` returns `TrackReferenceOrPlaceholder` items where `publication` may be `undefined`, which is passed directly to `<VideoTrack trackRef={...} />` (`tsc` error `TS2322` at 5 locations).
- Files: `src/components/MeetingRoom.tsx` (lines 155, 756, 770, 791, 806, 823)
- Trigger: Participant joins with camera off / unpublished track.
- Workaround: Use `isTrackReference(track)` from `@livekit/components-react` before rendering `<VideoTrack />`, and render an avatar/initials fallback when no track is published.

**Egress S3Upload Type Mismatch & Unscoped Recording Stop:**
- Issue: `startRoomCompositeEgress` passes a plain object to `output.value` instead of an `S3Upload` instance (`tsc` error `TS2769`), and `POST /api/rooms/[id]/recording/stop` updates `db.recording.update({ where: { id: recordingId } })` without verifying `recording.roomId === roomId`.
- Files: `src/app/api/rooms/[id]/recording/start/route.ts` (lines 72-91), `src/app/api/rooms/[id]/recording/stop/route.ts` (lines 53-58)
- Trigger: Starting or stopping a recording.
- Workaround: Construct `new S3Upload({ ... })` from `livekit-server-sdk` (or `EncodedFileOutput`) and scope `db.recording.update` with `roomId`.

## Security Considerations

**Unauthenticated/Unauthorized Room & Participant PII Exposure (`GET /api/rooms/[id]`):**
- Risk: Any signed-in Clerk user who knows or guesses a `roomId` can fetch room metadata, `hostId`, and full `admitted` / `waiting` participant lists including `user: true` (exposing `email`, `clerkId`, `name`, `avatarUrl`).
- Files: `src/app/api/rooms/[id]/route.ts` (lines 17-62)
- Current mitigation: Only checks `syncUser()` (authenticated Clerk session), not room membership.
- Recommendations: Restrict `admitted` and `waiting` participant details (and strip `email`/`user` PII) unless the requester is `room.hostId === user.clerkId`, and return only `currentUserStatus` and basic room status to non-host callers.

**Missing Room Membership Check on Chat API (`GET` & `POST /api/rooms/[id]/chat`):**
- Risk: Any authenticated user can read all chat messages or inject messages into any room without being a participant or admitted to that room.
- Files: `src/app/api/rooms/[id]/chat/route.ts` (lines 16-63)
- Current mitigation: Checks `syncUser()` only.
- Recommendations: Verify that the caller has an `admitted` `Participant` record for `roomId` (or is `room.hostId`) before allowing `GET` or `POST`.

**Denied Users Can Self-Reset to Waiting & Join Ended Rooms (`POST /api/rooms/[id]/join`):**
- Risk: If a host denies a user (`status: "denied"`), calling `POST /api/rooms/[id]/join` again immediately resets their status back to `"waiting"` (`lines 43-49`), enabling lobby spam. Additionally, `join` does not check `room.status === "ended"`, allowing participants to enter the lobby of ended rooms.
- Files: `src/app/api/rooms/[id]/join/route.ts` (lines 20-50)
- Current mitigation: None.
- Recommendations: Reject joins when `room.status === "ended"` (return 410/403) and block or rate-limit re-requests when `participant.status === "denied"`.

**Private R2 S3 Endpoint Exposed as Recording Playback URL:**
- Risk: `r2Url` is stored as `https://${r2Bucket}.${r2AccountId}.r2.cloudflarestorage.com/${filename}` and linked directly in `src/app/dashboard/page.tsx:222`. R2 S3 API endpoints require SigV4 authentication (returning 403 to browsers); if the bucket were made public to compensate, all recordings would be unauthenticated.
- Files: `src/app/api/rooms/[id]/recording/start/route.ts` (line 70), `src/app/dashboard/page.tsx` (lines 220-229)
- Current mitigation: None.
- Recommendations: Store only the R2 object key (`filename`) in `Recording` and generate short-lived presigned GET URLs on demand via `@aws-sdk/client-s3` after verifying `room.hostId === user.clerkId`.

**Missing Input Validation & Date Bounds on Scheduling & Rooms:**
- Risk: `POST /api/schedule` does not validate that `startAt` / `endAt` are valid dates, `endAt > startAt`, or that `inviteeEmails` are valid email addresses; `POST /api/rooms` does not validate or length-limit `body.name`.
- Files: `src/app/api/schedule/route.ts` (lines 48-96), `src/app/api/rooms/route.ts` (lines 20-23)
- Current mitigation: Basic truthiness checks only (`!title || !startAt || !endAt`).
- Recommendations: Validate request payloads with Zod across all API routes.

## Performance Bottlenecks

**Duplicate Polling Intervals on `/api/rooms/[id]`:**
- Problem: `MeetingLayout` runs two separate `setInterval` loops hitting `GET /api/rooms/${roomId}` — `pollLobby` every 4 seconds (for hosts) and `pollStatus` every 5 seconds (for all participants). Every poll executes a Prisma query with `include: { participants: { include: { user: true } }, recordings: { where: { endedAt: null } } }`.
- Files: `src/components/MeetingRoom.tsx` (lines 242-303), `src/app/api/rooms/[id]/route.ts` (lines 17-31)
- Cause: Separate `useEffect` hooks for lobby and room status instead of a single consolidated poll or push mechanism.
- Improvement path: Consolidate into a single polling hook (or use LiveKit DataChannel / webhooks for status/lobby events) and select only needed columns.

**Repeated `syncUser()` Database Lookups on Every Request:**
- Problem: Every API route and Server Component calls `syncUser()` (`src/lib/user.ts:4-30`), which invokes Clerk's `currentUser()` (network/session fetch) and `db.user.findUnique`.
- Files: `src/lib/user.ts` (lines 4-30)
- Cause: User synchronization is performed inline on every request rather than via Clerk webhooks or lightweight `auth().userId` checks.
- Improvement path: Use `auth().userId` for routine authorization checks and sync user profile via Clerk `user.created`/`user.updated` webhooks or a cached helper.

## Fragile Areas

**Client-Side `MeetingRoom` State & Effect Dependencies:**
- Files: `src/components/MeetingRoom.tsx` (lines 219-374)
- Why fragile: `useEffect` hooks omit dependencies (`fetchToken`, `router`, `toast`, `userId`, `userName`) and mutate `messages`, `isBreakoutActive`, and `unreadCount` across async callbacks. `room.on(RoomEvent.DataReceived, ...)` re-subscribes whenever `chatOpen` toggles (`line 373`).
- Safe modification: Extract custom hooks with stable callbacks/refs (`useRef` for `chatOpen`) before modifying any real-time signaling logic.
- Test coverage: Zero automated tests.

**Database Schema Missing Uniqueness & Foreign Keys:**
- Files: `prisma/schema.prisma` (lines 49-61, 102-110)
- Why fragile: `Participant` has no `@@unique([roomId, userId])` constraint, so concurrent `POST /api/rooms/[id]/join` requests can create duplicate `Participant` rows for the same user in the same room. `Message.senderId` has no foreign key relation to `User`.
- Safe modification: Add `@@unique([roomId, userId])` and use `upsert` in `/api/rooms/[id]/join`.
- Test coverage: Zero automated tests.

## Scaling Limits

**Lobby & Status Polling Under Concurrent Rooms:**
- Current capacity: Each connected participant polls `/api/rooms/[id]` every 5s (plus 4s for host, plus 3s per user in `/room/[roomId]/lobby`).
- Limit: At ~100 concurrent users across rooms, polling generates ~25+ DB-backed serverless invocations/sec with full participant+user joins.
- Scaling path: Replace polling with Server-Sent Events (SSE), LiveKit webhooks, or LiveKit DataChannel notifications.

**Sequential LiveKit Token Generation in Breakout Endpoints:**
- Current capacity: `POST /api/breakout/create` (`src/app/api/breakout/create/route.ts:59-101`) executes sequential `await db.participant.findFirst` and `await db.breakoutAssignment.create` inside nested `for` loops.
- Limit: Large meetings (50+ participants) will experience slow breakout creation and risk serverless function timeouts.
- Scaling path: Batch participant lookups with `findMany({ where: { roomId, userId: { in: allClerkIds } } })` and use `createMany` / `Promise.all` inside a Prisma transaction.

## Dependencies at Risk

**`next` 14.2.35 & `eslint` 8:**
- Risk: `eslint` v8 is end-of-life; Next.js 14.2.x is an older major release.
- Impact: Missing security/bug fixes over time and eventual ecosystem incompatibility with newer React/LiveKit packages.
- Migration plan: Plan upgrade to Next.js 15+ and ESLint 9 flat config once build checks are re-enabled.

**`@base-ui/react` & `shadcn` v4 in Dependencies:**
- Risk: `@base-ui/react` (`package.json:15`) and `shadcn` (`package.json:30`) are listed in runtime `dependencies` alongside `@radix-ui/react-*` primitives.
- Impact: Unnecessary bundle/install weight (`shadcn` is a CLI dev tool, not a runtime dependency).
- Migration plan: Remove unused `@base-ui/react` and move/remove `shadcn` from `dependencies`.

## Missing Critical Features

**Email Invitations for Scheduled Meetings:**
- Problem: `ScheduleModal` (`src/components/ScheduleModal.tsx`) collects `inviteeEmails` and `POST /api/schedule` stores them in `Schedule.inviteeEmails`, but no email service is integrated to actually send invites or calendar `.ics` files.
- Blocks: Invited guests have no automatic notification or meeting link unless the host manually copies and sends the URL.

**No Room End / Cleanup Endpoint or LiveKit Webhook Integration:**
- Problem: There is no endpoint to end a meeting (`room.status = "ended"`), no `Participant.leftAt` tracking, and no LiveKit webhook handler to reconcile room/recording state if a host closes their browser tab or an egress fails.
- Blocks: `Past Meetings` tab on `src/app/dashboard/page.tsx` remains empty because rooms never transition to `ended`, and failed/aborted recordings remain stuck with `endedAt: null`.

## Test Coverage Gaps

**Zero Automated Tests Across Entire Codebase:**
- What's not tested: All 10 API routes (`src/app/api/**`), auth/middleware (`src/middleware.ts`), user sync (`src/lib/user.ts`), lobby/room pages, and `MeetingRoom.tsx` real-time flows. No test runner (`vitest`, `jest`, `playwright`) is installed in `package.json`.
- Files: `package.json`, `src/app/api/**`, `src/components/MeetingRoom.tsx`
- Risk: Critical regressions (such as `localParticipant.room` being `undefined`, missing `Button` import, and broken breakout routing) go undetected until manual runtime testing.
- Priority: High

---

*Concerns audit: 2026-12-29*
