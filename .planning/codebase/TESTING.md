# Testing Patterns

**Analysis Date:** 2026-12-29

## Test Framework

**Runner:**
- No test runner is installed or configured in `package.json`.
- No Jest (`jest.config.*`), Vitest (`vitest.config.*`), Playwright (`playwright.config.*`), or Cypress configuration exists in the repository.

**Assertion Library:**
- None configured.

**Available Verification Commands:**
```bash
npm run lint           # Run Next.js ESLint checks (next lint)
npx tsc --noEmit       # Run TypeScript type-checking (strict mode)
npm run build          # Generate Prisma client and run Next.js production build
```

Note: `next.config.mjs` sets `typescript.ignoreBuildErrors: true` and `eslint.ignoreDuringBuilds: true`, so `npm run build` will succeed even when type or lint errors exist. Run `npm run lint` and `npx tsc --noEmit` separately for verification.

## Test File Organization

**Location:**
- No test files (`*.test.*` or `*.spec.*`) exist anywhere in `src/` or `prisma/`.

**Recommended Structure (when adding tests):**
- Co-locate unit tests alongside modules or place them in a dedicated `__tests__/` directory matching `src/` structure:
```text
src/
├── lib/
│   ├── utils.ts
│   └── utils.test.ts
├── app/
│   └── api/
│       └── rooms/
│           ├── route.ts
│           └── route.test.ts
└── components/
    ├── CopyButton.tsx
    └── CopyButton.test.tsx
```

## Test Structure

**Suite Organization:**
- Not applicable — no existing test suites in the codebase.

## Mocking

**Framework:** None configured.

**Boundaries to Mock (when introducing tests):**
- Clerk authentication (`@clerk/nextjs/server` `currentUser`, `auth`) used in `src/lib/user.ts`, `src/app/dashboard/page.tsx`, and `src/app/room/[roomId]/page.tsx`.
- Prisma client (`db` from `@/lib/db`) across all `src/app/api/**/route.ts` handlers and Server Components.
- LiveKit Server SDK (`AccessToken`, `EgressClient` from `livekit-server-sdk`) in `src/app/api/livekit/token/route.ts`, `src/app/api/breakout/create/route.ts`, and `src/app/api/rooms/[id]/recording/start/route.ts`.
- LiveKit React hooks (`useTracks`, `useParticipants`, `useLocalParticipant` from `@livekit/components-react`) in `src/components/MeetingRoom.tsx`.
- Next.js navigation (`useRouter`, `redirect` from `next/navigation`) in client components and Server Components.

**What NOT to Mock:**
- Pure utility functions such as `cn()` in `src/lib/utils.ts`.

## Fixtures and Factories

**Test Data:**
- None present. Database models for test fixtures are defined in `prisma/schema.prisma` (`User`, `Room`, `Participant`, `BreakoutSession`, `BreakoutRoom`, `BreakoutAssignment`, `Message`, `Recording`, `Schedule`).

## Coverage

**Requirements:** None enforced.

**View Coverage:** Not configured.

## Test Types

**Unit Tests:**
- Not used.

**Integration Tests:**
- Not used.

**E2E Tests:**
- Not used.

## Verification Checklist (Current State)

Because no automated test suite exists, quality verification currently relies on:
1. `npm run lint` — verifies ESLint rules from `.eslintrc.json` (`next/core-web-vitals`, `next/typescript`).
2. `npx tsc --noEmit` — verifies strict TypeScript compilation from `tsconfig.json`.
3. Manual testing via `npm run dev` against Clerk, Neon PostgreSQL (via `prisma/schema.prisma`), LiveKit Cloud, and Cloudflare R2.

---

*Testing analysis: 2026-12-29*
