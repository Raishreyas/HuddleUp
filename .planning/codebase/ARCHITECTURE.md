<!-- refreshed: 2026-12-29 -->
# Architecture

**Analysis Date:** 2026-12-29

## System Overview

```text
┌─────────────────────────────────────────────────────────────────────┐
│                    Edge Middleware & Auth (Clerk)                   │
│                         `src/middleware.ts`                         │
└───────────────────────────────┬─────────────────────────────────────┘
                                │
        ┌───────────────────────┴───────────────────────┐
        ▼                                               ▼
┌───────────────────────────────┐       ┌───────────────────────────────┐
│   Next.js App Router Pages    │       │    Next.js API Route Handlers │
│  `src/app/**/page.tsx`        │       │    `src/app/api/**/route.ts`  │
│  (RSC + Client Components)    │◄─────►│  (REST endpoints, force-dyn)  │
└───────────────┬───────────────┘       └───────────────┬───────────────┘
                │                                       │
                ▼                                       ▼
┌───────────────────────────────┐       ┌───────────────────────────────┐
│  LiveKit React Client         │       │  Data & Auth Sync Layer       │
│  `src/components/MeetingRoom.tsx`     │  `src/lib/db.ts` (Prisma)     │
│  (`@livekit/components-react`)│       │  `src/lib/user.ts` (syncUser) │
└───────────────┬───────────────┘       └───────────────┬───────────────┘
                │                                       │
                ▼                                       ▼
┌───────────────────────────────┐       ┌───────────────────────────────┐
│  LiveKit Cloud                │       │  PostgreSQL (Neon)            │
│  (WebRTC Media, Data Channels,│       │  `prisma/schema.prisma`       │
│   RoomComposite Egress)       │       └───────────────────────────────┘
└───────────────┬───────────────┘
                │
                ▼
┌───────────────────────────────┐
│  Cloudflare R2 (S3-compatible)│
│  MP4 Meeting Recordings       │
└───────────────────────────────┘
```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| Edge Auth Middleware | Protects all non-public routes via Clerk `auth().protect()` | `src/middleware.ts` |
| Root Layout & Providers | Wraps app in `ClerkProvider`, dark theme, and `Toaster` | `src/app/layout.tsx` |
| User Sync Utility | Syncs authenticated Clerk user into PostgreSQL `User` table | `src/lib/user.ts` |
| Database Client | Exports global-cached `PrismaClient` singleton (`db`) | `src/lib/db.ts` |
| Dashboard Server Page | Loads upcoming `Schedule` and past `Room` + `Recording` records | `src/app/dashboard/page.tsx` |
| Room Server Gatekeeper | Verifies auth, room existence/status, and host/admitted status | `src/app/room/[roomId]/page.tsx` |
| Waiting Room Lobby | Requests entry (`POST /api/rooms/[id]/join`) and polls admission | `src/app/room/[roomId]/lobby/page.tsx` |
| LiveKit Meeting Client | Manages WebRTC tracks, chat, lobby controls, breakouts, recording | `src/components/MeetingRoom.tsx` |
| Room & Lobby APIs | Creates rooms, joins waiting room, admits/denies participants | `src/app/api/rooms/**/route.ts` |
| LiveKit Token API | Issues JWT `AccessToken` for admitted room participants | `src/app/api/livekit/token/route.ts` |
| Breakout Room APIs | Creates `BreakoutSession`/`BreakoutRoom` and ends sessions | `src/app/api/breakout/**/route.ts` |
| Recording Egress APIs | Starts/stops LiveKit `EgressClient` writing MP4s to Cloudflare R2 | `src/app/api/rooms/[id]/recording/**/route.ts` |
| Schedule API | Lists and creates `Schedule` + linked `Room` records | `src/app/api/schedule/route.ts` |

## Pattern Overview

**Overall:** Full-stack Next.js 14 App Router monolith with Server Components for initial auth/data gating, Client Components for real-time WebRTC and polling UIs, and dynamic REST Route Handlers backed by Prisma/PostgreSQL and LiveKit Cloud.

