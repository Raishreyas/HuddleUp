# WeMeet (HuddleUp)

## Overview

WeMeet (package name `huddleup`) is a Next.js 14 full-stack video conferencing web application built with Clerk authentication, LiveKit WebRTC & Egress, Prisma/PostgreSQL, Tailwind CSS, and Cloudflare R2 storage.

## Current State (Brownfield Baseline)

The core application routes, Prisma schema, Clerk auth middleware, dashboard, lobby, meeting room, breakout room APIs, scheduling pages, and recording APIs are already scaffolded in `src/` and `prisma/`. However, the codebase map (`.planning/codebase/`) identified critical runtime bugs, suppressed TypeScript/ESLint build checks (9 `tsc` errors), authorization/PII gaps, and zero automated tests.

## Milestone Goal

Stabilize and harden the existing HuddleUp feature set so that build checks pass cleanly, real-time meeting flows (chat, breakouts, host end-meeting, recording) work reliably, API endpoints enforce proper room membership and input validation, and core flows are covered by automated Vitest tests.

## Current State (v1.4 Shipped — 2027-01-02)

- **Platform & Auth:** Next.js `15.5.31`, ESLint `9.39.5` flat config (`eslint.config.mjs`), and `@clerk/nextjs@^6.39.12` (`async` `clerkMiddleware`, `await auth()`, `<ClerkProvider afterSignOutUrl="/">`) with zero Next.js 15 `headers()` dev warnings.
- **Scheduling & Automation:** Resend `.ics` email invites (`REQUEST`/`CANCEL`, `invite`/`update`/`cancel`), host-only `PATCH`/`DELETE /api/schedule/[id]` & `POST /api/schedule/[id]/resend`, `ScheduleActions.tsx` on `/schedule/[id]` & `/dashboard`, and signed LiveKit webhooks (`/api/webhooks/livekit`).
- **Room Controls & Pre-Join Devices:** `Room.lobbyEnabled` & `Room.isLocked` (`PATCH /api/rooms/[id]`, `POST /api/rooms/[id]/admit-all`, `423` lock & auto-admit in `join`, `LobbySidebar` toggles, `Locked` badge), `PreJoinPreview.tsx` (`sessionStorage` prefs in `src/lib/device-prefs.ts`), and in-meeting `DeviceSettingsModal.tsx` (`useMediaDeviceSelect`).
- **Core Meeting, Breakouts, Engagement & Recordings:** `MeetingRoom.tsx` with `useRoomContext()`, `isVideoActive()` muted-camera fallback, `ParticipantsSidebar.tsx` (`mute`/`remove` + raised hands), `ControlBar.tsx` reactions/hand-raise/polls/devices, `VideoGrid.tsx` overlays, `PollsSidebar.tsx` (DataChannel polls + late-joiner sync), and `RecordingActions.tsx` (`src/lib/r2.ts` + host-only delete).
- **Testing:** Vitest + React Testing Library (`19` files, `194/194` tests) + Playwright E2E (`desktop-chromium` & `mobile-chromium`, `7 passed, 1 skipped`).

## Next Milestone Goals

- Database sync (`npx prisma db push`) & production deployment verification on Vercel
- Future enhancements as needed (`/gsd-new-milestone`)

<details>
<summary>Previous States (v1.0 – v1.3)</summary>

- **v1.3 Clerk v6, Recording Management & Live Engagement:** `@clerk/nextjs` v6, in-app playback modal + R2 delete, emoji reactions & hand-raise (Phases 10–12, 5 plans, 9/9 requirements).
- **v1.2 E2E Quality, UX Polish & Platform Upgrade:** ParticipantsSidebar (`mute`/`remove`), accessibility `aria-label`s, Playwright E2E, Next.js 15 & ESLint 9 upgrade (Phases 7–9, 5 plans, 9/9 requirements).
- **v1.1 Production Automation & Reliability:** Resend email invites + `.ics` attachments and signed LiveKit webhook reconciliation (Phases 5–6, 3 plans, 6/6 requirements).
- **v1.0 Core Stabilization & Hardening:** Build & type safety, meeting/breakout reliability, security/data integrity, and Vitest suite (Phases 1–4, 12 plans, 18/18 requirements).

</details>

## Tech Stack

- **Framework:** Next.js `14.2.35` (App Router), React `18`, TypeScript `5` (`strict: true`)
- **Auth:** Clerk (`@clerk/nextjs` `5.7.6`)
- **Database:** PostgreSQL via Prisma (`@prisma/client` `5.22.0`)
- **Real-time Media & Recording:** LiveKit (`livekit-client`, `@livekit/components-react`, `livekit-server-sdk`) + Cloudflare R2 (`@aws-sdk/client-s3`)
- **UI:** Tailwind CSS `3.4.1`, Radix UI, shadcn/ui, `lucide-react`

## Constraints & Conventions

- Preserve existing Clerk auth and Prisma PostgreSQL data model conventions.
- Keep `task.md` superseded by `.planning/` (do not rely on stale checkboxes in `task.md`).
- Reference `.planning/codebase/` for detailed stack, architecture, conventions, and concerns.

