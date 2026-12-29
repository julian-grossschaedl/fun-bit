// What the lobby needs to know about Who's Cheating? Goes to the browser: no questions or answers here.
import type { GameInfo } from '@/core/game-contract';

export const whosCheating: GameInfo = {
  id: 'cheat', title: "Who's Cheating?", desc: 'Answer honestly or peek at the solution. Can the others tell?', min: 3, max: 12, art: '/art/cheat.png',
  teamNames: [],
  settings: [
    { key: 'rounds', tab: 'players', type: 'choice', label: 'Turns per player', help: 'How often everyone sits in the hot seat.', options: [['1', '1'], ['2', '2'], ['3', '3'], ['5', '5']], def: '2', say: (v) => (v === '1' ? '1 turn each' : `${v} turns each`) },
    { key: 'host', tab: 'players', type: 'player', label: 'Game host', help: 'Goes to the next question and corrects right and wrong.' },
    { key: 'along', tab: 'players', type: 'toggle', label: 'Game host plays too', help: '', def: true, helps: { true: 'Turn this off when the game host wrote the questions and knows the answers.', false: 'The game host sees every answer, but not who peeked, and does not play.' }, say: (v) => (v ? '' : 'Game host does not play') },
    { key: 'time', tab: 'answers', type: 'choice', label: 'Time to answer', help: 'Then the vote starts with whatever is typed.', options: [['0', 'Off'], ['30', '30 sec'], ['60', '60 sec'], ['90', '90 sec']], def: '60', say: (v) => (v === '0' ? 'No time limit' : v + ' sec') },
  ],
  problem: (players, get, content) => {
    const need = (players - (get('along') ? 0 : 1)) * Number(get('rounds'));
    return content.questions < need ? `Needs ${need} questions. You have ${content.questions}.` : '';
  },
};
