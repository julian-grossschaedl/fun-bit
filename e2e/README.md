# e2e/

Playwright tests with several browsers at once, like a real party: host, players on phones, and the TV.
`npm run test:e2e` runs them all. Screenshots land in `test-results/shots/`.

| File | What it plays |
|---|---|
| `lobby`, `drag`, `sounds` | Joining, teams, dragging, sounds |
| `maker`, `editing` | The board maker, reloads, a lost party |
| `game`, `teams`, `live`, `answer-media` | Big Brain Board |
| `cheating` | Who's Cheating? |
| `wavelength` | Wavelength |
| `reconnect` | Players who lose the connection |
| `german` | The website in German, every device with its own language |

`people.ts` opens a browser per person. They are English unless a test asks for `de-DE`.
