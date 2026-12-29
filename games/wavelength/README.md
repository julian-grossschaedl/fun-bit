# Wavelength

The rules in words: [docs/games/wavelength.md](../../docs/games/wavelength.md).

| Path | Job |
|---|---|
| `info.ts` | Title, players and settings for the lobby. `allTeams`: everyone is on a team, also the host |
| `topics.ts` | The built-in topics in both languages, and how the host's own ones are read |
| `rules/play.ts` | The state of a game, points, what counts as one word |
| `rules/apply.ts` | Every action, and what happens when people come and go |
| `view/view.ts` | What each device may know. The number goes only to the clue giver until the result |
| `components/` | The screens for players and the TV |
| `de.ts` | German texts |
