---
phase: 11-recording-management-ui-and-r2-cleanup
plan: 01
subsystem: api
tags: [cloudflare-r2, aws-sdk-s3, prisma, nextjs, vitest]
requires: []
provides:
  - Shared Cloudflare R2 helper (`src/lib/r2.ts`)
  - JSON presigned URL mode (`GET /api/recordings/[recordingId]/url?mode=json`)
  - Host-only recording deletion (`DELETE /api/recordings/[recordingId]`)
affects:
  - src/lib/r2.ts
  - src/app/api/recordings/[recordingId]/url/route.ts
  - src/app/api/recordings/[recordingId]/route.ts
  - src/__tests__/api/recording.test.ts
tech-stack:
  added: []
  patterns:
    - Shared R2 S3 client and key normalization helper
    - Host-only authorization check via `syncUser()` + `recording.room.hostId === user.clerkId`
key-files:
  created:
    - src/lib/r2.ts
    - src/app/api/recordings/[recordingId]/route.ts
  modified:
    - src/app/api/recordings/[recordingId]/url/route.ts
    - src/__tests__/api/recording.test.ts
decisions:
  - Extracted R2 config, client, key normalization, presigned URL generation, and deletion into `src/lib/r2.ts` so `url/route.ts` and `[recordingId]/route.ts` share identical key-stripping and credential validation.
  - Preserved default 307 redirect on `GET /api/recordings/[recordingId]/url` while returning `{ url }` JSON when `?mode=json` is provided.
metrics:
  tasks: 2
  commits: 0
  completed_date: "2026-12-30"
status: complete
coverage:
  - deliverable: "Shared R2 helper (src/lib/r2.ts)"
    status: covered
    verification:
      - "npx tsc --noEmit: pass"
      - "npx vitest run src/__tests__/api/recording.test.ts: pass (21/21)"
  - deliverable: "GET /api/recordings/[recordingId]/url?mode=json"
    status: covered
    verification:
      - "npx vitest run src/__tests__/api/recording.test.ts: pass (21/21)"
  - deliverable: "DELETE /api/recordings/[recordingId]"
    status: covered
    verification:
      - "npx vitest run src/__tests__/api/recording.test.ts: pass (21/21)"
---

# Phase 11 Plan 01: Shared R2 Helper, JSON Playback URL Mode, and Recording Deletion Summary

Extracted Cloudflare R2 utilities into `src/lib/r2.ts`, added `?mode=json` support to `GET /api/recordings/[recordingId]/url`, implemented host-only `DELETE /api/recordings/[recordingId]` with R2 + Prisma cleanup, and extended `src/__tests__/api/recording.test.ts`.

## Accomplishments

1. **Shared R2 Utility (`src/lib/r2.ts`)**
   - Added `R2Config`, `getR2Config()`, `createR2Client()`, `normalizeR2ObjectKey()`, `getPresignedRecordingUrl()`, and `deleteR2Object()`.
2. **Presigned URL JSON Mode (`src/app/api/recordings/[recordingId]/url/route.ts`)**
   - Replaced inline R2 logic with `getPresignedRecordingUrl(recording.r2Url)`.
   - Added `?mode=json` query parameter check returning `200 { url: presignedUrl }` while preserving default `307` redirect.
3. **Host-Only Recording Deletion (`src/app/api/recordings/[recordingId]/route.ts`)**
   - Implemented `DELETE` enforcing `401` (unauthenticated), `404` (missing recording), and `403` (non-host).
   - Deletes R2 object via `deleteR2Object(recording.r2Url)` when `r2Url` is present, deletes the Prisma `Recording` row, and returns `200 { deleted: true, id: recordingId }`.
4. **Recording API Tests (`src/__tests__/api/recording.test.ts`)**
   - Added `DeleteObjectCommand` and `S3Client.send` mocks.
   - Added unit tests for `GET ?mode=json` (200) and `DELETE /api/recordings/[recordingId]` (401, 404, 403, 200).

## Verification Results

- `npx vitest run src/__tests__/api/recording.test.ts`: **21 passed (21)**
- `npx tsc --noEmit`: **exited with code 0**
- `npm run lint`: **No ESLint warnings or errors**

## Deviations from Plan

None - plan executed as specified (commits skipped per `auto_commit: false`).

## Self-Check: PASSED
