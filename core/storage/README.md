# core/storage

`RoomStore` interface with two versions:

- **memory**: used when no Redis environment variables are set (local, no accounts needed).
- **redis**: used on Vercel. Players in one room may hit different server instances, so
  nothing may rely on memory there.

Every update to a room is atomic (one writer at a time per room), so two buzzes at the same
moment always give one winner, in the order the server received them. Built in **phase 2**.
