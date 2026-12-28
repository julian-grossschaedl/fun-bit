# Architecture

## Big picture

```
 phone / laptop / TV                         server (Next.js route handlers)
 ───────────────────                         ───────────────────────────────
  React screens  ── POST action ───────────►  load room from RoomStore (locked)
                                              core rules  ──┐
                                              game rules  ──┴─► new room
                                              save room, notify listeners
  React screens  ◄── SSE: my view only ─────  viewFor(room, me)  for each listener
```

- **Clients never decide anything.** They send actions like `{ type: 'buzz' }` and render the view they receive.
- **One state object per room**, stored in a `RoomStore`. It holds the shared room part (players, teams,
  settings) and the game part (Big Brain Board state).
- **`viewFor(room, viewer)`** turns the full room into what one device may see. It is the only
  function whose output reaches a browser. Secrets are removed here, not in the UI.

## Folders

| Path | Job | May import from |
|---|---|---|
| `app/` | Next.js pages and API routes. Thin: read the request, call core/games, respond. | everything |
| `core/` | Game-independent: rooms, players, realtime, storage, media, shared UI. | `core/` only |
| `games/<id>/` | One game: rules, view filter, file format, screens. | `core/`, its own folder |
| `games/registry.ts` | List of games for the lobby. | `games/*` |
| `e2e/` | Playwright multi-browser tests. | — |
| `scripts/` | Dev helpers (`dev.mjs` prints the Wi-Fi address). | — |
| `docs/handoff/` | Original design and spec. Read-only reference. | — |

## Rules as pure functions

`apply(state, action, actorId, now, rng)` returns a new state or throws a `RuleError` with a
friendly message. No I/O, no `Date.now()`, no `Math.random()` inside: time and randomness are
passed in, so tests are exact and repeatable.

**Time limits:** the state stores `deadline` timestamps. Every action checks `now` against them.
Clients show a countdown from server time and send a `tick` action when they think time is up;
the server only accepts it if the deadline really passed.

## Adding a new game

1. Create `games/<new-id>/` with `rules/`, `view/`, `components/` and a `README.md`.
2. Export a `GameModule` (id, title, card art, min/max players, settings, `init`, `apply`, `viewFor`, screen component).
3. Add it to `games/registry.ts`. The lobby shows it as a card automatically.
4. Write tests for the rules and for `viewFor` (what each role may and may not see).

(The exact `GameModule` type is defined in phase 2, once the lobby exists.)
