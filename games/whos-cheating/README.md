# Who's Cheating?

Rules, points, question formats and secrets: [docs/games/whos-cheating.md](../../docs/games/whos-cheating.md).

| Path | Job |
|---|---|
| `info.ts` | Card and settings for the lobby. Safe for the browser |
| `questions/` | Reads pasted text (`parse.ts`), the examples, the stored list |
| `rules/` | The whole game as pure functions: `play.ts` has the state and points, `apply.ts` the actions |
| `view/` | What each person may see |
| `components/` | Game screen, TV, question editor |
