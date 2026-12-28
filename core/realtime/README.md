# core/realtime

- `POST /api/rooms/[code]/action`: a client sends one action. The server loads the room,
  runs the rules, saves it atomically, then notifies listeners.
- `GET /api/rooms/[code]/events`: Server-Sent Events. Each client gets **only its own view**,
  built by the game's `viewFor`. After a reconnect it gets the full current view again.

Nothing else may send room data to a browser. Built in **phase 2**.
