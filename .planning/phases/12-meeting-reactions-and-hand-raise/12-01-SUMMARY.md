---
phase: 12-meeting-reactions-and-hand-raise
plan: 01
subsystem: ui
tags: [react, lucide-react, meeting-ui, reactions, hand-raise]
requires: []
provides:
  - FloatingReaction interface and REACTION_EMOJIS constant in src/components/meeting/types.ts
  - Reaction picker popover, hand-raise toggle, and raisedHandCount badge in src/components/meeting/ControlBar.tsx
  - Raised-hand tile badges and pointer-events-none floating reaction overlay in src/components/meeting/VideoGrid.tsx
  - Header raised-hand count summary and per-participant raised-hand badge in src/components/meeting/ParticipantsSidebar.tsx
affects: [meeting-room]
tech-stack:
  added: []
  patterns: [optional-props-for-backwards-compatibility, pointer-events-none-overlay]
key-files:
  created: []
  modified:
    - src/components/meeting/types.ts
    - src/components/meeting/ControlBar.tsx
    - src/components/meeting/VideoGrid.tsx
    - src/components/meeting/ParticipantsSidebar.tsx
decisions:
  - Kept all new props on ControlBar, VideoGrid, and ParticipantsSidebar optional with safe defaults to preserve backwards compatibility before MeetingRoom wiring.
metrics:
  tasks: 3
  commits: 0
  completed: "2026-12-30"
status: complete
coverage:
  - deliverable: "REACTION_EMOJIS and FloatingReaction contract"
    covered: true
    verification:
      - command: "npx tsc --noEmit"
        outcome: pass
  - deliverable: "ControlBar reaction picker, hand-raise toggle, and raisedHandCount badge"
    covered: true
    verification:
      - command: "npx tsc --noEmit"
        outcome: pass
      - command: "npm run lint"
        outcome: pass
  - deliverable: "VideoGrid raised-hand badges and floating reactions overlay"
    covered: true
    verification:
      - command: "npx tsc --noEmit"
        outcome: pass
      - command: "npm run lint"
        outcome: pass
  - deliverable: "ParticipantsSidebar raised-hand header count and participant indicator"
    covered: true
    verification:
      - command: "npx tsc --noEmit"
        outcome: pass
      - command: "npm run lint"
        outcome: pass
---

# Phase 12 Plan 01: Meeting Reactions and Hand Raise UI Summary

Added the `FloatingReaction` / `REACTION_EMOJIS` data contract and presentational reaction & hand-raise UI across `ControlBar`, `VideoGrid`, and `ParticipantsSidebar`.

## Accomplishments

- **Task 1 (`types.ts`, `ControlBar.tsx`):** Exported `REACTION_EMOJIS` (`["👍", "👏", "❤️", "😂", "🎉", "😮"] as const`) and `FloatingReaction` from `src/components/meeting/types.ts`. Added `isHandRaised`, `raisedHandCount`, `onToggleHandRaise`, and `onSendReaction` optional props to `ControlBar.tsx`, along with the reaction picker popover (`Send reaction` / `React with <emoji>`), hand-raise toggle button (`Raise hand` / `Lower hand` with amber active styling), and amber `raisedHandCount` badge on the `Participants` button.
- **Task 2 (`VideoGrid.tsx`):** Added optional `raisedHands?: Set<string>` and `floatingReactions?: FloatingReaction[]` props, a `RaisedHandBadge` helper rendered on remote, self-alone, PiP, and screen-share strip tiles, and a `pointer-events-none` floating reaction overlay.
- **Task 3 (`ParticipantsSidebar.tsx`):** Added optional `raisedHands?: Set<string>` prop, a header `{raisedHandCount} raised` amber summary pill when `raisedHandCount > 0`, and a per-participant `Hand` badge (`${displayName} hand raised`) next to mic/camera status icons.

## Verification

- `npx tsc --noEmit`: Passed (exit code 0).
- `npm run lint`: Passed (`No ESLint warnings or errors`, exit code 0).

## Deviations from Plan

None - plan executed as written. No git commits were created (`auto_commit: false`).

## Self-Check: PASSED
