# Fun Bit

A party quiz website. Up to 12 people join a room with a code from their own phone or computer.
Three games: **Big Brain Board**, **Who's Cheating?** ([rules](docs/games/whos-cheating.md)) and **Wavelength** ([rules](docs/games/wavelength.md)).
In English and German; everyone picks their own language.

It is online at https://fun-bit-sigma.vercel.app. Everyone can host a party there, nothing to install.

> Work in progress. See [docs/PROGRESS.md](docs/PROGRESS.md) for what is done.

## Start it on your computer

Only needed to change something. To play, use the website.

You need [Node.js](https://nodejs.org) 20.9 or newer.

```
npm install
npm run dev
```

Open the address it prints, for example `http://localhost:3000`.
No accounts, no keys, nothing else to set up.

## Play with phones

1. Your computer and the phones must be in the same Wi-Fi.
2. `npm run dev` prints a second address, like `http://192.168.1.20:3000`. Open that on the phones.
3. The first time, Windows may ask if Node.js may use the network. Allow it.
4. Host a party on the computer. The lobby shows the link to open on the phones.

## Run the tests

```
npm test
npm run test:e2e
```

The second one opens several browsers and plays through the lobby. It needs Google Chrome.

## Deploy it

The website runs on Vercel (project `fun-bit`) with Redis for the parties. Every push to `main` puts a new version online.
Parties keep running, because they are stored in Redis and not on the server.

## Where things are

| Folder | What is inside |
|---|---|
| `app/` | Pages and server routes (Next.js) |
| `core/` | Things every game shares: rooms, players, live updates, storage, look |
| `games/` | One folder per game |
| `docs/` | How it all works, decisions, progress, and the original design handoff |
