# Notes for AI agents working on Fun Bit

Read these first, in this order:
1. `docs/PROGRESS.md`: which phase we are in and what is done. **Update it at the end of every phase.**
2. `docs/ARCHITECTURE.md`: how the code is organized and how data flows.
3. `docs/DECISIONS.md`: every place where we chose something the spec did not settle. **Add to it** when you decide something.
4. `docs/handoff/SPEC.md` and `docs/handoff/PROMPT.md`: the original rules and brief. **Read-only**, never edit anything in `docs/handoff/`.

## Hard rules
- **Do not redesign.** The look comes from `docs/handoff/design/party.css`, `template.html` and `screens/`. Recreate it exactly.
- **The server decides everything.** Clients only send actions. Rules are pure functions with tests.
- **`viewFor` is the only path for room data to a browser.** Never send a secret and hide it in the client.
- **One folder per game** under `games/`. Shared code goes in `core/` and must not import from `games/<id>/`.
- **No server timers.** Deadlines are timestamps checked on every action.
- **Storage only through `RoomStore`** (memory locally, Redis on Vercel). Never rely on process memory in production.
- Work phase by phase. After each phase, stop, explain to the user in simple words how to test it, and wait for their OK.
- Do not start on Vercel (phase 6) until the user says it works locally. Ask before creating anything that could cost money.

## Commands
- `npm run dev`: dev server on all interfaces, prints the phone address
- `npm test`: unit tests (Vitest)
- `npm run test:e2e`: Playwright with several browsers, uses the running dev server
- `npm run typecheck`: TypeScript strict check
- `npm run build`: production build

## Stack
Next.js 16 (App Router), React 19, TypeScript 7 strict, Vitest. No UI library, no Tailwind.
Fonts: Jersey 10 + Nunito via `next/font` (`app/layout.tsx`). Import alias `@/` = repo root.
