# core/room

Room and player rules that every game shares: create a room, 5-character codes, join, names
(max 12) and avatars, lobby host and crown hand-over, teams, kick, leave, reconnect, 12-player
limit, TV devices (do not count toward 12), deletion after 12 hours without activity.

Built in **phase 2**. Like game rules, these are pure functions: `(room, action, playerId, now) -> room`.
