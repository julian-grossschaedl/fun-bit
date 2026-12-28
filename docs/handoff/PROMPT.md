Build "Fun Bit", a multiplayer party quiz website, from the design in this folder. It must first run completely on my computer, and then deploy to Vercel.

Read `SPEC.md` first. It holds the rules and explains every file here. Then read `design/logic.js`, `design/template.html` and `design/party.css`, and look at the pictures in `screens/`. The design is finished: recreate it exactly, do not redesign it. The prototype runs in one browser with one shared state. Your job is to turn it into a real app where every person uses their own device.

## Setup
- Create the app in a new folder `fun-bit/` next to this one. Do not change the files here.
- Next.js (App Router), TypeScript strict, React. Reuse `party.css` and the pictures in `art/`. No UI library and no Tailwind.
- Load Jersey 10 and Nunito with `next/font`.

## How multiplayer must work
- **The server decides everything.** Put all rules in `lib/game/` as pure, tested functions: `apply(room, action, playerId, now)` returns the new room. Clients only send actions.
- **One filter for secrets.** `viewFor(room, viewer)` builds what each person may see, following the secrets table in SPEC.md. Nothing else may send room data to a browser.
- **Live updates:** actions go to the server with POST, and each client listens to its own filtered view over Server-Sent Events. After a reconnect it gets the full current view. This one path must work both locally and on Vercel.
- **Storage behind one interface** with two versions: in memory for local use, so I need no accounts or keys, and Redis for Vercel. Use Redis when its environment variables are set. On Vercel, players in one room can land on different server instances, so never rely on memory there.
- **Atomic updates per room**, so two buzzes at the same moment always give one clear winner, in the order the server received them.
- **No server timers.** Save the deadline as a timestamp, check it on every action, and let clients report when it has passed. Show the countdown from server time.
- **Players:** no login. Each device gets a random secret in an httpOnly cookie. Reloading or losing the connection brings a player back with their name, team and score. Rooms are deleted after 12 hours without activity.
- **Quizzes** are saved in the host's browser (IndexedDB) and as `.json` files. The server only gets a quiz when a room uses it.
- **Pictures, sounds and videos:** a local folder in development, Vercel Blob in production, uploaded straight from the browser. Limit type and size and show a clear message when a file is too big. Media names must not give away answers.
- Validate every action and every imported file on the server. Limit how often someone can guess codes, buzz or react.

## Work in this order
Stop after each phase, tell me in simple words how to try it, and wait for my OK.
1. **Rules:** `lib/game/` with tests for every question type, points, bonus tiles, final bets, turn order, bringing questions back and `viewFor`.
2. **Lobby:** name, avatar, host, join by code and link, teams, settings, kick, leave, reconnect.
3. **Board maker:** all question types, media, examples, final question, save, load, files.
4. **Game:** the full round for host and players, then final bet, winner screen, sounds, reactions and TV view.
5. **Check:** Playwright tests with several browsers at once: a full solo game, a full team game, two people buzzing together, a reload in the middle, and a test that reads the network data to prove no secret leaks. Compare your screens with `screens/` and fix the differences.
6. **Vercel:** only after I say it works locally. Read the current Vercel docs first, because limits and products change. Then guide me step by step through Redis, Blob, the environment variables and the deployment. Ask me before you create anything that could cost money.

## Local use
- `npm run dev` must be enough to play. Also make it reachable for phones in my Wi-Fi, and print the address to open.
- Invite links and the TV address must use the real current address, never `mysite.com`.
- Write a short README in simple English: start it, play with phones, run the tests, deploy it.

Start with a short plan and anything in the rules that is unclear. Then begin phase 1.
