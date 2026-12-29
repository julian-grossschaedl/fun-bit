// What the game says at each moment. Same sentences as the prototype.
import { isLive } from '../../quiz-file/quiz';
import type { QuestionView, SideView } from '../../view/view';
import { matchPercent } from '../../quiz-file/color';
import { both, hostName, nameOf, setting, sideName, type G } from './shared';

/** Who has to answer: the sides, or every single player for "Everyone types" in teams. */
export const seatsOf = (g: G, q: QuestionView): SideView[] => (q.kind !== 'all' || !g.teams ? g.play.sides : g.play.sides.flatMap((s) => s.members.map((id) => ({ ...s, id, name: nameOf(g, id), members: [id] }))));
/** Has this side answered? In teams with "Everyone types": has anyone on it? */
export const hasAnswer = (q: QuestionView, s: SideView) => (q.kind === 'all' ? s.members.some((id) => q.has.includes(id)) : q.has.includes(s.id));
const answerOf = (g: G, q: QuestionView, s: SideView) => (q.kind !== 'all' || s.members.length < 2 ? q.answers[q.kind === 'all' ? s.members[0]! : s.id] : s.members.filter((id) => q.answers[id] !== undefined).map((id) => `${nameOf(g, id)}: ${q.answers[id]}`).join(', ') || undefined);

/** Facts about the open question that many parts need. */
export function facts(g: G, q: QuestionView) {
  const { my } = g.play, me = g.view.me, last = q.buzz.at(-1), cur = last && !q.marks['b' + last.n] ? last : null, live = isLive(q.kind);
  const ms = q.until !== null ? Math.max(0, q.until - g.now) : q.left, over = q.asked && !q.shown && q.over;
  // Only the server says when the time is over. A phone with a wrong clock must never lock its own buttons.
  const mySide = g.play.sides.find((s) => s.id === my), writer = my ? q.writers[my] ?? '' : '', duo = my ? q.duo[my] ?? [] : [], seats = seatsOf(g, q);
  return {
    cur, live, group: !live, over, seconds: ms === null ? null : Math.ceil(ms / 1000), ms,
    paused: !!cur && !cur.auto, auto: !!cur?.auto, first: q.buzz[0],
    may: !!my && !over && q.canBuzz.includes(my), anyMay: !over && q.canBuzz.length > 0,
    answered: !!my && q.has.includes(q.kind === 'all' ? me : my), done: `${seats.filter((s) => hasAnswer(q, s)).length} of ${seats.length} have answered`,
    iWrite: !!writer && writer === me, writer, given: !!my && q.given.includes(my), alone: (mySide?.members.length ?? 0) < 2,
    duo, inDuo: duo.includes(me), wonBy: Object.entries(q.marks).find(([k, m]) => k.startsWith('b') && m.k === 'r')?.[1].side ?? '',
  };
}
export type Facts = ReturnType<typeof facts>;

const curName = (g: G, f: Facts) => { const c = f.cur; return !c ? '' : c.auto ? sideName(g, c.id) : nameOf(g, c.who) + (g.teams ? ` (${sideName(g, c.id)})` : ''); };

/** The sentence in the middle of the question window. */
export function sayText(g: G, q: QuestionView, f: Facts, unmarked: boolean): string {
  const host = g.play.isGameHost, { my } = g.play, boss = hostName(g);
  if (q.at === 'fin' && host && q.shown && unmarked) return 'Mark every answer to see who won.';
  if (q.shown) return '';
  if (host && !q.asked && !q.buzz.length) return f.live ? 'Read it out loud. Buzzers are open.' : 'Players are waiting for the question.';
  if (!(q.asked || f.live)) return '';
  // The highlighted row with "Right" and "Wrong" says it already.
  if (host && f.cur) return '';
  if (f.over && !f.cur) return !host && f.live ? '' : "Time's up!" + (host && f.group ? ` ${f.done}.` : '');
  switch (q.kind) {
    case 'color': return host ? `${f.done}. Show the answer to see who is closest.` : f.answered ? 'Sent!' : 'Mix the color you think it is!';
    case 'mc': return host ? `${f.done}. Show the answer to hand out the points.` : f.answered ? 'You can still change it.' : 'Pick your answer!';
    case 'all':
      if (host) return '';
      return f.answered ? `Sent! Only ${boss} can see what you wrote.` : g.teams && my ? (q.at === 'fin' ? 'Everyone on your team answers!' : 'Everyone on your team answers. Every answer counts!') : '';
    case 'match': {
      const other = nameOf(g, f.duo.find((id) => id !== g.view.me) ?? '');
      if (host) return `${f.done}. Show the answer to see who matched.`;
      if (!my) return '';
      if (!f.duo.length) return 'Word match needs two players on a team. You sit this one out.';
      if (!f.inDuo) return `${both(f.duo.map((id) => nameOf(g, id)))} play this one. No helping!`;
      return q.myWord ? (f.answered ? 'You both answered! Did you match?' : `Sent! Waiting for ${other}.`) : `Write what you think ${other} writes!`;
    }
    case 'team': return host ? '' : !my ? '' : f.answered ? `Locked in! Only ${boss} can see it.` : 'Talk it over and agree on one answer.';
    case 'pair': {
      if (host) return g.play.sides.some((s) => q.hasClue.includes(s.id) && !q.given.includes(s.id)) ? 'Check the clue, then show it to the team.' : g.play.sides.every((s) => q.given.includes(s.id)) ? '' : 'The writers are busy.';
      if (!my) return '';
      if (f.iWrite && !f.given) return q.hasClue.includes(my) ? `Sent! Only ${boss} can see it for now.` : `Write your clue. Only ${boss} sees it first.`;
      if (f.iWrite && !f.alone) return 'No helping! Your team answers now.';
      return f.given ? (f.answered ? `Sent! Only ${boss} can see it.` : 'Read the clue and answer!') : `${nameOf(g, f.writer)} is writing a clue for you...`;
    }
  }
  const mine = !host && !!my && f.cur?.id === my, firstBuzz = q.buzz.length - q.from === 1;
  if (f.auto) return (mine ? (g.teams ? 'Your team has' : 'You have') + ' to answer this one. Say it out loud!' : curName(g, f) + (g.teams ? ' have' : ' has') + ' to answer this one.') + (f.over ? " Time's up!" : '');
  if (f.cur) return mine ? (firstBuzz ? 'You buzzed first! Say your answer out loud.' : 'Your turn! Say your answer out loud.') : curName(g, f) + (firstBuzz ? ' buzzed first!' : ' buzzed next!');
  if (q.from > 0 && q.buzz.length === q.from && f.anyMay) return f.may ? 'Buzzers are open again. Go for it!' : 'Buzzers are open again for everyone.';
  if (!f.anyMay) return 'Nobody is left to buzz.';
  if (host) return q.buzz.length ? (setting(g.view, 'spam') === 'free' ? 'Wrong! Buzzers are open again.' : 'Wrong! Buzzers are open again for everyone else.') : 'Buzzers are open.';
  if (!f.may) return f.first?.auto && f.first.id === my && q.buzz.length === 1 ? 'Wrong! The others can buzz now.' : 'You already buzzed. The others can try now.';
  return q.buzz.length ? 'Wrong! Buzzers are open again.' : 'Buzz first, then say your answer out loud.';
}

