# Codebase Structure

**Analysis Date:** 2026-12-29

## Directory Layout

```
WeMeet/
├── prisma/                     # Prisma ORM schema for PostgreSQL
│   └── schema.prisma
├── src/
│   ├── app/                    # Next.js 14 App Router pages & API routes
│   │   ├── (auth)/             # Clerk authentication route group
│   │   │   ├── sign-in/[[...sign-in]]/page.tsx
│   │   │   └── sign-up/[[...sign-up]]/page.tsx
│   │   ├── api/                # Dynamic REST API Route Handlers
│   │   │   ├── breakout/
│   │   │   │   ├── create/route.ts
│   │   │   │   └── end/route.ts
│   │   │   ├── livekit/
│   │   │   │   └── token/route.ts
│   │   │   ├── rooms/
│   │   │   │   ├── [id]/
│   │   │   │   │   ├── admit/[userId]/route.ts
│   │   │   │   │   ├── chat/route.ts
│   │   │   │   │   ├── join/route.ts
│   │   │   │   │   ├── recording/
│   │   │   │   │   │   ├── start/route.ts
│   │   │   │   │   │   └── stop/route.ts
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   └── schedule/
│   │   │       └── route.ts
│   │   ├── dashboard/          # Authenticated user dashboard
│   │   │   └── page.tsx
│   │   ├── fonts/              # Local Geist WOFF font files
│   │   ├── room/[roomId]/      # Meeting room & waiting lobby
│   │   │   ├── lobby/page.tsx
│   │   │   └── page.tsx
│   │   ├── schedule/[id]/      # Scheduled meeting details & invite link
│   │   │   └── page.tsx
│   │   ├── globals.css         # Tailwind CSS directives & theme variables
│   │   ├── layout.tsx          # Root layout (ClerkProvider, Inter font, Toaster)
│   │   └── page.tsx            # Public landing page
│   ├── components/             # React UI & feature components
│   │   ├── ui/                 # shadcn/ui (Radix + Base UI) primitives
│   │   ├── CopyButton.tsx
│   │   ├── MeetingRoom.tsx
│   │   ├── NewMeetingButton.tsx
│   │   └── ScheduleModal.tsx
│   ├── lib/                    # Shared server utilities & DB client
│   │   ├── db.ts
│   │   ├── user.ts
│   │   └── utils.ts
│   └── middleware.ts           # Clerk route protection middleware
├── components.json             # shadcn/ui configuration
├── next.config.mjs             # Next.js configuration
├── package.json                # Dependencies & npm scripts
├── postcss.config.mjs          # PostCSS configuration
├── tailwind.config.ts          # Tailwind CSS configuration
├── tsconfig.json               # TypeScript compiler options & `@/*` alias
└── .env                        # Environment variables (secrets, not committed)
```

## Directory Purposes

**`prisma/`:**
- Purpose: Defines the PostgreSQL data model and relations.
- Contains: `prisma/schema.prisma` with models `User`, `Room`, `Participant`, `BreakoutSession`, `BreakoutRoom`, `BreakoutAssignment`, `Message`, `Recording`, and `Schedule`.
- Key files: `prisma/schema.prisma`

**`src/app/`:**
- Purpose: Next.js 14 App Router entry points for both UI pages and backend API Route Handlers.
- Contains: Route groups (`(auth)`), dynamic routes (`[roomId]`, `[id]`, `[userId]`), `layout.tsx`, `globals.css`, and `api/**/route.ts`.
- Key files: `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/dashboard/page.tsx`, `src/app/room/[roomId]/page.tsx`

**`src/app/api/`:**
- Purpose: Server-side REST endpoints for room lifecycle, lobby admission, chat persistence, LiveKit token/egress, breakout rooms, and scheduling.
- Contains: `route.ts` files exporting `GET` and/or `POST` handlers with `export const dynamic = "force-dynamic"`.
- Key files: `src/app/api/rooms/route.ts`, `src/app/api/livekit/token/route.ts`, `src/app/api/breakout/create/route.ts`, `src/app/api/rooms/[id]/recording/start/route.ts`

**`src/components/`:**
- Purpose: Application-specific Client Components and reusable UI primitives.
- Contains: Feature components at top level (`MeetingRoom.tsx`, `ScheduleModal.tsx`, `NewMeetingButton.tsx`, `CopyButton.tsx`) and shadcn/ui primitives under `src/components/ui/`.
- Key files: `src/components/MeetingRoom.tsx`, `src/components/ScheduleModal.tsx`, `src/components/ui/button.tsx`, `src/components/ui/dialog.tsx`, `src/components/ui/toaster.tsx`

**`src/lib/`:**
- Purpose: Shared singletons, auth-to-DB sync helpers, and class-name utilities.
- Contains: Prisma client singleton (`src/lib/db.ts`), Clerk user sync (`src/lib/user.ts`), and Tailwind `cn()` helper (`src/lib/utils.ts`).
- Key files: `src/lib/db.ts`, `src/lib/user.ts`, `src/lib/utils.ts`

## Key File Locations

**Entry Points:**
- `src/middleware.ts`: Clerk auth gatekeeper for all non-public routes
- `src/app/layout.tsx`: Root HTML shell, `ClerkProvider`, dark theme, and `Toaster`
- `src/app/page.tsx`: Public landing page
- `src/app/dashboard/page.tsx`: Main authenticated dashboard

**Configuration:**
- `package.json`: Project scripts (`dev`, `build`, `start`, `lint`) and dependencies
- `tsconfig.json`: TypeScript `strict: true` and `@/*` → `./src/*` path alias
- `next.config.mjs`: Next.js build settings
- `components.json`: shadcn/ui (`base-nova` style, `@/components/ui`, `@/lib/utils`)
- `tailwind.config.ts`: Tailwind CSS theme configuration

**Core Logic:**
- `prisma/schema.prisma`: Database schema and enums (`RoomStatus`, `ParticipantRole`, `BreakoutStatus`)
- `src/lib/db.ts`: Global Prisma client (`db`)
- `src/lib/user.ts`: `syncUser()` Clerk-to-Prisma user provisioning
- `src/components/MeetingRoom.tsx`: LiveKit room connection, video grid, chat, lobby, breakouts, and recording UI

**Testing:**
- Not detected (no test runner config or `*.test.*` / `*.spec.*` files exist in the repository)

## Naming Conventions

**Files:**
- App Router pages: `page.tsx` inside route folders (`src/app/dashboard/page.tsx`)
- API routes: `route.ts` inside resource folders (`src/app/api/rooms/[id]/join/route.ts`)
- Feature components: `PascalCase.tsx` (`src/components/MeetingRoom.tsx`, `src/components/ScheduleModal.tsx`)
- UI primitives (`src/components/ui/`): `kebab-case.tsx` (`src/components/ui/dropdown-menu.tsx`, `src/components/ui/scroll-area.tsx`)
- Utilities/lib: `lowercase.ts` (`src/lib/db.ts`, `src/lib/user.ts`, `src/lib/utils.ts`)

**Directories:**
- Route segments: `kebab-case` (`sign-in`, `sign-up`) or Next.js dynamic brackets (`[roomId]`, `[id]`, `[userId]`, `[[...sign-in]]`)
- Route groups: parenthesized (`(auth)`)

## Where to Add New Code

**New Feature Page:**
- Page component: `src/app/<feature>/page.tsx` (Server Component calling `auth()` and `syncUser()` if authenticated; add public paths to `isPublicRoute` in `src/middleware.ts` if unauthenticated)
- Feature client components: `src/components/<FeatureName>.tsx`

**New API Endpoint:**
- Route handler: `src/app/api/<resource>/route.ts` (export `dynamic = "force-dynamic"`, authenticate via `syncUser()`, query via `db` from `@/lib/db`)

**New UI Primitive (shadcn/ui):**
- Component file: `src/components/ui/<primitive>.tsx` (configured via `components.json`)

**Shared Server/Client Helpers:**
- Server/shared helpers: `src/lib/<name>.ts` (import via `@/lib/<name>`)

**Database Models:**
- Schema definition: `prisma/schema.prisma` (run `npx prisma generate` via `npm run build` or Prisma CLI after edits)

## Special Directories

**`.next/`:**
- Purpose: Next.js build and dev server output.
- Generated: Yes (by `next dev` / `next build`).
- Committed: No (`.gitignore`).

**`node_modules/`:**
- Purpose: Installed npm packages and generated Prisma client.
- Generated: Yes (`npm install` / `prisma generate`).
- Committed: No (`.gitignore`).

**`.env`:**
- Purpose: Local environment configuration (Clerk, Neon PostgreSQL, LiveKit, Cloudflare R2).
- Generated: No (manual local file).
- Committed: No (`.gitignore`).

---

*Structure analysis: 2026-12-29*