**Key Characteristics:**
- **Server-First Route Gating:** Protected pages (`src/app/dashboard/page.tsx`, `src/app/room/[roomId]/page.tsx`, `src/app/schedule/[id]/page.tsx`) authenticate with Clerk `auth()`, call `syncUser()` from `src/lib/user.ts`, and query Prisma directly before rendering or redirecting.
- **Hybrid Real-Time State:** WebRTC media and ephemeral events (chat messages, breakout signals, host broadcasts) flow over LiveKit rooms and `RoomEvent.DataReceived` data channels in `src/components/MeetingRoom.tsx`, while durable state (lobby admission, room status, chat history, recordings) is persisted in PostgreSQL via REST endpoints.
- **Lazy User Provisioning:** Instead of relying on Clerk webhooks, `syncUser()` in `src/lib/user.ts` upserts/creates the `User` row on demand during page loads and API requests.

## Layers

**Edge & Authentication Layer:**
- Purpose: Enforce authentication on all routes except `/`, `/sign-in(.*)`, and `/sign-up(.*)`.
- Location: `src/middleware.ts`, `src/app/(auth)/sign-in/[[...sign-in]]/page.tsx`, `src/app/(auth)/sign-up/[[...sign-up]]/page.tsx`
- Contains: `clerkMiddleware` configuration and Clerk catch-all auth pages.
- Depends on: `@clerk/nextjs/server`.
- Used by: All incoming HTTP/page/API requests matching `config.matcher`.

**App Router Pages (Presentation & Server Gatekeepers):**
- Purpose: Render landing page, dashboard, schedule details, waiting room lobby, and active meeting room.
- Location: `src/app/**/page.tsx`, `src/app/layout.tsx`
- Contains: Server Components (`page.tsx` in `/`, `/dashboard`, `/room/[roomId]`, `/schedule/[id]`) and Client Components (`/room/[roomId]/lobby/page.tsx`).
- Depends on: `src/lib/user.ts`, `src/lib/db.ts`, `src/components/*`.
- Used by: End-user browser navigation.

**Interactive UI Components:**
- Purpose: Provide client-side meeting controls, modals, and reusable Radix/shadcn primitives.
- Location: `src/components/*.tsx` and `src/components/ui/*.tsx`
- Contains: `MeetingRoom` (`src/components/MeetingRoom.tsx`), `NewMeetingButton` (`src/components/NewMeetingButton.tsx`), `ScheduleModal` (`src/components/ScheduleModal.tsx`), `CopyButton` (`src/components/CopyButton.tsx`), and UI primitives.
- Depends on: `@livekit/components-react`, `livekit-client`, `@radix-ui/*`, `lucide-react`, `src/components/ui/use-toast.ts`.
- Used by: App Router pages.

**API Route Handlers:**
- Purpose: Handle mutations and polling queries for rooms, lobby admission, chat persistence, LiveKit tokens, breakout sessions, recordings, and schedules.
- Location: `src/app/api/**/route.ts`
- Contains: Next.js Route Handlers marked `export const dynamic = "force-dynamic"`.
- Depends on: `src/lib/user.ts`, `src/lib/db.ts`, `livekit-server-sdk`.
- Used by: Client Components (`MeetingRoom`, `LobbyPage`, `NewMeetingButton`, `ScheduleModal`).

**Data & External Integration Layer:**
- Purpose: Manage PostgreSQL persistence and external media/storage credentials.
- Location: `src/lib/db.ts`, `src/lib/user.ts`, `prisma/schema.prisma`
- Contains: `PrismaClient` singleton (`db`), `syncUser()`, and 8 relational models (`User`, `Room`, `Participant`, `BreakoutSession`, `BreakoutRoom`, `BreakoutAssignment`, `Message`, `Recording`, `Schedule`).
- Depends on: `@prisma/client`, `@clerk/nextjs/server`.
- Used by: Server Pages and API Route Handlers.

## Data Flow

### Primary Request Path: Joining a Meeting & Lobby Admission

