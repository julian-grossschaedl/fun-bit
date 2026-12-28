# Fun Bit: rulebook

Party quiz website. Up to 12 people join a room with a code, one of them is the game host. English only.
`design/logic.js` is the working prototype of these rules. If this file and the prototype disagree, follow this file and tell the user.

## What is in this folder
| Path | What it is |
|---|---|
| `design/template.html` | Markup of every screen. `<sc-if>` = condition, `<sc-for>` = loop, `{{ x }}` = value from `renderVals()` |
| `design/logic.js` | Prototype logic, sample quizzes (`SAVED`), settings (`GAMES`), sounds, avatar pixel data (`ART`), reaction icons (`REACT`) |
| `design/party.css` | All styling, including the phone layout (`@container party`) and TV sizes (`.tvv`). Later rules override earlier ones |
| `art/` | Pixel art pictures, used as `/art/<name>.png` |
| `screens/` | Screenshots of how it must look: desktop 1440x1024, phone 390x844, TV 1920x1080 |

Prototype only, do NOT build: the "Test as" bar (`showTest`, `testRows`, `addTest`, `viewAs`), `SCENES`/`DEMO`/`CAST` example states, `mysite.com`, the fixed code `X7K2P`.

## Look
Pixel style, purple to blue background, cream panels, yellow, pink and mint accents. Jersey 10 for headings and buttons, Nunito 700/800 for small text. Buttons at least 44px high. No sideways page scrolling on phones. Respect `prefers-reduced-motion`.

## Screens
1. **Name:** name (max 12), avatar with hat, body and color pickers, Randomize.
2. **Join or host:** 5-character code. Clear error for a wrong code. An invite link `/join/CODE` skips typing it.
3. **Lobby:** left the party panel (code, copy link, players, ready state, leave), right the game cards (3 per row on desktop, 2 on phones). One real game, "Big Brain Board", plus a grey "More games coming soon" card.
4. **Settings:** five tabs: Quiz, Players, Answers, Points, Extras.
5. **Board maker**, 6. **Game**, 7. **Final bet**, 8. **Winner screen**, 9. **TV view**.

## Roles
- **Lobby host** (crown): created the room. Settings, start, kick, shuffle teams, move players. If they leave, the next player gets the crown.
- **Game host:** chosen in the settings, default is the lobby host. Runs the board, sees secret answers, does not play and has no score.
- **Player:** everyone else. 3 to 12 people in total, including the game host.
- **TV:** display only. Not a player, does not count toward 12.

## Settings (default in bold)
Play as **Solo**/Teams. Number of teams **2**-4. Game host. Who answers: **Fastest buzzer**/Tile picker. Buzzing: **Once**/No limit. Time limit: Off/15/**30**/60. Wrong answers cost: none/**half**/full of the tile. Scores below 0 **on**. Bonus tiles per board: 0/**2**/4/6. Final question **on**. Big screen **off**. Reactions **on**.

## Teams
Names: Pink Pickles, Mint Goblins, Sky Noodles, Golden Goats. A team shares one score and one buzz. Players switch teams in the lobby. The lobby host can shuffle and move anyone. During a game the game host can move players through Fix points: points stay with the team and the last member cannot be moved. At the start, players without a team go to the smallest one. "Side" below means a player (solo) or a team.

## Quizzes
1 to 5 boards, each 1-8 columns and 1-8 rows, each column with a name (max 18). Every tile has points (default row x 100), a question (max 160), an answer (max 60), an optional picture, sound or video, up to 5 hints, and its own time limit (default, no limit, 15, 30, 60).

**Example question:** optional, one per column, any type. In the game only the game host gets a button for it. No points, no turn change, not marked as used, repeatable.

**Final question:** optional, one per quiz, with a topic (max 24). Types: everyone types, multiple choice, color.

**Files:** export and import as `.json` holding everything, media included as data URLs. Keep the prototype's format (`toFile`, `fromFile`) so existing files still open. Treat an imported file as untrusted and validate every field.

