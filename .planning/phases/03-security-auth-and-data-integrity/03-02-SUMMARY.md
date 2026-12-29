---
phase: 03-security-auth-and-data-integrity
plan: 02
subsystem: api-security-and-validation
tags: [cloudflare-r2, presigned-url, zod, validation, idor]
requires:
  - 03-01
provides:
  - Room-scoped recording stop with Zod validation
  - R2 object key storage in Recording.r2Url
  - Host-only 300s presigned R2 GET redirect endpoint (/api/recordings/[recordingId]/url)
  - Zod-validated POST /api/rooms and POST /api/schedule
  - Absolute joinUrl construction on /schedule/[id]
affects:
  - src/app/api/rooms/[id]/recording/start/route.ts
  - src/app/api/rooms/[id]/recording/stop/route.ts
  - src/app/api/recordings/[recordingId]/url/route.ts
  - src/app/dashboard/page.tsx
  - src/app/api/rooms/route.ts
  - src/app/api/schedule/route.ts
  - src/app/schedule/[id]/page.tsx
key-files:
  created:
    - src/app/api/recordings/[recordingId]/url/route.ts
  modified:
    - src/app/api/rooms/[id]/recording/start/route.ts
    - src/app/api/rooms/[id]/recording/stop/route.ts
    - src/app/dashboard/page.tsx
    - src/app/api/rooms/route.ts
    - src/app/api/schedule/route.ts
    - src/app/schedule/[id]/page.tsx
decisions:
  - Store R2 object keys directly in Recording.r2Url and normalize legacy full HTTPS URLs in GET /api/recordings/[recordingId]/url
  - Enforce 300-second presigned GetObjectCommand redirects only for the room host
  - Validate request payloads with Zod in recording/stop, rooms, and schedule routes
status: complete
---

# Phase 03 Plan 02: Recording Scoping, Presigned Playback & Input Validation Summary

Secured R2 recording stop/playback with room scoping and 300s host-only presigned URLs, added Zod validation to `/api/rooms` and `/api/schedule`, and generated absolute `joinUrl` links on `/schedule/[id]`.

## Accomplishments

1. **Recording Scoping & Presigned Playback (SEC-05)**
   - Updated `src/app/api/rooms/[id]/recording/start/route.ts` to store the R2 object key (`recordings/${roomId}-${Date.now()}.mp4`) in `Recording.r2Url` and return `{ recordingId, objectKey }`.
   - Updated `src/app/api/rooms/[id]/recording/stop/route.ts` to validate `recordingId` with Zod and verify `db.recording.findFirst({ where: { id: recordingId, roomId } })` before calling `stopEgress` or updating the database.
   - Created `src/app/api/recordings/[recordingId]/url/route.ts` (`GET`) to authenticate via `syncUser()`, enforce `recording.room.hostId === user.clerkId`, normalize the R2 object key, and redirect to a 300-second presigned `GetObjectCommand` URL via `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`.
   - Updated `src/app/dashboard/page.tsx` to link recording playback to `/api/recordings/${recording.id}/url`.

2. **Zod Validation & Absolute Join URLs (SEC-06)**
   - Updated `src/app/api/rooms/route.ts` to safely parse optional JSON and validate `name` (`z.string().trim().min(1).max(100).optional()`).
   - Updated `src/app/api/schedule/route.ts` to safely parse JSON and validate `title`, coerced `startAt`/`endAt` dates (`endAt > startAt`), and normalized `inviteeEmails` (`z.string().email()`).
   - Updated `src/app/schedule/[id]/page.tsx` to construct an absolute `joinUrl` using `NEXT_PUBLIC_APP_URL` or `headers()` (`x-forwarded-host`/`host` and `x-forwarded-proto`).

## Deviations from Plan

None - plan executed as written.

## Verification

- `npx prisma generate` — exited 0
- `npx tsc --noEmit` — exited 0
- `npm run lint` — exited 0 (no ESLint warnings or errors)
- `npm run build` — exited 0

## Self-Check: PASSED
