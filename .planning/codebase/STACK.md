# Technology Stack

**Analysis Date:** 2026-12-29

## Languages

**Primary:**
- TypeScript `^5` (`tsconfig.json`, `strict: true`) - Application pages, API route handlers, React components, Prisma client wrapper, and Next.js middleware (`src/**/*.ts`, `src/**/*.tsx`)

**Secondary:**
- CSS (Tailwind CSS directives and CSS custom properties) - Global styles and OKLCH design tokens (`src/app/globals.css`)
- JavaScript (ESM) - Next.js and PostCSS configuration (`next.config.mjs`, `postcss.config.mjs`)

## Runtime

**Environment:**
- Node.js `v24.11.0` (observed local runtime; `@types/node` `^20`)

**Package Manager:**
- npm `9.8.1`
- Lockfile: `package-lock.json` present (394,213 bytes)

## Frameworks

**Core:**
- Next.js `14.2.35` (App Router) - Full-stack React framework with server components, dynamic route handlers (`src/app/api/**`), and edge/server middleware (`src/middleware.ts`)
- React `^18` / React DOM `^18` - UI rendering and client interactivity (`src/app/**`, `src/components/**`)

**Testing:**
- Not detected (no test runner config or test files in `package.json` or `src/`)

**Build/Dev:**
- Prisma CLI `^5.22.0` - ORM code generation (`prisma generate` runs in `npm run build` in `package.json`) and schema management (`prisma/schema.prisma`)
- Tailwind CSS `^3.4.1` with PostCSS `^8` (`tailwind.config.ts`, `postcss.config.mjs`) - Utility-first styling
- ESLint `^8` with `eslint-config-next` `14.2.35` (`.eslintrc.json` extending `next/core-web-vitals` and `next/typescript`)
- `shadcn` `^4.11.0` (`components.json`, style `base-nova`, `rsc: true`, `tsx: true`) - UI component scaffolding

## Key Dependencies

**Critical:**
- `@prisma/client` `^5.22.0` - PostgreSQL database client singleton (`src/lib/db.ts`)
- `@clerk/nextjs` `^5.7.6` - Authentication provider, route protection middleware (`src/middleware.ts`), and user session sync (`src/lib/user.ts`)
- `livekit-server-sdk` `^2.15.5` - Server-side `AccessToken` minting and `EgressClient` room recording control (`src/app/api/livekit/token/route.ts`, `src/app/api/breakout/create/route.ts`, `src/app/api/breakout/end/route.ts`, `src/app/api/rooms/[id]/recording/start/route.ts`, `src/app/api/rooms/[id]/recording/stop/route.ts`)
- `@livekit/components-react` `^2.9.21` and `livekit-client` `^2.20.0` - WebRTC room connection, audio/video track hooks, and media rendering (`src/components/MeetingRoom.tsx`)

**UI & Styling:**
- `@base-ui/react` `^1.6.0` - Base UI button primitive (`src/components/ui/button.tsx`)
- `@radix-ui/react-dialog` `^1.1.17`, `@radix-ui/react-dropdown-menu` `^2.1.18`, `@radix-ui/react-scroll-area` `^1.2.12`, `@radix-ui/react-separator` `^1.1.10`, `@radix-ui/react-tabs` `^1.1.15`, `@radix-ui/react-toast` `^1.2.17` - Accessible UI primitives (`src/components/ui/*.tsx`)
- `lucide-react` `^1.21.0` - Icon library (`src/components/MeetingRoom.tsx`, `components.json`)
- `class-variance-authority` `^0.7.1`, `clsx` `^2.1.1`, `tailwind-merge` `^3.6.0`, `tw-animate-css` `^1.4.0` - Class composition and animation utilities (`src/lib/utils.ts`)

**Infrastructure (declared):**
- `@aws-sdk/client-s3` `^3.1075.0` - S3-compatible client declared in `package.json` (not currently imported in `src/`; LiveKit Egress handles direct S3/R2 uploads)

## Configuration

**Environment:**
- `.env` file present in project root (contains environment configuration)
- Required variables referenced in code: `DATABASE_URL` (`prisma/schema.prisma`), `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `NEXT_PUBLIC_LIVEKIT_URL`, `CLOUDFLARE_R2_ACCOUNT_ID`, `CLOUDFLARE_R2_ACCESS_KEY`, `CLOUDFLARE_R2_SECRET_KEY`, `CLOUDFLARE_R2_BUCKET_NAME` (`src/app/api/**`), plus Clerk environment variables consumed by `@clerk/nextjs`

**Build:**
- `next.config.mjs` - Sets `typescript.ignoreBuildErrors: true` and `eslint.ignoreDuringBuilds: true`
- `tsconfig.json` - `strict: true`, `moduleResolution: "bundler"`, `jsx: "preserve"`, path alias `@/*` -> `./src/*`
- `tailwind.config.ts` - Scans `./src/pages/**`, `./src/components/**`, `./src/app/**`; maps CSS variables (`--background`, `--foreground`, `--primary`, etc.)
- `postcss.config.mjs` - Configures `tailwindcss` plugin
- `.eslintrc.json` - Extends `next/core-web-vitals` and `next/typescript`
- `components.json` - shadcn/ui configuration (`baseColor: "neutral"`, `cssVariables: true`, `iconLibrary: "lucide"`)

## Platform Requirements

**Development:**
- Node.js with npm (`npm run dev` starts Next.js dev server)
- Accessible PostgreSQL database (`DATABASE_URL`)
- LiveKit server/cloud credentials and Clerk application keys

**Production:**
- Build command: `npm run build` (`prisma generate && next build` in `package.json`)
- Start command: `npm run start` (`next start` in `package.json`)
- Deployment target: Node.js-compatible Next.js hosting (e.g., Vercel per `README.md`)

---

*Stack analysis: 2026-12-29*
