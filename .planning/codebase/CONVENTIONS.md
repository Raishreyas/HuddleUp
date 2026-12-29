# Coding Conventions

**Analysis Date:** 2026-12-29

## Naming Patterns

**Files:**
- App Router pages and layouts use Next.js lowercase conventions: `page.tsx`, `layout.tsx`, `route.ts` (e.g., `src/app/dashboard/page.tsx`, `src/app/api/rooms/route.ts`).
- Dynamic route segments use bracket notation: `[id]`, `[roomId]`, `[userId]`, and catch-all Clerk auth routes use `[[...sign-in]]` / `[[...sign-up]]` (e.g., `src/app/room/[roomId]/page.tsx`, `src/app/api/rooms/[id]/admit/[userId]/route.ts`).
- Feature components use PascalCase: `MeetingRoom.tsx`, `NewMeetingButton.tsx`, `ScheduleModal.tsx`, `CopyButton.tsx` in `src/components/`.
- shadcn/ui primitives use lowercase kebab-case: `button.tsx`, `scroll-area.tsx`, `dropdown-menu.tsx`, `use-toast.ts` in `src/components/ui/`.
- Shared library utilities use lowercase: `db.ts`, `user.ts`, `utils.ts` in `src/lib/`.

**Functions:**
- Use `camelCase` for utility functions, API helpers, and event handlers: `syncUser()` (`src/lib/user.ts`), `cn()` (`src/lib/utils.ts`), `handleNewMeeting()`, `handleCopy()`, `fetchToken()`.
- Use `PascalCase` for React Server and Client Components: `DashboardPage`, `RoomPage`, `MeetingRoom`, `CopyButton`, `NewMeetingButton`.
- Use uppercase HTTP method names for Next.js Route Handlers: `GET`, `POST` (e.g., `src/app/api/schedule/route.ts`).

