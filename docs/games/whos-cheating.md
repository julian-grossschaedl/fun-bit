# Who's Cheating?

One player gets a random question and may secretly look at the solution. Everyone else votes: did they peek?
3 to 12 players.

## One turn
1. **Answer.** Everyone sees the question. The player in the hot seat may press **Reveal answer** or the space bar. Then they type an answer and lock it in, or say it out loud and lock in an empty field.
2. **Vote.** The others see the answer and press **Peeked!** or **Honest**. A sign above each avatar in the score bar shows who has voted (check) and who has not (dots), not how. A vote can be changed until the last one is in.
3. **Result.** The truth and the answer (green = right, red = wrong). The votes stand above the avatars, green if the guess was good, with the new points next to the score. The game host goes on.

The order is random and the same in every round. After the last turn: podium and awards.

## Points
| Who | For what | Points |
|---|---|---|
| Voter | Guessed correctly whether they peeked | 100 |
| Hot seat | Every voter who guessed wrong | 50 |
| Hot seat | The answer is right, and they were not caught | 100 |

**Caught:** they peeked, and more than half of the votes said so. A tie is not caught. Nobody loses points.

Typed answers are compared without capitals, accents, punctuation and a leading the/a/an/der/die/das/ein/eine. The game host can correct right and wrong: with a button for spoken answers, in the menu for typed ones. An empty answer is wrong until then.

## Settings (default in bold)
| Setting | Choices |
|---|---|
| Turns per player | 1, **2**, 3, 5 |
| Game host | **The lobby host**, or anyone |
| Game host plays too | **On**, Off. Off = sees all answers (not who peeked), does not answer, vote or score. Fair when they wrote the questions |
| Time to answer | Off, 30, **60**, 90 seconds |

## Questions
Settings, tab "Quiz". Paste them or open a `.txt`, `.csv` or `.json` file. They are saved in the host's browser. An empty field means 24 example questions.

| Format | Example |
|---|---|
| `\|`, a tab (two columns from Excel or Google Sheets) or `;` | `How many hearts does an octopus have? \| 3` |
| Nothing, after a `?` | `What is the capital of Australia? Canberra` |
| Two lines | `Q: ...` and `A: ...`, also `Question:`/`Answer:`, `F:`/`A:`, `Frage:`/`Antwort:` |
| JSON | `[{ "question": "...", "answer": "..." }]`, also `q`/`a`, `["...", "..."]`, or `{ "questions": [...] }` |

If a line has several marks, `|` wins, then tab, then `;`. Lines with `#` are ignored. Bad lines and repeated questions are skipped, and the editor says which.
Limits: 500 questions, 160 letters per question, 60 per answer, 200 KB.

A game needs players x turns questions. None comes twice in a game, and "Play again" starts with the ones not asked yet.

## Special cases
- **Time runs out:** what is typed so far counts. Answers may arrive 1.5 seconds late, peeking may not.
- **Someone does not vote:** "End voting" in the game host's menu. A missing vote gives nobody points.
- **The hot seat is away:** "Skip this turn" in the menu. No points, that turn is lost.
- **Someone leaves:** their turns disappear. In the hot seat, the next turn starts. With fewer than two players the game ends with the scores so far.
- **Someone joins during a game:** votes at once, and gets one turn for every full round that is left.
- **The game host changes while "Game host plays too" is off:** the new one stops playing.

## Who may know what
| Data | Before the result |
|---|---|
| Right answer | Hot seat after peeking, and a game host who does not play |
| Whether they peeked | Only the hot seat |
| Typed answer | Nobody until it is locked in, then everyone |
| Votes | Only your own |

A peek is a **secret action** (see `docs/ARCHITECTURE.md`): no message to the others, no version change, no sound. Do not break this. `rules/rules.test.ts` and `e2e/cheating.spec.ts` check it.
