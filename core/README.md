# core/ — shared by every game

Nothing in here knows about a specific game. A game plugs in through the `GameModule`
contract (see `docs/ARCHITECTURE.md`).

| Folder | Job |
|---|---|
| `room/` | Rooms, codes, players, lobby host (crown), teams, kick, leave, reconnect, the device cookie. Pure functions + tests. |
| `realtime/` | The only path between server and browsers: `POST` actions in, Server-Sent Events out, one filtered view per person. |
| `storage/` | One `RoomStore` interface, two versions: in-memory (local, no keys) and Redis (Vercel). Atomic per-room updates. |
| `media/` | Uploads for pictures/sound/video: local `.data/` folder in dev, Vercel Blob in production. Type and size limits, random names. |
| `ui/` | The shared look: `party.css`, avatar drawing, Web Audio sounds, reactions, buttons. |