1. User navigates to `/room/[roomId]` (`src/app/room/[roomId]/page.tsx:16`). Server component verifies `auth()`, calls `syncUser()`, loads `Room`, and checks `Participant` status (`src/app/room/[roomId]/page.tsx:28-56`).
2. Non-host users without `status === "admitted"` are redirected to `/room/[roomId]/lobby` (`src/app/room/[roomId]/lobby/page.tsx:10`), which calls `POST /api/rooms/[id]/join` (`src/app/api/rooms/[id]/join/route.ts:9`) to create/reset a `Participant` record with `status: "waiting"` and polls `GET /api/rooms/[id]` every 3 seconds.
3. Host in `MeetingRoom` (`src/components/MeetingRoom.tsx:249-270`) polls `GET /api/rooms/[id]` every 4 seconds for `waiting` participants and admits/denies them via `POST /api/rooms/[id]/admit/[userId]` (`src/app/api/rooms/[id]/admit/[userId]/route.ts:9`), which also transitions `Room.status` from `waiting` to `active`.
4. Once admitted, `/room/[roomId]/lobby` redirects to `/room/[roomId]`, which mounts `<MeetingRoom />` (`src/components/MeetingRoom.tsx:53`).
5. `MeetingRoom` requests a JWT via `POST /api/livekit/token` (`src/app/api/livekit/token/route.ts:13`), which verifies `participant.status === "admitted"` and signs a LiveKit `AccessToken`, then connects `<LiveKitRoom />` to `NEXT_PUBLIC_LIVEKIT_URL`.

### In-Call Chat & Signaling

1. On mount, `MeetingLayout` fetches persisted chat history from `GET /api/rooms/[id]/chat` (`src/app/api/rooms/[id]/chat/route.ts:43`).
2. Sending a message both publishes a JSON payload (`{ type: "chat", ... }`) over the LiveKit data channel (`RoomEvent.DataReceived` listener at `src/components/MeetingRoom.tsx:313`) and persists it via `POST /api/rooms/[id]/chat` (`src/app/api/rooms/[id]/chat/route.ts:9`).

### Cloud Recording (LiveKit Egress → Cloudflare R2)

1. Host triggers recording start via `POST /api/rooms/[id]/recording/start` (`src/app/api/rooms/[id]/recording/start/route.ts:10`).
2. Handler instantiates `EgressClient` from `livekit-server-sdk` and calls `startRoomCompositeEgress` targeting Cloudflare R2 S3-compatible endpoint, then stores the `Recording` row (`id: egressId`, `r2Url`).
3. Host stops recording via `POST /api/rooms/[id]/recording/stop` (`src/app/api/rooms/[id]/recording/stop/route.ts:10`), calling `egressClient.stopEgress(recordingId)` and setting `endedAt`. Completed recordings appear under "Past Meetings" in `src/app/dashboard/page.tsx:207-225`.

### Breakout Rooms

1. Host creates breakout rooms via `POST /api/breakout/create` (`src/app/api/breakout/create/route.ts:13`), persisting `BreakoutSession`, `BreakoutRoom`, and `BreakoutAssignment` records and generating sub-room LiveKit tokens.
2. Host ends the session via `POST /api/breakout/end` (`src/app/api/breakout/end/route.ts:13`), marking `BreakoutSession.status = "ended"` and minting fresh main-room tokens.

**State Management:**
- Server state lives in PostgreSQL via Prisma (`src/lib/db.ts`).
- Client UI state is local React `useState` / `useRef` inside `MeetingLayout` (`src/components/MeetingRoom.tsx:165`), synchronized with the server via `setInterval` polling and LiveKit room events (`useParticipants`, `useTracks`, `useLocalParticipant`, `RoomEvent.DataReceived`).

## Key Abstractions

**`db` (Prisma Singleton):**
- Purpose: Prevents exhausting database connections during Next.js hot reloads in development.
- Examples: `src/lib/db.ts`
- Pattern: `globalThis.prismaGlobal` singleton pattern.

**`syncUser()`:**
- Purpose: Bridges Clerk authentication with the application's PostgreSQL `User` table without external webhooks.
- Examples: `src/lib/user.ts`
- Pattern: Calls `currentUser()` from `@clerk/nextjs/server`, queries `db.user.findUnique({ where: { clerkId } })`, and creates the record if missing.

**`MeetingRoom` / `MeetingLayout`:**
- Purpose: Encapsulates the entire live video conferencing experience (token lifecycle, media tracks, chat, lobby management, breakouts, recording).
- Examples: `src/components/MeetingRoom.tsx`
- Pattern: Outer wrapper fetches token and mounts `<LiveKitRoom />`; inner `MeetingLayout` consumes LiveKit React hooks.

## Entry Points

**Middleware:**
- Location: `src/middleware.ts`
- Triggers: Every non-static request and all `/api/*` routes.
- Responsibilities: Enforces Clerk authentication on protected routes.

