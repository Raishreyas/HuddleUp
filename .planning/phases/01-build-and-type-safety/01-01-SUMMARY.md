---
phase: 01-build-and-type-safety
plan: 01
subsystem: build-and-api
tags: [nextjs, typescript, eslint, livekit, prisma]
dependency-graph:
  requires: []
  provides:
    - strict-next-build-checks
    - type-safe-livekit-egress-s3
    - clean-api-route-lint
    - clean-prisma-singleton
    - clean-schedule-page-imports
  affects:
    - next.config.mjs
    - src/app/api/rooms
    - src/app/schedule/[id]/page.tsx
    - src/lib/db.ts
    - src/components/ui/use-toast.ts
tech-stack:
  added: []
  patterns:
    - "EncodedFileOutput + S3Upload protobuf class instantiation for LiveKit Egress"
    - "unknown error narrowing with instanceof Error in API route handlers"
    - "globalThis type casting without var for Prisma singleton"
key-files:
  created: []
  modified:
    - next.config.mjs
    - src/app/api/rooms/[id]/recording/start/route.ts
    - src/app/api/rooms/[id]/recording/stop/route.ts
    - src/app/api/rooms/route.ts
    - src/app/api/rooms/[id]/admit/[userId]/route.ts
    - src/lib/db.ts
    - src/components/ui/use-toast.ts
    - src/app/schedule/[id]/page.tsx
decisions:
  - "Used EncodedFileOutput and S3Upload classes from livekit-server-sdk instead of plain object literals or type assertions."
  - "Narrowed catch (error: unknown) using error instanceof Error with 'Internal Server Error' fallback."
  - "Replaced actionTypes runtime object in use-toast.ts with string literal union types in Action."
metrics:
  tasks: 3
  completed_date: "2026-12-29"
status: complete
coverage:
  - deliverable: "Remove ignoreBuildErrors and ignoreDuringBuilds from next.config.mjs"
    covered: true
    verification:
      - "npx eslint next.config.mjs (exit 0)"
  - deliverable: "Fix S3Upload/EncodedFileOutput types and error handling in recording/start/route.ts"
    covered: true
    verification:
      - "npx eslint src/app/api/rooms/[id]/recording/start/route.ts (exit 0)"
      - "npx tsc --noEmit (0 errors in recording/start/route.ts)"
  - deliverable: "Fix ESLint errors in recording/stop, rooms, admit, db.ts, and use-toast.ts"
    covered: true
    verification:
      - "npx eslint on all 5 files (exit 0)"
  - deliverable: "Import Button in src/app/schedule/[id]/page.tsx"
    covered: true
    verification:
      - "npx eslint src/app/schedule/[id]/page.tsx (exit 0)"
      - "npx tsc --noEmit (0 errors in schedule/[id]/page.tsx)"
---

# Phase 1 Plan 01: Build Enforcement & Backend/Utility Type-Lint Cleanup Summary

Removed TypeScript/ESLint build suppressions in `next.config.mjs`, fixed LiveKit `EncodedFileOutput`/`S3Upload` protobuf instantiation in `recording/start/route.ts`, added the missing `Button` import in `schedule/[id]/page.tsx`, and resolved all ESLint errors across the API routes, `src/lib/db.ts`, and `src/components/ui/use-toast.ts`.

## Accomplishments

1. **Strict Build Enforcement & LiveKit Egress Types (`next.config.mjs`, `src/app/api/rooms/[id]/recording/start/route.ts`):**
   - Removed `typescript.ignoreBuildErrors` and `eslint.ignoreDuringBuilds` from `next.config.mjs`.
   - Instantiated `EncodedFileOutput` and `S3Upload` from `livekit-server-sdk` instead of passing plain object literals (`TS2769` resolved).
   - Replaced `catch (error: any)` with `catch (error: unknown)` and `error instanceof Error` narrowing.

2. **ESLint Cleanup (`recording/stop/route.ts`, `rooms/route.ts`, `admit/[userId]/route.ts`, `db.ts`, `use-toast.ts`):**
   - Replaced `catch (error: any)` with `catch (error: unknown)` in `recording/stop/route.ts` and `rooms/route.ts`.
   - Replaced unused `catch (e)` bindings with optional `catch` in `rooms/route.ts` and `admit/[userId]/route.ts`.
   - Replaced `declare global { var prismaGlobal: ... }` in `src/lib/db.ts` with `const globalForPrisma = globalThis as unknown as { prismaGlobal: PrismaClient | undefined }`.
   - Removed unused `actionTypes` / `ActionType` in `src/components/ui/use-toast.ts` and used string literal union types directly in `Action`.

3. **Schedule Page Import (`src/app/schedule/[id]/page.tsx`):**
   - Added `import { Button } from "@/components/ui/button";` to resolve `TS2304` and `react/jsx-no-undef`.

## Deviations from Plan

None - plan executed as written (git commits skipped per `config.json` `auto_commit: false` and caller instructions).

## Verification

- `npx eslint next.config.mjs src/app/api/rooms/route.ts "src/app/api/rooms/[id]/admit/[userId]/route.ts" "src/app/api/rooms/[id]/recording/start/route.ts" "src/app/api/rooms/[id]/recording/stop/route.ts" "src/app/schedule/[id]/page.tsx" src/lib/db.ts src/components/ui/use-toast.ts` — exited with code 0 (0 errors, 0 warnings).
- `npx tsc --noEmit` — 0 errors in all 8 files modified in Plan 01-01 (only the 6 expected Wave 2 errors in `src/components/MeetingRoom.tsx` remain).

## Self-Check: PASSED
