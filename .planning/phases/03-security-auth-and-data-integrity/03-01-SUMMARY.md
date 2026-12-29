---
phase: 03-security-auth-and-data-integrity
plan: 01
subsystem: api, auth, database
tags: [zod, prisma, security, pii, rbac, lobby]
requires: []
provides:
  - "zod and @aws-sdk/s3-request-presigner installed"
  - "Participant @@unique([roomId, userId]) constraint and regenerated Prisma Client"
  - "Host-scoped, PII-stripped GET /api/rooms/[id]"
  - "Membership-enforced, Zod-validated GET/POST /api/rooms/[id]/chat"
  - "Hardened POST /api/rooms/[id]/join (410 ended, 403 denied lock, atomic upsert)"
  - "403 and 410 handling in lobby/page.tsx"
affects:
  - prisma/schema.prisma
  - src/app/api/rooms/[id]/route.ts
  - src/app/api/rooms/[id]/chat/route.ts
  - src/app/api/rooms/[id]/join/route.ts
  - src/app/room/[roomId]/lobby/page.tsx
  - src/app/room/[roomId]/page.tsx
tech-stack:
  added:
    - zod
    - "@aws-sdk/s3-request-presigner"
  patterns:
    - "Host-scoped API projections stripping email/clerkId PII"
    - "Atomic Prisma upsert on @@unique([roomId, userId])"
    - "Zod request body validation with safeParse"
key-files:
  created: []
  modified:
    - package.json
    - package-lock.json
    - prisma/schema.prisma
    - src/app/room/[roomId]/page.tsx
    - src/app/api/rooms/[id]/route.ts
    - src/app/api/rooms/[id]/chat/route.ts
    - src/app/api/rooms/[id]/join/route.ts
    - src/app/room/[roomId]/lobby/page.tsx
decisions:
  - "Used db.participant.upsert on roomId_userId in both join/route.ts and room/[roomId]/page.tsx to prevent concurrent race conditions."
  - "Kept auto_commit: false per .planning/config.json; no git commits created."
status: complete
coverage:
  - deliverable: "Install zod and @aws-sdk/s3-request-presigner and enforce Participant @@unique([roomId, userId])"
    covered: true
    verification: pass
  - deliverable: "Scope GET /api/rooms/[id] participant lists to host and strip email/clerkId PII"
    covered: true
    verification: pass
  - deliverable: "Enforce room membership and Zod validation on GET/POST /api/rooms/[id]/chat"
    covered: true
    verification: pass
  - deliverable: "Harden POST /api/rooms/[id]/join (410 ended, 403 denied, upsert) and update lobby/page.tsx"
    covered: true
    verification: pass
---

# Phase 03 Plan 01: Security, Auth, and Data Integrity Summary

Installed `zod` and `@aws-sdk/s3-request-presigner`, added `@@unique([roomId, userId])` on `Participant`, scoped `GET /api/rooms/[id]` to prevent participant PII leaks, enforced room membership and Zod validation on `/api/rooms/[id]/chat`, and hardened `/api/rooms/[id]/join` and the lobby UI against ended rooms, denied re-requests, and duplicate-row race conditions.

## Accomplishments

1. **Dependencies & Schema Uniqueness (Task 1)**
   - Installed `zod` and `@aws-sdk/s3-request-presigner` via `npm install`.
   - Added `@@unique([roomId, userId])` to `model Participant` in `prisma/schema.prisma`.
   - Updated `src/app/room/[roomId]/page.tsx` to use `db.participant.upsert` keyed on `roomId_userId` for host participant creation.
   - Ran `npx prisma generate` to regenerate `@prisma/client`.

2. **Room PII Scoping & Chat Membership Enforcement (Task 2)**
   - Updated `src/app/api/rooms/[id]/route.ts` so `admitted`, `waiting`, and `hostId` are only returned when `isHost` is true, and participant `user` projections only select `name` and `avatarUrl` (excluding `email` and `clerkId`). Non-hosts receive only `id`, `name`, `status`, `isHost`, `currentUserStatus`, `activeRecordingId`, and `activeBreakoutSessionId`.
   - Updated `src/app/api/rooms/[id]/chat/route.ts` with `verifyChatMembership` on both `GET` and `POST` (returning 404 if room missing, 403 unless caller is `hostId` or an `admitted` participant) and Zod validation on `POST` (`content` trimmed, 1–2000 chars, returning 400 on invalid JSON or schema failure).

3. **Join Hardening & Lobby Handling (Task 3)**
   - Updated `src/app/api/rooms/[id]/join/route.ts` to reject `room.status === "ended"` with HTTP 410, use `db.participant.upsert` on `roomId_userId`, and return HTTP 403 without resetting status when an existing non-host participant has `status === "denied"`.
   - Updated `src/app/room/[roomId]/lobby/page.tsx` to handle `403` (`denied`), `410` (`ended`), and `roomData.status === "ended"` during polling with a "Meeting Ended" UI state.

## Verification

Ran `npx prisma generate; npx tsc --noEmit; npm run lint` — all exited with code 0:
- `npx prisma generate`: Generated Prisma Client (v5.22.0) to `.\node_modules\@prisma\client`
- `npx tsc --noEmit`: 0 errors
- `npm run lint`: `✔ No ESLint warnings or errors`

## Deviations from Plan

- `npm install zod @aws-sdk/s3-request-presigner` initially failed in sandbox with `403 Forbidden` due to network restriction and was re-run with `BypassSandbox: true` per execution instructions.
- No git commits were created (`auto_commit: false` in `.planning/config.json`).

## Self-Check: PASSED
