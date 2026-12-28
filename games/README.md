# games/ — one folder per game

Each game lives in its own folder and plugs into `core/` through the `GameModule` contract.
`registry.ts` lists the games shown as cards in the lobby.

Current games:

| Folder | Game |
|---|---|
| `big-brain-board/` | Big Brain Board: the quiz board game (the only real game so far) |

To add a game, see "Adding a new game" in `docs/ARCHITECTURE.md`.
