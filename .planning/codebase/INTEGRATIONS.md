# External Integrations

**Analysis Date:** 2026-12-29

## APIs & External Services

**Real-Time Video & Audio (WebRTC):**
- LiveKit - Real-time video conferencing, audio/video tracks, data channel chat/signals, breakout sub-rooms, and server-side room composite recording (Egress)
  - SDK/Client: `livekit-server-sdk` `^2.15.5` (server), `@livekit/components-react` `^2.9.21` and `livekit-client` `^2.20.0` (client)
  - Server usage: `AccessToken` JWT generation in `src/app/api/livekit/token/route.ts`, `src/app/api/breakout/create/route.ts`, and `src/app/api/breakout/end/route.ts`; `EgressClient` (`startRoomCompositeEgress`, `stopEgress`) in `src/app/api/rooms/[id]/recording/start/route.ts` and `src/app/api/rooms/[id]/recording/stop/route.ts`
  - Client usage: `LiveKitRoom`, `RoomAudioRenderer`, `VideoTrack`, and room hooks in `src/components/MeetingRoom.tsx`
  - Auth: `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `NEXT_PUBLIC_LIVEKIT_URL`

## Data Storage

**Databases:**
- PostgreSQL (Neon referenced in `src/app/layout.tsx` metadata)
  - Connection: `DATABASE_URL` (`prisma/schema.prisma`)
  - Client: `@prisma/client` `^5.22.0` instantiated as a global singleton in `src/lib/db.ts`
  - Schema: `User`, `Room`, `Participant`, `BreakoutSession`, `BreakoutRoom`, `BreakoutAssignment`, `Message`, `Recording`, `Schedule` (`prisma/schema.prisma`)

**File Storage:**
- Cloudflare R2 (S3-compatible object storage) - Stores MP4 room composite recordings written directly by LiveKit Egress
  - Endpoint pattern: `https://${CLOUDFLARE_R2_ACCOUNT_ID}.r2.cloudflarestorage.com` (`src/app/api/rooms/[id]/recording/start/route.ts`)
  - Object URL stored in `Recording.r2Url`: `https://${r2Bucket}.${r2AccountId}.r2.cloudflarestorage.com/recordings/${roomId}-${timestamp}.mp4`
  - Auth: `CLOUDFLARE_R2_ACCOUNT_ID`, `CLOUDFLARE_R2_ACCESS_KEY`, `CLOUDFLARE_R2_SECRET_KEY`, `CLOUDFLARE_R2_BUCKET_NAME`
  - Note: `@aws-sdk/client-s3` `^3.1075.0` is listed in `package.json`, though no files in `src/` currently import it

**Caching:**
- None (no Redis or external cache client detected)

## Authentication & Identity

**Auth Provider:**
- Clerk (`@clerk/nextjs` `^5.7.6`)
  - Implementation: `ClerkProvider` wraps the root layout with dark slate theme variables (`src/app/layout.tsx`)
  - Route protection: `clerkMiddleware` protects all non-public routes except `/`, `/sign-in(.*)`, and `/sign-up(.*)` (`src/middleware.ts`)
  - Auth pages: `src/app/(auth)/sign-in/[[...sign-in]]/page.tsx` and `src/app/(auth)/sign-up/[[...sign-up]]/page.tsx`
  - User provisioning: `syncUser()` in `src/lib/user.ts` reads `currentUser()` from `@clerk/nextjs/server` and lazily upserts a `User` record in PostgreSQL keyed by `clerkId`

## Monitoring & Observability

**Error Tracking:**
- None (no Sentry, Datadog, or external APM SDK detected)

**Logs:**
- Standard `console.error` logging in API route `catch` blocks (e.g., `src/app/api/livekit/token/route.ts`, `src/app/api/rooms/[id]/recording/start/route.ts`)

## CI/CD & Deployment

**Hosting:**
- Configured for standard Next.js Node.js hosting (`next build` / `next start` in `package.json`; Vercel mentioned in `README.md`)

**CI Pipeline:**
- None (no `.github/workflows` or CI configuration files detected)

## Environment Configuration

**Required env vars (observed in `prisma/schema.prisma` and `src/`):**
- `DATABASE_URL` - PostgreSQL connection string (`prisma/schema.prisma`)
- `LIVEKIT_API_KEY` - LiveKit server API key (`src/app/api/livekit/token/route.ts`, `src/app/api/breakout/create/route.ts`, `src/app/api/breakout/end/route.ts`, `src/app/api/rooms/[id]/recording/start/route.ts`, `src/app/api/rooms/[id]/recording/stop/route.ts`)
- `LIVEKIT_API_SECRET` - LiveKit server API secret
- `NEXT_PUBLIC_LIVEKIT_URL` - LiveKit WebSocket/server URL (`src/app/api/livekit/token/route.ts`, `src/app/api/rooms/[id]/recording/start/route.ts`, `src/app/api/rooms/[id]/recording/stop/route.ts`)
- `CLOUDFLARE_R2_ACCOUNT_ID` - Cloudflare R2 account ID (`src/app/api/rooms/[id]/recording/start/route.ts`)
- `CLOUDFLARE_R2_ACCESS_KEY` - Cloudflare R2 S3 access key (`src/app/api/rooms/[id]/recording/start/route.ts`)
- `CLOUDFLARE_R2_SECRET_KEY` - Cloudflare R2 S3 secret key (`src/app/api/rooms/[id]/recording/start/route.ts`)
- `CLOUDFLARE_R2_BUCKET_NAME` - Cloudflare R2 target bucket (`src/app/api/rooms/[id]/recording/start/route.ts`)
- Clerk env vars (consumed internally by `@clerk/nextjs`)

**Secrets location:**
- `.env` file present in project root (gitignored; contents not read)

## Webhooks & Callbacks

**Incoming:**
- None detected (user sync is performed lazily on authenticated requests via `syncUser()` in `src/lib/user.ts`, not via Clerk webhooks)

**Outgoing:**
- LiveKit Egress S3 upload from LiveKit Cloud/Server to Cloudflare R2 configured per recording start request in `src/app/api/rooms/[id]/recording/start/route.ts`

---

*Integration audit: 2026-12-29*
