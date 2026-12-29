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
| 6 | Vercel: Redis, Blob, env vars, deploy (only after user OK) | Deployed (project `fun-bit`), waiting for the user's OK |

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
- **2026-12-29** Phase 6: `RedisStore` (`core/storage/redis.ts`), uploads straight to Vercel Blob (`core/media/blob.ts`), streams that renew
  before the time limit, and players who find their way back (`e2e/reconnect.spec.ts`).
- **2026-12-29** Lobby: quiet kick button and one invite slot (decision 34). The board maker stays open after a reload, a lost party
  or a host change (decision 35, `e2e/editing.spec.ts`).
- **2026-12-29** After the first real game: question type "Picker first", changing questions during a game, clocks measured properly
  (decisions 36 to 38, `e2e/live.spec.ts`).
- **2026-12-29** Quiet sounds for lobby, buttons and game (decision 39, `e2e/sounds.spec.ts`).
- **2026-12-29** Second game "Who's Cheating?" (decisions 40 to 43): `games/whos-cheating/`, `docs/games/whos-cheating.md`, `e2e/cheating.spec.ts`.
  The lobby can now hold several games, each with its own questions and settings tabs.
- **2026-12-29** Drag and drop (decisions 44 to 46): players into teams in the lobby, questions within a column in the board maker.
  Shared helper `core/ui/drag.ts`, browser test `e2e/drag.spec.ts`. Also fixed: a reload right after "Use this quiz" could lock the quiz.
- **2026-12-29** Calmer game screens (decisions 47 to 50): shared bar and menu (`core/ui/game-bar.tsx`), fewer texts, signs for who has answered or voted.
- **2026-12-29** Big Brain Board: warnings, one mark per team in "Everyone types", exact answers, "Open it" (decisions 51 to 55).
- **2026-12-29** Third game "Wavelength" (decisions 56 and 57): `games/wavelength/`, `docs/games/wavelength.md`, `e2e/wavelength.spec.ts`.
- **2026-12-29** The whole website in German (decisions 58 to 60): `core/i18n/`, a `de.ts` per game, `app/words.test.ts`, `e2e/german.spec.ts`.
- **2026-12-29** Wavelength: points goal, own topics, a shared slider, teams left and right (decisions 61 to 64). Team names can be changed, and the language left the settings (decisions 65 and 66).

## Still to do
- The Redis tests (`core/storage/redis.test.ts`) are skipped without a Redis database. Run them, and the browser tests, against one.
- Try it on real phones.
