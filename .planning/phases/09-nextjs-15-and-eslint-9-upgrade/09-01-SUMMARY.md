---
phase: 09-nextjs-15-and-eslint-9-upgrade
plan: 01
subsystem: toolchain
tags: [nextjs, eslint, flat-config, upgrade]
status: complete
requires: []
provides:
  - "Next.js 15.5.31 and eslint-config-next 15.5.31 installed cleanly without --legacy-peer-deps"
  - "ESLint 9.39.5 installed with FlatCompat eslint.config.mjs replacing .eslintrc.json"
affects: [09-02]
key-files:
  created:
    - eslint.config.mjs
  modified:
    - package.json
    - package-lock.json
    - tsconfig.json
  deleted:
    - .eslintrc.json
decisions:
  - "Kept react and react-dom at ^18 (18.3.1 installed) and @clerk/nextjs at ^5.7.6 (no peer dependency conflict with next@15.5.31)."
  - "Used FlatCompat from @eslint/eslintrc in eslint.config.mjs because eslint-config-next@15.5.31 exports legacy eslintrc configs."
coverage:
  - deliverable: "Upgrade next and eslint-config-next to ^15.5.0 and eslint to ^9 without --legacy-peer-deps"
    covered: true
    verification:
      - command: "node -e \"const n = require('./node_modules/next/package.json').version; const e = require('./node_modules/eslint/package.json').version; const ecn = require('./node_modules/eslint-config-next/package.json').version; const r = require('./node_modules/react/package.json').version; const rd = require('./node_modules/react-dom/package.json').version; console.log({ next: n, eslint: e, eslintConfigNext: ecn, react: r, reactDom: rd });\""
        result: pass
  - deliverable: "Migrate .eslintrc.json to eslint.config.mjs and verify npm run lint exits 0"
    covered: true
    verification:
      - command: "npm run lint"
        result: pass
---

# Phase 9 Plan 1: Next.js 15.5 & ESLint 9 Upgrade Summary

Upgraded `next` (`15.5.31`), `eslint-config-next` (`15.5.31`), and `eslint` (`9.39.5`) cleanly without `--legacy-peer-deps`, keeping `react` and `react-dom` on `^18` (`18.3.1`), and migrated `.eslintrc.json` to ESLint 9 flat config (`eslint.config.mjs`).

## Accomplishments

- **Task 1 — Dependency Upgrade:** Installed `next@^15.5.0` (`15.5.31`), `eslint-config-next@^15.5.0` (`15.5.31`), and `eslint@^9` (`9.39.5`) without `--legacy-peer-deps`. Verified `react` (`18.3.1`), `react-dom` (`18.3.1`), and `@clerk/nextjs` (`^5.7.6`) resolved cleanly with no peer dependency conflicts.
- **Task 2 — ESLint 9 Flat Config Migration:** Inspected `node_modules/eslint-config-next/package.json` (uses legacy `index.js` eslintrc config), created `eslint.config.mjs` using `FlatCompat` from `@eslint/eslintrc` extending `next/core-web-vitals` and `next/typescript` with `.next/**`, `out/**`, `build/**`, `next-env.d.ts`, and `node_modules/**` ignored, and deleted `.eslintrc.json`.
- **Verification:** Ran `npm run lint` (`next lint`), which exited `0` with `✔ No ESLint warnings or errors`.

## Deviations from Plan

1. **`tsconfig.json` auto-updated by `next lint`:** Running `next lint` automatically set `target` to `ES2017` in `tsconfig.json`.
2. **`@eslint/eslintrc` not added to `package.json` `devDependencies`:** `npm install -D @eslint/eslintrc` timed out waiting for unsandboxed permission approval, and `npm install -D @eslint/eslintrc --offline` failed with `ENOTCACHED`. `@eslint/eslintrc` is already present in `node_modules/@eslint/eslintrc` as a transitive dependency of `eslint@9.39.5`, so `eslint.config.mjs` and `npm run lint` work cleanly; if a direct devDependency entry is desired later, run `npm install -D @eslint/eslintrc`.

## Verification

- Installed versions: `next: 15.5.31`, `eslint-config-next: 15.5.31`, `eslint: 9.39.5`, `react: 18.3.1`, `react-dom: 18.3.1`
- `.eslintrc.json` removed; `eslint.config.mjs` created
- `npm run lint` exited `0` (`✔ No ESLint warnings or errors`)

## Self-Check: PASSED
