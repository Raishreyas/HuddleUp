# Phase 1: Build & Type Safety Baseline — Context

**Gathered:** 2026-12-29
**Status:** Ready for planning

## Phase Boundary

- **In scope (`BUILD-01`, `BUILD-02`, `BUILD-03`):**
  - Remove `typescript.ignoreBuildErrors` and `eslint.ignoreDuringBuilds` from `next.config.mjs`.
  - Fix all 9 `npx tsc --noEmit` errors across `src/app/api/rooms/[id]/recording/start/route.ts`, `src/app/schedule/[id]/page.tsx`, and `src/components/MeetingRoom.tsx`.
  - Fix all `npm run lint` errors across API routes, `src/app/schedule/[id]/page.tsx`, `src/components/MeetingRoom.tsx`, `src/components/ui/use-toast.ts`, and `src/lib/db.ts`.
  - Verify `npx tsc --noEmit`, `npm run lint`, and `npm run build` all exit 0.
- **Out of scope (deferred to Phase 2+):**
  - Full breakout room token/reconnection redesign, host end-meeting endpoint, `MeetingRoom.tsx` decomposition, and `Message` schema relation (Phase 2).
  - Authorization/PII/validation hardening and R2 presigned URLs (Phase 3).
  - Vitest setup and test suite (Phase 4).

## Locked Decisions

1. **Camera-Off Placeholder UI (`MeetingRoom.tsx`):**
   - Guard all `<VideoTrack trackRef={...} />` usages with `isTrackReference(track)` from `@livekit/components-react`.
   - When `!isTrackReference(track)` (camera off / unpublished track), render a dark tile with the participant's initials avatar and name badge.

2. **ESLint Cleanup Strategy:**
   - Fix all ESLint errors properly with concrete types or `unknown` (no blanket `eslint-disable` comments).
   - Clean up `src/lib/db.ts` (`globalThis` typing without `var`) and `src/components/ui/use-toast.ts` (`actionTypes` unused var) cleanly.

3. **`MeetingRoom.tsx` `room` Reference (Phase 1 vs Phase 2 Boundary):**
   - Replace `localParticipant?.room` with `useRoomContext()` from `@livekit/components-react` in Phase 1 so `tsc` passes and `room` is properly typed.
   - Leave full breakout room flow, host end-meeting endpoint, and monolith decomposition for Phase 2.

4. **Verification Gate:**
   - Phase 1 is complete only when `npx tsc --noEmit`, `npm run lint`, and `npm run build` (`prisma generate && next build`) all exit with code 0.

## Observed Baseline Errors

- **`npx tsc --noEmit` (9 errors):**
  - `src/app/api/rooms/[id]/recording/start/route.ts:80` — plain object passed to `S3Upload` (`TS2769`).
  - `src/app/schedule/[id]/page.tsx:119,123` — missing `Button` import (`TS2304`).
  - `src/components/MeetingRoom.tsx:219` — `localParticipant?.room` (`TS2339`).
  - `src/components/MeetingRoom.tsx:756,770,791,806,823` — `TrackReferenceOrPlaceholder` passed to `VideoTrack` (`TS2322`).
- **`npm run lint` (~20 errors, 4 hook warnings):**
  - `src/app/api/rooms/route.ts`, `src/app/api/rooms/[id]/admit/[userId]/route.ts`, `src/app/api/rooms/[id]/recording/start/route.ts`, `src/app/api/rooms/[id]/recording/stop/route.ts`
  - `src/app/schedule/[id]/page.tsx`
  - `src/components/MeetingRoom.tsx`
  - `src/components/ui/use-toast.ts`
  - `src/lib/db.ts`