/** The same for the big screen, where nobody is "you". */
export function tvSayText(g: G, q: QuestionView, f: Facts): string {
  if (q.shown || (f.live && !q.asked && !f.cur && !q.buzz.length)) return '';
  if (f.over && !f.cur) return "Time's up!";
  if (f.cur) return curName(g, f) + (f.cur.auto ? (g.teams ? ' have' : ' has') + ' to answer this one.' : ' buzzed first!');
  if (q.kind === 'pair' && !q.given.length) return q.asked ? 'One player per team is writing a clue.' : '';
  if (f.group) return q.asked ? f.done : '';
  return !f.anyMay ? 'Nobody is left to buzz.' : q.buzz.length ? 'Wrong! Buzzers are open again.' : 'Grab your phone and buzz!';
}

export function kindText(g: G, q: QuestionView, f: Facts): string {
  switch (q.kind) {
    case 'match': return 'Word match';
    case 'team': return 'Every team types';
    case 'pair': return 'Team clue';
    case 'color': return 'Color';
    case 'mc': return 'Multiple choice';
    case 'all': return 'Everyone types';
    case 'buzz': return 'Buzzer';
    case 'first': return f.auto ? sideName(g, f.cur!.id) + (g.teams ? ' answer' : ' answers') : 'Buzzer';
  }
}

/** Small text next to a side in the list. */
export function rowText(g: G, q: QuestionView, f: Facts, s: SideView): string {
  const has = hasAnswer(q, s), text = answerOf(g, q, s), see = g.play.isGameHost || q.shown, bet = q.at === 'fin' && see ? `, bet ${q.bets[s.id] ?? 0}` : '';
  if (q.kind === 'match' && !has) {
    const duo = q.duo[s.id] ?? [], busy = duo.filter((id) => !q.hasWord.includes(id)).map((id) => nameOf(g, id));
    return !duo.length ? 'Needs two players' : q.shown ? 'Not finished' : busy.length > 1 ? both(busy) + ' are writing...' : `${busy[0]} is writing...`;
  }
  if (q.kind === 'pair' && !has && !q.shown) {
    if (!q.hasClue.includes(s.id)) return `${nameOf(g, q.writers[s.id] ?? '')} is writing...`;
    return q.given.includes(s.id) ? 'Answering...' : g.play.isGameHost ? 'Clue is ready' : 'Clue is in';
  }
  if (f.live) return '';
  if (has) return !see || text === undefined ? 'Answered' : (q.kind === 'color' ? (q.hex ? `${matchPercent(text, q.hex)}% match` : 'Answered') : q.kind === 'mc' ? `Picked ${text}` : text) + bet;
  return q.shown ? 'No answer' + bet : f.over ? 'Too slow' : q.kind === 'color' ? 'Still mixing...' : q.kind === 'mc' ? 'Still thinking...' : 'Still typing...';
}

export function markText(q: QuestionView, m: QuestionView['marks'][string]): string {
  const right = m.k === 'r', word = q.kind === 'match';
  if (q.at === 'ex') return right ? (m.color ? 'Closest!' : word ? 'Same word!' : 'Right!') : word ? 'No match' : 'Wrong';
  const points = m.d ? (m.d < 0 ? '\u2212' + -m.d : String(m.d)) : '0';
  return right ? (m.color ? 'Closest, +' : word ? 'Same word, +' : 'Right, +') + points : (word ? 'No match, ' : 'Wrong, ') + points;
}
