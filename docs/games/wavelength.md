# Wavelength

One person sees a secret number from 0 to 10 and a topic, for example "Soccer club". They write one word, and their team guesses the number.
Only in teams, 4 to 12 players, at least 2 per team. Everyone plays, also the host.

## One turn
1. **Clue.** The clue giver sees the number and the topic (0 = the worst, 10 = the best) and writes one word. Everyone else only sees the topic.
2. **Guess.** The rest of the team shares one slider: anyone can move it, everyone can watch it. The last move counts. "Lock in" ends the turn.
3. **Result.** The slider goes to the right number, the guess stays as a small flag. Points. The host presses "Go on".

The teams stand left and right of the game with all names (on phones below it). The pencil marks the clue giver. The teams take turns. Inside a team someone else gives the clue every time. Number and topic are random. No topic comes twice until all were used.

## Points
| Guess | Points |
|---|---|
| Exactly the number | 3 |
| One off | 1 |
| Everything else, or no guess | 0 |

## The clue
One word without spaces, at most 24 letters, no digits and no number words from zero to ten (English and German). A hyphen is fine.
The game does not check whether the word is a trick. That is for the other team to complain about.

## Settings (default in bold)
| Setting | Choices |
|---|---|
| Number of teams | **2** to 4 |
| Points goal | **Off**, 5, 10, 15, 20, 30. The game ends when a team has that many points and every team had the same number of turns. The most points win |
| Turns per team, without a goal | 2, **4**, 6, 8 |
| Time limit, for the clue and again for the guess | Off, 30, **60**, 90 seconds |

## Special cases
- **Time runs out:** a clue that is typed but not sent counts. Without a clue the turn brings 0 points. While guessing, the number the team points at counts.
- **Someone is away:** "Skip this turn" in the host's menu.
- **The clue giver leaves** before the clue: a teammate gets a new number and topic. After the clue the team goes on guessing.
- **A team has only one player left:** it waits until someone joins. When no team has two players, the game ends.
- **Someone joins during a game:** they go to the smallest team.

## Who may know what
| Data | Before the result |
|---|---|
| The number | Only the clue giver |
| Topic, clue, the team's current choice | Everyone |

## Own topics
Settings, tab "Topics": one per line, saved in the host's browser. If there are any, only they are used. "Add the built-in topics" puts ours into the text, to mix them. An empty text means the 60 built-in ones.
At most 300 topics with 40 letters each. Lines that are too long or there twice are skipped, and the settings say which. The other players only hear how many topics there are.
Own topics are not translated. A line that is the same as a built-in topic is shown in each player's language.

## Built-in topics
`games/wavelength/topics.ts`, each in English and German. To add one, add a line. Every device shows it in its own language.