## Question types
| Type | Rules |
|---|---|
| Buzzer | First to buzz answers out loud. The game host marks right or wrong. After a wrong answer the buzzers open again for those who have not buzzed |
| Everyone types | All type at once. Only the game host sees the answers, then marks each |
| Multiple choice | 2-6 options, one right. Scored automatically |
| Color | The game host enters a hex code. Players choose a color. The closest (Lab distance, see `gap`) wins. Ties all win. The others lose nothing |
| Team clue (teams) | One random player per team writes a clue from a secret task. The game host reviews it and presses "Show to team". Then the teammates answer, not the writer. In a team of one, the writer answers too |
| Every team types (teams) | One text field per team, live for all members. Anyone locks it in, and can reopen it until time is up or it is marked. When time runs out, the current text counts |
| Word match (teams) | Two random players per team write one word each, without seeing the other's. Same word = points. Ignore case, accents, punctuation and a leading the/a/an (`wordOf`). A team with one player sits out. The game host can correct the result |

The three team types can always be written. In a solo game, boards that contain them are "not eligible": show the warning and block Start until it is fixed or switched to Teams.

## Round flow
1. "Who starts?" picks a random side with a hopping highlight.
2. The side whose turn it is picks a tile, everyone sees the pick, and the game host opens it.
3. **Opening shows the question only to the game host, but buzzers are already open.** Players see that a question is coming.
4. "Show question" shows it to everyone and starts the clock.
5. The game host can show hints one by one, reopen buzzers or give more time, remove the time limit, or put the question back (undoes its points, same side picks again).
6. "Show answer" shows everyone the right answer, all answers, and who got points.
7. The turn goes to the **next side in score bar order**, never to whoever was right.

"Tile picker" mode: on buzzer questions the picking side must answer. The game host can open the buzzers afterwards.
**Space bar** (never while a text field has focus):
- Player: buzz.
- Game host: do the next step of the open question: show the question, then each hint, then the answer. It does nothing while a side that buzzed is waiting to be marked, after the answer is shown, or when no question is open. Ignore a second press within half a second. The button that space will press shows a small "Space" label on desktop.

 The clock pauses while a side that buzzed is waiting to be marked, and goes on after a wrong answer. At 0 seconds buzzing and answering stop.

## Points
Right = the tile's points. Wrong = minus none, half or full. With "Scores below 0" off, a score never drops under 0. Marking again replaces the earlier mark. **Fix points** changes any score by hand and brings used questions back (undoes their points).

**Bonus tiles:** random tiles every game, fair shuffle, at most half of a board, unknown to everyone until opened. Double points; Free guess (wrong costs nothing, not used when wrong answers are free anyway); Steal (buzzer questions only: a right answer also takes the tile's points from a side the winner chooses).

**Final question:** after the last board everyone sees only the topic and bets in secret, from 0 up to the higher of their score and the most valuable tile in the quiz. The game host sees who has bet, not how much. Right wins the bet. Wrong or no answer loses it, whatever "Wrong answers" says. No bet = 0.

## Winner screen
Podium reveals third, second, first, with confetti. Must fit without scrolling at every size, with 12 players. Awards (up to 4, see `awards`): Fastest finger, Confidently wrong, Color genius, Sticky fingers, Big brain.

## Sounds and reactions
Web Audio only, no sound files (`SOUNDS`, `BUZZ`, `bells`). Each player has their own buzzer sound. The sound panel (volume, buzzers, game sounds, reactions) is saved per device. Seven reactions for players: love, haha, wow, fire, clap, boo, question mark. They float up on every screen.

## Big screen
The TV opens `/tv/CODE` and shows the lobby with the code, board, questions, scores, bets status and winner. Player phones then show only what they need: pick, buzz, answer, bet, otherwise "Look at the big screen!". The game host keeps all controls.

## Secrets: who may receive what
Never send a secret to a device that may not show it. Hiding it with CSS or in the client is not enough.
| Data | Who may receive it before "Show answer" |
|---|---|
| Right answer, hidden hints, bonus locations | Answer and hints: game host. Bonus locations: nobody |
| Question text before "Show question" | Game host |
| Typed answers and chosen colors | Game host and the side that sent them |
| Team clue task and text | Writer and game host, the team once shown |
| Shared team text | That team only. The game host gets it once locked in |
| Word match words | The writer of the word and the game host, not the teammate |
| Bet amounts | The side that bet. The game host only once the question is open |
| Kicked player | Nothing, removed at once |
