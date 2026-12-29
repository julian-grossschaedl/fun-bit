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
| 6 | Game host leaves mid-game | The lobby host becomes the game host at once and stops playing along. | Not in spec. |
| 7 | Joining a running game | Allowed (up to 12). Joins with 0 points; in teams goes to the smallest team. | Not in spec. |
| 8 | Upload limits | Picture 5 MB, sound 10 MB, video 50 MB. | Not in spec. |
| 9 | Color distance | OKLab distance, exactly like the prototype's `gap`. SPEC says "Lab"; it points to `gap`. | Prototype. |
| 10 | TypeScript | TypeScript 7 (current release). Builds fine with Next 16. Fall back to 6.0.x if a tool breaks. | Latest stable. |
| 11 | Order of phases | Lobby (2) before rules (1). | The empty page confused the user, who wanted to see something. |
| 12 | Address of the lobby | `/join/CODE` is both the invite link and the lobby, so a reload brings a player back. | Not in spec. |
| 13 | Invite link on localhost | Shows the computer's network address instead, because "localhost" does not work on phones. | PROMPT: links must use the real address. |
| 14 | Same name twice | The second Pip becomes "Pip 2". | Not in spec. |
| 15 | Kicked players | Removed at once, but may join again with the code. | Same as the prototype. |
| 16 | Host loses the connection | Closing the tab is not leaving. After 45 s without a sign of life every player sees "Take over as host"; the first press wins. The old host comes back as a player. The user has not confirmed this yet. | Not in spec. |
| 17 | Party codes | No 0, O, 1, I or L, because people read them out loud. | Not in spec. |
| 18 | TV address | The TV shows the plain address without `/join`; players type the code there. | `/join` without a code has no screen. |
| 19 | When the room gets the quiz | When the host presses "Lobby" or "Use this quiz", and when a quiz is loaded. Not on every keystroke. | PROMPT: the server only gets a quiz when a room uses it. |
| 20 | Unsaved changes | The open quiz is kept in the browser after every change, so a reload loses nothing. "Save" puts it into the list. A new party starts with the quiz used last. | Not in spec. |
| 21 | Crown moves to someone else | The quiz stays in the room, but only its owner's device can edit it. The new host can load one of their own. | Quizzes live in the host's browser. |
| 22 | "New quiz" with unsaved changes | Asks "Drop changes?" first. The prototype replaced the quiz without asking. | Losing work is worse than one more tap. |
| 23 | Files for media | No SVG, because it can contain scripts. Videos and sounds only in formats browsers play. | Security. |
| 24 | Uploaded files | Get a random name and are deleted 48 hours after the upload. The quiz in the browser keeps the original. | PROMPT: names must not give away answers. |
| 25 | Double taps and late presses | Every game action says what the player saw (question number, hint number, buzz count). If that is outdated, the server changes nothing. | User: keep race conditions in mind. |
| 26 | Lock after a host step | The game host's steps are ignored for 0.5 s after each other, because "Show answer" appears where "Show question" was. The same Right/Wrong button too, because a second press takes the mark back. | Double taps must not give answers away. |
| 27 | "Show answer" against a buzz | If someone buzzed in that moment, the answer stays hidden and the host reads "Someone just buzzed!". | Fair for the player. |
| 28 | Answers at the last second | Typed answers count up to 1.5 s after the time is up, because they were on their way. Unsent text and colors are sent by themselves. Buzzes get no extra time. | Slow phones. |
| 29 | Secret bets in the final | Until "Show answer", other players' marks and score changes are hidden, because they would give away the bets. | SPEC: bets are secret. |
| 30 | "Back to lobby" on the winner screen | Only for the game host and the lobby host, and it takes everyone along. The design also shows it to a player. | One room has one screen. |
| 31 | Reactions | Not saved anywhere, at most 12 in 3 seconds per player. | Not in spec. |
| 32 | Media for the answer | A question can have a second picture, sound or video (`am` in the quiz file) that appears with the answer and then replaces the question's own. Only the game host gets its address before. It starts by itself on the TV, or on the game host's device without a big screen; everyone else can press play. | User asked for it. The design has no screen for it, so it uses the existing media card. |
| 33 | Question editor | Three tabs (Question, Answer, Extras) in the look of the settings tabs, answer types as cards, "Next tile" keeps the type, unfinished questions get a warning sign. Replaces the one long window of the design. | User asked for a friendlier editor. |
| 34 | Player list in the lobby | Kick is a small quiet X that turns red, instead of a big pink button. One "Invite friends" slot with the number of free spots replaces the "Waiting..." boxes; a tap copies the link. | User did not like the look of the design here. |
| 35 | Board maker stays open | A reload opens it again. If the party is gone (server restart, 12 hours without use), the host gets a new party with a new code and keeps writing. If someone takes over as host, the maker stays open until the old host closes it. | User lost the editor in the middle of writing. |
| 36 | "Picker first" is a question type | A buzzer question always has to be buzzed. The new type shows the question to everyone at once, whoever picked the tile answers first, and after a wrong answer the buzzers open for everyone else with the full time. The game setting "Who answers" is gone. Differs from SPEC. | User asked for it. |
| 37 | Changing questions during a game | The game host can change every question of the current board and the final one, also the open one (not its type). Points that were given follow a new value or a new right answer, except after a steal. A new time limit starts the clock again. The quiz on the game host's device gets the change too; another device that owns the quiz does not. | User asked for it. |
| 38 | Clocks | Every device measures the server's clock with a question and answer, again every 15 s and at once when its own clock jumps. Only the server decides that the time is over; a device never locks its own buttons. The 1.5 s for late answers count from the moment the server notices, at most 3 s after the end. | A player with a wrong clock could not answer. |
| 39 | More sounds | Quiet ones for buttons, joining, leaving, ready, crown, countdown, hints, time's up and "your turn" (`SOFT` in `core/ui/sound.ts`, `core/ui/room-sounds.ts`). Buttons and lobby have their own switch in the sound panel. Nothing plays before the first tap on a page, because browsers would save it up and play it all at once. | User asked for them. |
| 40 | Second game: Who's Cheating? | Part of Fun Bit instead of a website of its own, so it uses the same parties, reconnecting and Redis. Rules in `docs/games/whos-cheating.md`. | User asked for the game, and for everything to be made for the website. |
| 41 | Points in Who's Cheating? | Good guess 100, right answer 100 (not when caught), 50 per fooled voter, never minus. Caught = more than half voted "Peeked!". | Chosen so that peeking, honesty and bluffing can all pay off. The user has not confirmed it yet. |
| 42 | A peek is invisible | No version change, no message to others, no sound, and the revealed answer keeps the color of the button. | Otherwise the network, the room or a glance would give it away. |
| 43 | Questions of Who's Cheating? | Pasted text or a file, kept in the host's browser. An empty list means 24 examples. | User wants to paste questions. |
| 44 | Drag players into teams | In the lobby with teams on. The host drags everyone, the others only themselves. "Move players", "Switch" and "Shuffle" stay, for keyboards and small screens. | User wish. |
| 45 | Drag questions in the board maker | Only within a column. The two questions swap, with their answers, hints and media. The points stay with the row. | User wish: the 200 question becomes the 300 question and the other way round. |
| 46 | How dragging works | One helper, `core/ui/drag.ts`. With a finger, hold for a moment first, so swiping still scrolls. | The browser's own drag and drop does not work on phones. |
| 47 | Less on the screen during a game | The bar only has the next step ("Who starts?", "Next board" when a board is done) and a menu with everything else. In a question, the game host sees one main button, the rest is behind "More". Only the next hint is listed. This changes the handoff design on purpose. | User wish: the game host's and players' screens were too cluttered. |
| 48 | Signs above avatars | A check = has answered or voted, dots = not yet. Replaces lists like "Still typing..." and "Waiting for...". | User wish for Who's Cheating?, used in both games so it means the same everywhere. |
| 49 | Reactions | Closed until a player presses the smiley. Open by themselves when an answer is shown. | They took a whole row on phones. |
| 50 | "Everyone types" in teams | Every player has their own answer. The game host sees and marks each one, and every mark adds to or takes from the team's score. Teammates do not see each other's answer. In the final, the team has one bet, so the host sees all answers but marks the team once. | User wish. Before, the first answer sent spoke for the whole team. For one answer per team there is "Every team types". |
| 51 | Warnings for the game host | "Show answer" asks once more while people are still answering, "Back to board" while typed answers are not marked. Nothing is blocked. With an open buzzer question only the space bar asks. | User OK for the list of improvements. |
| 52 | "Everyone types" in teams: marked once | Every player answers and the game host sees all answers of a team in one row, but the team is right or wrong as a whole and gets the points once. If the answers differ, the game host decides. Changes decision 50, where every answer brought points. | User wish. Bigger teams had an advantage. |
| 53 | "Everyone types" in the final, in teams | Works like "Every team types": one bet, one answer. Changes decision 50. | User OK. Before, several answers belonged to one bet. |
| 54 | Exact answers | When the answer is shown, typed answers that are exactly right (without capitals, accents, punctuation and a leading article) are marked right by themselves. "Everyone types" in teams: only when all answers of the team are. The game host can change it. | User OK. |
| 55 | "Open it" | When a player has picked a tile, the game host opens it with one button or the space bar. | User OK. Before, the host had to find the tile on the board. |
| 56 | Games only for teams | `allTeams` in `GameInfo`: no solo, everyone is on a team, also the host, and every team needs two players. | Wavelength. |
| 57 | Wavelength | The team shares one choice and locks it in, instead of everyone voting. "Another topic" once per turn. Clues without spaces, digits and number words. 0 is always the worst and 10 the best. The rest is the user's own description, see `docs/games/wavelength.md`. | Not settled by the user, chosen to keep it simple. |
| 58 | Languages | Every device has its own (English or German), starts with the language of the browser, and changes it on the first page or on the TV lobby (no longer in any settings, decision 66). English texts are the keys (`t('Start game')`). The server only speaks English; `t` also translates its finished sentences. | User wish. This way the rules and the API know nothing about languages. |
| 59 | Example questions in German | The three example quizzes and the 24 questions of Who's Cheating? follow the language of the host, as long as they were not changed. Questions people wrote are never translated. | A German party should not start with English questions. |
| 60 | "Your settings" | The old sound panel. A gear, or a crossed-out speaker when the sound is off. | The language needed a place that every player has. |
| 61 | Points goal in Wavelength | Off by default. With a goal there is no limit of turns, and the round is always finished. | User wish. Otherwise the team that starts would have an advantage. |
| 62 | Own topics in Wavelength | They replace the built-in ones; a button adds those to the text. Works like the questions of Who's Cheating? (`core/ui/use-own-text.ts`). | User wish. |
| 63 | One slider per team in Wavelength | Replaces the eleven buttons. A move shows at once on the own device and goes to the others at most 8 times a second, only the newest value (`components/slider.tsx`). The last move counts. After the reveal the slider goes to the right number. | User wish, with teams of more than three in mind. |
| 64 | No "Another topic" | Removed. "Skip this turn" stays in the host's menu for people who are away. Changes decision 57. | User wish. |
| 65 | Team names | Everyone in the lobby can rename every team (pencil next to the name, at most 16 letters, no name twice). Empty = the usual name. Names stay when the host picks another game. They are never translated. | User wish. |
| 66 | No language in the settings | Removed from "Your settings" and from the game settings. It is chosen on the first page. Changes decisions 58 and 60. | User wish. |
