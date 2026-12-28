# Progress

Phases come from `docs/handoff/PROMPT.md`. After each phase the user tests it and says OK.

| Phase | What | Status |
|---|---|---|
| 0 | Clean repo, Next.js setup, folder structure, docs | ✅ Done |
| 1 | Rules: `games/big-brain-board/rules` + `view`, with tests | ⏳ Next |
| 2 | Lobby: name, avatar, host/join, teams, settings, kick, leave, reconnect | — |
| 3 | Board maker: question types, media, examples, final, save/load/files | — |
| 4 | Game: full round, final bet, winner, sounds, reactions, TV | — |
| 5 | Check: Playwright multi-browser tests, screenshot comparison | — |
| 6 | Vercel: Redis, Blob, env vars, deploy (only after user OK) | — |

## Log
- **2026-12-28** Phase 0: removed the CRA starter (commit "Remove Create React App starter"), set up
  Next.js 16 + TS 7 + Vitest, created `core/` and `games/big-brain-board/`, copied the handoff to
  `docs/handoff/` and the art to `public/art/`. `npm run build` passes.
