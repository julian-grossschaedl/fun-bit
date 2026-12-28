// What the lobby needs to know about Big Brain Board. Goes to the browser: no questions or answers here.
import type { GameInfo } from '@/core/game-contract';

export const bigBrainBoard: GameInfo = {
  id: 'quiz', title: 'Big Brain Board', desc: 'Pick a tile, answer, argue about points.', min: 3, max: 12, art: '/art/quiz.png',
  teamNames: ['Pink Pickles', 'Mint Goblins', 'Sky Noodles', 'Golden Goats'],
  settings: [
    { key: 'mode', tab: 'players', type: 'choice', label: 'Play as', help: 'Teams share one score.', options: [['solo', 'Solo'], ['teams', 'Teams']], def: 'solo', say: (v) => (v === 'teams' ? 'Teams' : 'Solo') },
    { key: 'teams', tab: 'players', type: 'number', label: 'Number of teams', help: 'Players pick their team in the lobby.', min: 2, max: 4, def: 2, when: (get) => get('mode') === 'teams' },
    { key: 'host', tab: 'players', type: 'player', label: 'Game host', help: 'Asks the questions and runs the board. Does not play along.' },
    { key: 'screen', tab: 'extras', type: 'toggle', label: 'Big screen', help: 'A TV shows the board, the questions and the scores. Phones become buzzers.', def: false, say: (v) => (v ? 'Big screen' : '') },
    { key: 'answer', tab: 'answers', type: 'choice', label: 'Who answers', help: '', options: [['first', 'Fastest buzzer'], ['picker', 'Tile picker']], def: 'first', helps: { first: 'On buzzer questions, whoever buzzes first.', picker: 'Whoever picked the tile has to answer it. You can still open the buzzers after that.' } },
    { key: 'spam', tab: 'answers', type: 'choice', label: 'Buzzing', help: '', options: [['once', 'Once'], ['free', 'No limit']], def: 'once', helps: { once: 'One buzz per question, until the game host reopens the buzzers.', free: 'Wrong guessers can buzz again right away.' } },
    { key: 'time', tab: 'answers', type: 'choice', label: 'Time limit', help: 'Starts when the question is shown. A question can have its own.', options: [['0', 'Off'], ['15', '15 sec'], ['30', '30 sec'], ['60', '60 sec']], def: '30', say: (v) => (v === '0' ? 'No time limit' : v + ' sec') },
    { key: 'minus', tab: 'points', type: 'choice', label: 'Wrong answers', help: 'What a wrong answer costs.', options: [['none', 'No minus'], ['half', 'Half'], ['full', 'Full']], def: 'half', say: (v) => ({ none: 'No minus points', half: 'Wrong costs half', full: 'Wrong costs full' })[String(v)] ?? '' },
    { key: 'below', tab: 'points', type: 'toggle', label: 'Scores below 0', help: 'Off means nobody drops under 0.', def: true },
    { key: 'bonus', tab: 'points', type: 'choice', label: 'Bonus tiles', help: 'Hidden on every board: double points, steals and free guesses.', options: [['0', 'Off'], ['2', '2'], ['4', '4'], ['6', '6']], def: '2', say: (v) => (v === '0' ? '' : v + ' bonus tiles') },
    { key: 'react', tab: 'extras', type: 'toggle', label: 'Reactions', help: 'Players can send hearts, laughs and boos during the game.', def: true },
    { key: 'final', tab: 'quiz', type: 'toggle', label: 'Final question', help: 'After the last board, everyone secretly bets points on one last question.', def: true, say: (v) => (v ? 'Final bet' : 'No final bet') },
  ],
};
