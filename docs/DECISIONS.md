# Decisions

Places where the spec (`docs/handoff/SPEC.md`), the brief (`PROMPT.md`) or the prototype
(`design/logic.js`) left something open or disagreed, and what we chose. Newest at the bottom.
Change anything here if the user decides differently, and update the code and tests too.

| # | Topic | Decision | Why / source |
|---|---|---|---|
| 1 | Project location | Built in this repo (`Documents/Code/fun-bit`), not a new folder on the Desktop as PROMPT.md said. The handoff is copied to `docs/handoff/`. | User asked to clean up this repo and build here. |
| 2 | Git history | Kept. One cleanup commit removed the old Create React App starter. | User's choice. |
| 3 | Folder layout | `core/` (shared) + `games/<id>/` (one folder per game) instead of PROMPT.md's `lib/game/`. Same rules: pure `apply` + `viewFor`. | User asked for one folder per game. |
| 4 | Final bet, "Scores below 0" off | A lost bet cannot push the score under 0. | Default proposed, user did not object. |
| 5 | Final question of type Color | Closest color (ties included) wins the bet, everyone else loses their bet. | SPEC: in the final, wrong loses the bet. |
| 6 | Game host leaves mid-game | Game pauses up to 60 s for them to return; then the lobby host can pick a new game host. | Not in spec. |
| 7 | Joining a running game | Allowed (up to 12). Joins with 0 points; in teams goes to the smallest team. | Not in spec. |
| 8 | Upload limits | Picture 5 MB, sound 10 MB, video 50 MB. | Not in spec. |
| 9 | Color distance | OKLab distance, exactly like the prototype's `gap`. SPEC says "Lab"; it points to `gap`. | Prototype. |
| 10 | TypeScript | TypeScript 7 (current release). Builds fine with Next 16. Fall back to 6.0.x if a tool breaks. | Latest stable. |