**App Pages:**
- Location: `src/app/page.tsx` (landing), `src/app/dashboard/page.tsx` (dashboard), `src/app/room/[roomId]/page.tsx` (meeting), `src/app/room/[roomId]/lobby/page.tsx` (waiting room), `src/app/schedule/[id]/page.tsx` (schedule details)
- Triggers: Browser navigation.
- Responsibilities: Server-side auth/DB checks and rendering client UIs.

**API Routes:**
- Location: `src/app/api/**/route.ts`
- Triggers: `fetch()` calls from Client Components.
- Responsibilities: Database mutations, LiveKit token/egress operations, and polling endpoints.

## Architectural Constraints

- **Polling-Based Synchronization:** Waiting room admission (`src/app/room/[roomId]/lobby/page.tsx:62` every 3s) and host lobby/room status checks (`src/components/MeetingRoom.tsx:266` every 4s) rely on HTTP polling rather than WebSockets or SSE.
- **Global State:** `src/lib/db.ts` attaches `prismaGlobal` to `globalThis` in non-production environments.
- **Dynamic Rendering:** All API routes export `dynamic = "force-dynamic"`, and dynamic pages (`src/app/dashboard/page.tsx`, `src/app/room/[roomId]/page.tsx`, `src/app/schedule/[id]/page.tsx`) export `revalidate = 0` to bypass Next.js caching.
- **Build Configuration:** `next.config.mjs` sets `typescript: { ignoreBuildErrors: true }` and `eslint: { ignoreDuringBuilds: true }`, so type/lint errors do not block `next build`.

## Anti-Patterns

### Monolithic Client Component

**What happens:** `src/components/MeetingRoom.tsx` is 1,224 lines long and combines LiveKit connection management, video/screen-share grid rendering, chat, host lobby polling, breakout room management, broadcast messaging, and cloud recording controls in a single file.
**Why it's wrong:** Increases re-render scope, couples unrelated features, and makes maintenance and testing difficult.
**Do this instead:** Split `MeetingLayout` into focused feature components (e.g., `VideoGrid`, `ChatPanel`, `LobbyPanel`, `BreakoutModal`, `ControlBar`) under `src/components/meeting/`.

### Breakout Room Token Re-fetch Mismatch

**What happens:** In `src/components/MeetingRoom.tsx:341-346`, when `breakout_started` is received on the data channel, the client calls `fetchNewToken(data.livekitRoomName || data.roomName)`, which posts to `POST /api/livekit/token` (`src/app/api/livekit/token/route.ts:27`) — an endpoint that queries `db.room.findUnique({ where: { id: roomId } })` for a main `Room` UUID, not a `BreakoutRoom.livekitRoomName`.
**Why it's wrong:** `POST /api/livekit/token` returns `404 Room not found` for breakout room names, even though `POST /api/breakout/create` (`src/app/api/breakout/create/route.ts:96-102`) already generated and returned sub-room tokens in `tokenMap`.
**Do this instead:** Pass the pre-generated sub-room token directly in the `breakout_started` data payload (or add breakout room lookup support to `src/app/api/livekit/token/route.ts`).

## Error Handling

**Strategy:** Try/catch blocks in all API Route Handlers returning structured JSON `{ error: string }` with HTTP status codes (`400`, `401`, `403`, `404`, `500`), paired with `useToast()` notifications and `router.push("/dashboard")` fallbacks in Client Components.

**Patterns:**
- API routes check `const user = await syncUser()` and return `401 Unauthorized` if null.
- Host-only endpoints (`admit`, `breakout/create`, `breakout/end`, `recording/start`, `recording/stop`) verify `room.hostId === user.clerkId` and return `403 Forbidden` otherwise.
- Server pages (`src/app/dashboard/page.tsx`, `src/app/room/[roomId]/page.tsx`, `src/app/schedule/[id]/page.tsx`) use Next.js `redirect()` for unauthenticated or invalid states.

## Cross-Cutting Concerns

**Logging:** `console.error()` across API routes and client catch blocks; no centralized logging service.
**Validation:** Manual field presence checks in API route handlers (e.g., `if (!roomId)`, `if (!content)`); no schema validation library (e.g., Zod) is used.
**Authentication:** Handled at the edge by `clerkMiddleware` in `src/middleware.ts` and verified per-handler via `auth()` / `syncUser()` (`src/lib/user.ts`).

---

*Architecture analysis: 2026-12-29*
