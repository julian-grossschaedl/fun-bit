# Wavelength

One person sees a secret number from 0 to 10 and a topic, for example "Soccer club". They write one word, and their team guesses the number.
Only in teams, 4 to 12 players, at least 2 per team. Everyone plays, also the host.

## One turn
1. **Clue.** The clue giver sees the number and the topic (0 = the worst, 10 = the best) and writes one word. Everyone else only sees the topic. Once per turn they may ask for another topic; the number stays.
2. **Guess.** The rest of the team shares one choice: anyone can move it, everyone can watch it. "Lock in" ends the turn.
3. **Result.** The number, the guess and the points. The host presses "Go on".

The teams take turns. Inside a team someone else gives the clue every time. Number and topic are random. No topic comes twice until all 60 were used.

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
| Turns per team | 2, **4**, 6, 8 |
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

## Topics
`games/wavelength/topics.ts`, each in English and German. To add one, add a line. Every device shows it in its own language.
