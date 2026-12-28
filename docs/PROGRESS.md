# Progress

Phases come from `docs/handoff/PROMPT.md`. After each phase the user tests it and says OK.
Phases 2 and 3 were built before phase 1, because the user wanted to see and use something first.

| Phase | What | Status |
|---|---|---|
| 0 | Clean repo, Next.js setup, folder structure, docs | ✅ Done |
| 1 | Rules: `games/big-brain-board/rules` + `view`, with tests | Built |
| 2 | Lobby: name, avatar, host/join, teams, settings, kick, leave, reconnect | Built, waiting for the user's OK |
| 3 | Board maker: question types, media, examples, final, save/load/files | Built, waiting for the user's OK |
| 4 | Game: full round, final bet, winner, sounds, reactions, TV | Built, waiting for the user's OK |
| 5 | Check: Playwright multi-browser tests, screenshot comparison | Mostly done. Missing: real phones |
| 6 | Vercel: Redis, Blob, env vars, deploy (only after user OK) | — |

## Log
- **2026-12-28** Phase 0: removed the CRA starter (commit "Remove Create React App starter"), set up
  Next.js 16 + TS 7 + Vitest, created `core/` and `games/big-brain-board/`, copied the handoff to
  `docs/handoff/` and the art to `public/art/`. `npm run build` passes.
- **2026-12-28** Phase 2: lobby built. Unit tests (`core/room/room.test.ts`) and Playwright with several browsers
  (`e2e/lobby.spec.ts`, screenshots in `test-results/shots/`) pass on localhost and on the network address.
  Not tested on a real phone yet.
- **2026-12-28** Phase 3: board maker built (`games/big-brain-board/components/`), quizzes saved in IndexedDB, `.json` files,
  uploads to `.data/media`. Unit tests in `quiz-file/quiz.test.ts`, browser test in `e2e/maker.spec.ts`.
  Sound and video files were not tried in a browser test yet, only pictures.
- **2026-12-28** Phases 1, 4, 5: rules, views and the whole game built, solo and teams. Tests: `rules/rules.test.ts` (every question
  type, points, bets, double taps, people leaving, and random games that search every view for secrets), `e2e/game.spec.ts`
  (a whole solo game, a team game with TV, host disappears). Screenshots compared with `docs/handoff/screens/` by eye.
- **2026-12-28** Answers can have their own picture, sound or video (`am`, decision 32). `e2e/answer-media.spec.ts` uploads all three and
  checks them on a phone, a computer and the TV.

- **2026-12-28** Question editor reworked: tabs, answer types as cards, warning for unfinished questions (decision 33).

## Still to do for phase 6 (Vercel)
- `RedisStore` behind `RoomStore` (`core/storage/store.ts`): `update` must be atomic across servers, `subscribe`/`publish` need Redis pub/sub,
  plus `seen`, `hits`, contents, and an expiry on every key. Run the browser tests against it.
- Vercel Blob behind `core/media/store.ts`: request bodies are limited to 4.5 MB, so the browser uploads directly. Delete old files on a schedule.
- The events stream ends when the function reaches its time limit (300 s by default). `EventSource` connects again by itself; check that nobody notices.
- Nothing is deployed, and no account or store was created. Ask before anything that could cost money.
