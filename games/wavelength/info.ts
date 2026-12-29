// What the lobby needs to know about Wavelength. Goes to the browser.
import type { GameInfo } from '@/core/game-contract';

export const wavelength: GameInfo = {
  id: 'wave', title: 'Wavelength', desc: 'One secret number, one word as a clue. Does your team think like you?', min: 4, max: 12, art: '/art/wave.png',
  teamNames: ['Pink Pickles', 'Mint Goblins', 'Sky Noodles', 'Golden Goats'],
  allTeams: true,
  settings: [
    { key: 'teams', tab: 'players', type: 'number', label: 'Number of teams', help: 'Every team needs at least 2 players.', min: 2, max: 4, def: 2, say: (v) => `${v} teams` },
    { key: 'rounds', tab: 'players', type: 'choice', label: 'Turns per team', help: 'Someone else gives the clue every time.', options: [['2', '2'], ['4', '4'], ['6', '6'], ['8', '8']], def: '4', say: (v) => `${v} turns per team` },
    { key: 'time', tab: 'answers', type: 'choice', label: 'Time limit', help: 'For the clue, and again for the guess.', options: [['0', 'Off'], ['30', '30 sec'], ['60', '60 sec'], ['90', '90 sec']], def: '60', say: (v) => (v === '0' ? 'No time limit' : v + ' sec') },
  ],
};