**Variables:**
- Use `camelCase` for local variables and state: `roomName`, `isHost`, `currentUserParticipant`, `activeRecording`, `upcomingSchedules`.
- Use `UPPER_SNAKE_CASE` for environment variables accessed via `process.env`: `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `NEXT_PUBLIC_LIVEKIT_URL`, `CLOUDFLARE_R2_ACCOUNT_ID`.

**Types & Interfaces:**
- Use `PascalCase` for TypeScript interfaces: `PageProps` (`src/app/room/[roomId]/page.tsx`), `CopyButtonProps` (`src/components/CopyButton.tsx`), `MeetingRoomProps` (`src/components/MeetingRoom.tsx`).
- Use `interface` for component props (`interface CopyButtonProps { text: string; }`) and inline object types for route handler params (`{ params }: { params: { id: string } }`).
- Prisma enums use `PascalCase` names with lowercase string values: `RoomStatus` (`waiting`, `active`, `ended`), `ParticipantRole` (`host`, `participant`), `BreakoutStatus` (`active`, `ended`) in `prisma/schema.prisma`.

## Code Style

**Formatting:**
- No Prettier or Biome configuration file is present; formatting is editor-driven.
- Use 2-space indentation across TypeScript, TSX, JSON, and Prisma files.
- Use double quotes (`"..."`) for strings and JSX attributes.
- Use semicolons consistently in `src/app/`, `src/lib/`, and feature components (`src/components/MeetingRoom.tsx`, `src/components/CopyButton.tsx`). Note that generated shadcn/ui primitives in `src/components/ui/button.tsx` omit semicolons.

**Linting & Type Checking:**
- ESLint configuration is defined in `.eslintrc.json` extending `["next/core-web-vitals", "next/typescript"]`, run via `npm run lint` (`next lint`).
- TypeScript is configured in `tsconfig.json` with `"strict": true`, `"noEmit": true`, and `"moduleResolution": "bundler"`.
- **Important build configuration:** `next.config.mjs` sets `typescript: { ignoreBuildErrors: true }` and `eslint: { ignoreDuringBuilds: true }`, meaning `next build` does not enforce type or lint checks automatically. Always run `npm run lint` and `npx tsc --noEmit` explicitly before considering changes complete.
- Some API routes use `catch (error: any)` (e.g., `src/app/api/rooms/route.ts`, `src/app/api/rooms/[id]/recording/start/route.ts`), which triggers `@typescript-eslint/no-explicit-any` under `next/typescript` unless avoided; prefer `catch (error)` with `error instanceof Error` narrowing.

## Import Organization

**Order:**
1. Next.js and React core imports (`import { useState } from "react"`, `import { NextResponse } from "next/server"`, `import { redirect } from "next/navigation"`).
2. Third-party SDKs and UI icon libraries (`@clerk/nextjs`, `@livekit/components-react`, `livekit-server-sdk`, `lucide-react`).
3. Internal `@/*` path-aliased modules (`@/lib/user`, `@/lib/db`, `@/components/ui/button`, `@/components/ui/use-toast`).
4. Relative imports (`./db`, `./globals.css`).

**Path Aliases:**
- Use `@/*` mapped to `./src/*` in `tsconfig.json` (also mirrored in `components.json` for shadcn/ui: `@/components`, `@/components/ui`, `@/lib`, `@/lib/utils`).

## Error Handling

**API Routes (`src/app/api/**/route.ts`):**
- Wrap the entire handler body in `try { ... } catch (error) { ... }`.
- Authenticate at the top via `await syncUser()` from `@/lib/user` and return `NextResponse.json({ error: "Unauthorized" }, { status: 401 })` if `null`.
- Validate required fields and permissions early, returning explicit HTTP status codes:
  - `400` for missing fields or invalid state (`src/app/api/livekit/token/route.ts`, `src/app/api/rooms/[id]/recording/start/route.ts`).
  - `403` for non-host or unadmitted participant access (`src/app/api/breakout/create/route.ts`, `src/app/api/livekit/token/route.ts`).
  - `404` when a Prisma record is not found (`src/app/api/rooms/[id]/route.ts`).
  - `500` for missing server env credentials or unexpected exceptions.
- Log caught errors with `console.error("Error <action>:", error);` before returning `{ error: "Internal Server Error" }`.

**Client Components (`src/components/*.tsx`):**
- Wrap `fetch()` calls in `try / catch / finally` blocks, managing a `loading` boolean state.
- Check `if (!response.ok) { throw new Error(...); }` before parsing JSON.
- Surface failures to the user with `toast({ title: "Error", description: "...", variant: "destructive" })` from `@/components/ui/use-toast` and log details via `console.error`.

## Logging

**Framework:** Standard `console.error` (no structured logger such as Pino or Winston is installed).

**Patterns:**
- Log contextual error messages in catch blocks: `console.error("Error creating room:", error);` (`src/app/api/rooms/route.ts`), `console.error("Token fetch error:", error);` (`src/components/MeetingRoom.tsx`).

## Comments

**When to Comment:**
- Use concise single-line `//` comments to mark logical sections in API routes and Server Components (e.g., `// Create Room`, `// Verify host`, `// Fetch upcoming scheduled meetings`).
- Document non-obvious Next.js directives inline, such as `export const revalidate = 0; // Disable caching to ensure fresh DB records are always loaded` (`src/app/dashboard/page.tsx`).

**JSDoc/TSDoc:**
- Not used in `src/`; rely on TypeScript interfaces and inline comments instead.

## Component & Route Design

**Server vs. Client Components:**
- Page files (`src/app/dashboard/page.tsx`, `src/app/room/[roomId]/page.tsx`) are `async` React Server Components that check Clerk `auth()`, call `syncUser()`, query Prisma directly via `db`, and `redirect()` on unauthenticated or unauthorized access.
- Interactive components (`src/components/MeetingRoom.tsx`, `src/components/NewMeetingButton.tsx`, `src/components/CopyButton.tsx`) declare `"use client";` on line 1.
- API route handlers export `export const dynamic = "force-dynamic";` at the top of `route.ts` to opt out of static caching.
- Server-rendered pages that query mutable Prisma state export `export const revalidate = 0;`.

**Database Access:**
- Always import the singleton `db` from `@/lib/db` rather than instantiating `new PrismaClient()` directly. `src/lib/db.ts` caches the client on `globalThis.prismaGlobal` in non-production environments to prevent connection exhaustion during Next.js hot reloads.

## Module Design

**Exports:**
- Feature components in `src/components/` use default exports (`export default function MeetingRoom(...)`).
- UI primitives in `src/components/ui/` and utilities in `src/lib/` use named exports (`export { Button, buttonVariants }`, `export const db`, `export async function syncUser()`).

**Barrel Files:**
- Not used; import directly from specific component or utility file paths (e.g., `@/components/ui/button`, `@/lib/db`).

---

*Convention analysis: 2026-12-29*
