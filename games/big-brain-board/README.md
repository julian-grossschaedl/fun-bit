# Big Brain Board

The party quiz. Rules: `docs/handoff/SPEC.md`. Prototype: `docs/handoff/design/logic.js`.
Where this code differs from the spec or prototype: `docs/DECISIONS.md`.

| Folder | Job |
|---|---|
| `rules/` | Pure rules: `apply(state, action, actorId, now)` returns the new state. No I/O, no timers, no randomness except through the `rng` passed in. Every rule has tests. |
| `view/` | `viewFor(state, viewer)`: the secrets filter. The only code that decides what a device may see. |
| `quiz-file/` | Quiz format, `toFile` / `fromFile` compatible with the prototype, validation of untrusted files. |
| `components/` | The React screens: settings, board maker, game, final bet, winner, TV. |
