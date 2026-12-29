# WeMeet (HuddleUp)

## Overview

WeMeet (package name `huddleup`) is a Next.js 14 full-stack video conferencing web application built with Clerk authentication, LiveKit WebRTC & Egress, Prisma/PostgreSQL, Tailwind CSS, and Cloudflare R2 storage.

## Current State (Brownfield Baseline)

The core application routes, Prisma schema, Clerk auth middleware, dashboard, lobby, meeting room, breakout room APIs, scheduling pages, and recording APIs are already scaffolded in `src/` and `prisma/`. However, the codebase map (`.planning/codebase/`) identified critical runtime bugs, suppressed TypeScript/ESLint build checks (9 `tsc` errors), authorization/PII gaps, and zero automated tests.

## Milestone Goal

Stabilize and harden the existing HuddleUp feature set so that build checks pass cleanly, real-time meeting flows (chat, breakouts, host end-meeting, recording) work reliably, API endpoints enforce proper room membership and input validation, and core flows are covered by automated Vitest tests.

## Current State (v1.1 Shipped — 2026-12-29)

- **Build & Type Safety:** Strict TypeScript and ESLint enforced (`next.config.mjs`); `npx tsc --noEmit`, `npm run lint`, and `npm run build` all pass with 0 errors.
- **Core Meeting & Breakouts:** `MeetingRoom.tsx` modularized into `src/hooks/` and `src/components/meeting/`, using `useRoomContext()`, `isTrackReference()` guards, `Message.sender` relations, host-only `POST /api/rooms/[id]/end`, and breakout token/room-name alignment.
- **Security & Data Integrity:** Host-gated PII on `GET /api/rooms/[id]`, chat membership enforcement, `Participant @@unique([roomId, userId])` with `upsert` + `410`/`403` guards, `roomId`-scoped recording stop, host-only 300s presigned R2 URLs, and Zod validation on rooms/schedules.
- **Production Automation (v1.1):** Scheduled meeting email invitations with RFC 5545 `.ics` attachments via Resend (`src/lib/ics.ts`, `src/lib/email.ts`, `POST /api/schedule`, `ScheduleModal.tsx`) and signed LiveKit webhook reconciliation (`POST /api/webhooks/livekit` for `room_finished`, `participant_left`, `egress_ended`).
- **Testing:** Vitest + React Testing Library configured (`13` test files, `109/109` tests passing).
- **Pending Ops/UAT:** Run `npx prisma db push` against PostgreSQL and execute live multi-client WebRTC UAT (`02-VERIFICATION.md`).

## Next Milestone Goals

- Live multi-client WebRTC UAT & database schema sync (`npx prisma db push`)
- E2E browser tests (Playwright) and framework upgrades (Next.js 15+, ESLint 9)

<details>
<summary>Previous State (v1.0)</summary>

v1.0 Core Stabilization & Hardening completed 4 phases (12 plans, 18/18 requirements, 85/85 tests).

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

