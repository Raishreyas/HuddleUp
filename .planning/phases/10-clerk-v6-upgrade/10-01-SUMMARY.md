---
phase: 10-clerk-v6-upgrade
plan: 01
subsystem: auth
tags: [clerk, nextjs-15, middleware, async-auth]
status: complete
requires: []
provides:
  - "@clerk/nextjs@^6.39.12 installed without --legacy-peer-deps"
  - "Async clerkMiddleware with await auth.protect()"
  - "ClerkProvider afterSignOutUrl=\"/\" in root layout"
  - "Async auth() across landing, dashboard, room, and schedule Server Components"
affects:
  - src/middleware.ts
  - src/app/layout.tsx
  - src/app/page.tsx
  - src/app/dashboard/page.tsx
  - src/app/room/[roomId]/page.tsx
  - src/app/schedule/[id]/page.tsx
tech-stack:
  added: ["@clerk/nextjs@^6.39.12"]
  patterns: ["Async Clerk v6 auth() and auth.protect() for Next.js 15"]
key-files:
  created: []
  modified:
    - package.json
    - package-lock.json
    - src/middleware.ts
    - src/app/layout.tsx
    - src/app/page.tsx
    - src/app/dashboard/page.tsx
    - src/app/room/[roomId]/page.tsx
    - src/app/schedule/[id]/page.tsx
decisions:
  - "Kept react@^18, react-dom@^18, and next@^15.5.31 unchanged while upgrading @clerk/nextjs to ^6.39.12 without --legacy-peer-deps"
  - "Moved afterSignOutUrl=\"/\" from <UserButton /> in dashboard/page.tsx to <ClerkProvider /> in layout.tsx"
coverage:
  - deliverable: "Upgrade @clerk/nextjs to v6 cleanly without --legacy-peer-deps (CLERK-01)"
    covered: true
    verification:
      - command: "npm ls @clerk/nextjs"
        result: pass
  - deliverable: "Migrate middleware, root layout, and Server Component pages to Clerk v6 async auth (CLERK-02)"
    covered: true
    verification:
      - command: "npx tsc --noEmit"
        result: pass
      - command: "npm run lint"
        result: pass
  - deliverable: "Pass full verification gate with zero Next.js 15 async headers warnings (CLERK-03)"
    covered: true
    verification:
      - command: "npm test"
        result: pass
      - command: "npm run build"
        result: pass
      - command: "npm run test:e2e"
        result: pass
actuals:
  tasks: 3
  commits: 0
metrics:
  completed_date: "2026-12-29"
---

# Phase 10 Plan 01: Clerk v6 Upgrade Summary

Upgraded `@clerk/nextjs` from `^5.7.6` to `^6.39.12` without `--legacy-peer-deps` and migrated all Clerk `auth()`, `auth().protect()`, and `afterSignOutUrl` usages to Clerk v6 async APIs for Next.js 15 compatibility.

## Accomplishments

- **Task 1 (`package.json`, `package-lock.json`, `src/middleware.ts`, `src/app/layout.tsx`, `src/app/page.tsx`)**:
  - Installed `@clerk/nextjs@^6` (`^6.39.12`) cleanly without `--legacy-peer-deps` while preserving `react@^18`, `react-dom@^18`, and `next@^15.5.31`.
  - Updated `src/middleware.ts` to use `async (auth, request)` in `clerkMiddleware` and `await auth.protect()` for non-public routes.
  - Added `afterSignOutUrl="/"` to `<ClerkProvider>` in `src/app/layout.tsx`.
  - Converted `LandingPage` in `src/app/page.tsx` to `async function LandingPage()` and updated `auth()` to `await auth()`.
- **Task 2 (`src/app/dashboard/page.tsx`, `src/app/room/[roomId]/page.tsx`, `src/app/schedule/[id]/page.tsx`)**:
  - Updated `DashboardPage`, `RoomPage`, and `ScheduleDetailsPage` to `await auth()`.
  - Removed deprecated `afterSignOutUrl="/"` prop from `<UserButton />` in `src/app/dashboard/page.tsx`.
  - Verified no remaining synchronous `auth()` or `auth().protect()` calls exist in `src/`.
- **Task 3 (Verification Gate)**:
  - `npm ls @clerk/nextjs` — exit 0 (`@clerk/nextjs@6.39.12`).
  - `npm test` — exit 0 (14 test files, 122 tests passed).
  - `npx tsc --noEmit` — exit 0.
  - `npm run lint` — exit 0 (`✔ No ESLint warnings or errors`).
  - `npm run build` — exit 0 (`prisma generate && next build`).
  - `npm run test:e2e` — exit 0 (`7 passed, 1 skipped` in 26.3s) with zero `headers() should be awaited` warnings in Next.js server output.

## Deviations from Plan

- **Execution Environment Notes (No Code Deviations)**:
  - `npm install @clerk/nextjs@^6` required `BypassSandbox: true` because npm registry access was blocked in the sandbox (`E403`).
  - `npm run test:e2e` required `BypassSandbox: true` because Playwright/Chromium loopback resolution to `http://localhost:3000` was blocked in the sandbox (`ERR_CONNECTION_REFUSED` / `ERR_NAME_NOT_RESOLVED`).
  - `auto_commit: false` in `.planning/config.json`: no git commits were created.

## Self-Check: PASSED

- All modified files verified via TypeScript, ESLint, Vitest, Next.js production build, and Playwright E2E.
- `10-01-SUMMARY.md` created on disk.
