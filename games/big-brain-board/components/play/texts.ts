// What the game says at each moment. Same sentences as the prototype.
import { t } from '@/core/i18n/lang';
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
    answered: !!my && q.has.includes(q.kind === 'all' ? me : my), done: t('{n} of {all} have answered', { n: seats.filter((s) => hasAnswer(q, s)).length, all: seats.length }),
    iWrite: !!writer && writer === me, writer, given: !!my && q.given.includes(my), alone: (mySide?.members.length ?? 0) < 2,
    duo, inDuo: duo.includes(me), wonBy: Object.entries(q.marks).find(([k, m]) => k.startsWith('b') && m.k === 'r')?.[1].side ?? '',
  };
}
export type Facts = ReturnType<typeof facts>;

const curName = (g: G, f: Facts) => { const c = f.cur; return !c ? '' : c.auto ? sideName(g, c.id) : nameOf(g, c.who) + (g.teams ? ` (${sideName(g, c.id)})` : ''); };
const mustAnswer = (g: G, f: Facts) => (g.teams ? t('{team} have to answer this one.', { team: curName(g, f) }) : t('{name} has to answer this one.', { name: curName(g, f) }));

/** The sentence in the middle of the question window. */
export function sayText(g: G, q: QuestionView, f: Facts, unmarked: boolean): string {
  const host = g.play.isGameHost, { my } = g.play, boss = hostName(g);
  if (q.at === 'fin' && host && q.shown && unmarked) return t('Mark every answer to see who won.');
  if (q.shown) return '';
  if (host && !q.asked && !q.buzz.length) return f.live ? t('Read it out loud. Buzzers are open.') : t('Players are waiting for the question.');
  if (!(q.asked || f.live)) return '';
  // The highlighted row with "Right" and "Wrong" says it already.
  if (host && f.cur) return '';
  if (f.over && !f.cur) return !host && f.live ? '' : t("Time's up!") + (host && f.group ? ` ${f.done}.` : '');
  switch (q.kind) {
    case 'color': return host ? t('{done}. Show the answer to see who is closest.', { done: f.done }) : f.answered ? t('Sent!') : t('Mix the color you think it is!');
    case 'mc': return host ? t('{done}. Show the answer to hand out the points.', { done: f.done }) : f.answered ? t('You can still change it.') : t('Pick your answer!');
    case 'all':
      if (host) return '';
      return f.answered ? t('Sent! Only {boss} can see what you wrote.', { boss }) : g.teams && my ? t('Everyone on your team answers. Together you are right or wrong.') : '';
    case 'match': {
      const other = nameOf(g, f.duo.find((id) => id !== g.view.me) ?? '');
      if (host) return t('{done}. Show the answer to see who matched.', { done: f.done });
      if (!my) return '';
      if (!f.duo.length) return t('Word match needs two players on a team. You sit this one out.');
      if (!f.inDuo) return t('{names} play this one. No helping!', { names: both(f.duo.map((id) => nameOf(g, id))) });
      return q.myWord ? (f.answered ? t('You both answered! Did you match?') : t('Sent! Waiting for {other}.', { other })) : t('Write what you think {other} writes!', { other });
    }
    case 'team': return host ? '' : !my ? '' : f.answered ? t('Locked in! Only {boss} can see it.', { boss }) : t('Talk it over and agree on one answer.');
    case 'pair': {
      if (host) return g.play.sides.some((s) => q.hasClue.includes(s.id) && !q.given.includes(s.id)) ? t('Check the clue, then show it to the team.') : g.play.sides.every((s) => q.given.includes(s.id)) ? '' : t('The writers are busy.');
      if (!my) return '';
      if (f.iWrite && !f.given) return q.hasClue.includes(my) ? t('Sent! Only {boss} can see it for now.', { boss }) : t('Write your clue. Only {boss} sees it first.', { boss });
      if (f.iWrite && !f.alone) return t('No helping! Your team answers now.');
      return f.given ? (f.answered ? t('Sent! Only {boss} can see it.', { boss }) : t('Read the clue and answer!')) : t('{name} is writing a clue for you...', { name: nameOf(g, f.writer) });
    }
  }
  const mine = !host && !!my && f.cur?.id === my, firstBuzz = q.buzz.length - q.from === 1;
  if (f.auto) return (mine ? (g.teams ? t('Your team has to answer this one. Say it out loud!') : t('You have to answer this one. Say it out loud!')) : mustAnswer(g, f)) + (f.over ? (' ' + t("Time's up!")) : '');
  if (f.cur) return mine ? (firstBuzz ? t('You buzzed first! Say your answer out loud.') : t('Your turn! Say your answer out loud.')) : t(firstBuzz ? '{name} buzzed first!' : '{name} buzzed next!', { name: curName(g, f) });
  if (q.from > 0 && q.buzz.length === q.from && f.anyMay) return f.may ? t('Buzzers are open again. Go for it!') : t('Buzzers are open again for everyone.');
  if (!f.anyMay) return t('Nobody is left to buzz.');
  if (host) return q.buzz.length ? (setting(g.view, 'spam') === 'free' ? t('Wrong! Buzzers are open again.') : t('Wrong! Buzzers are open again for everyone else.')) : t('Buzzers are open.');
  if (!f.may) return f.first?.auto && f.first.id === my && q.buzz.length === 1 ? t('Wrong! The others can buzz now.') : t('You already buzzed. The others can try now.');
  return q.buzz.length ? t('Wrong! Buzzers are open again.') : t('Buzz first, then say your answer out loud.');
}

/** The same for the big screen, where nobody is "you". */
export function tvSayText(g: G, q: QuestionView, f: Facts): string {
  if (q.shown || (f.live && !q.asked && !f.cur && !q.buzz.length)) return '';
  if (f.over && !f.cur) return t("Time's up!");
  if (f.cur) return f.cur.auto ? mustAnswer(g, f) : t('{name} buzzed first!', { name: curName(g, f) });
  if (q.kind === 'pair' && !q.given.length) return q.asked ? t('One player per team is writing a clue.') : '';
  if (f.group) return q.asked ? f.done : '';
  return !f.anyMay ? t('Nobody is left to buzz.') : q.buzz.length ? t('Wrong! Buzzers are open again.') : t('Grab your phone and buzz!');
}

export function kindText(g: G, q: QuestionView, f: Facts): string {
  switch (q.kind) {
    case 'match': return t('Word match');
    case 'team': return t('Every team types');
    case 'pair': return t('Team clue');
    case 'color': return t('Color');
    case 'mc': return t('Multiple choice');
    case 'all': return t('Everyone types');
    case 'buzz': return t('Buzzer');
    case 'first': return f.auto ? t(g.teams ? '{team} answer' : '{name} answers', { team: sideName(g, f.cur!.id), name: sideName(g, f.cur!.id) }) : t('Buzzer');
  }
}

/** Small text next to a side in the list. */
export function rowText(g: G, q: QuestionView, f: Facts, s: SideView): string {
  const has = hasAnswer(q, s), text = answerOf(g, q, s), see = g.play.isGameHost || q.shown, bet = q.at === 'fin' && see ? ', ' + t('bet {n}', { n: q.bets[s.id] ?? 0 }) : '';
  if (q.kind === 'match' && !has) {
    const duo = q.duo[s.id] ?? [], busy = duo.filter((id) => !q.hasWord.includes(id)).map((id) => nameOf(g, id));
    return !duo.length ? t('Needs two players') : q.shown ? t('Not finished') : busy.length > 1 ? t('{names} are writing...', { names: both(busy) }) : t('{name} is writing...', { name: busy[0] });
  }
  if (q.kind === 'pair' && !has && !q.shown) {
    if (!q.hasClue.includes(s.id)) return t('{name} is writing...', { name: nameOf(g, q.writers[s.id] ?? '') });
    return q.given.includes(s.id) ? t('Answering...') : g.play.isGameHost ? t('Clue is ready') : t('Clue is in');
  }
  if (f.live) return '';
  if (has) return !see || text === undefined ? t('Answered') : (q.kind === 'color' ? (q.hex ? t('{n}% match', { n: matchPercent(text, q.hex) }) : t('Answered')) : q.kind === 'mc' ? t('Picked {text}', { text }) : text) + bet;
  return q.shown ? t('No answer') + bet : f.over ? t('Too slow') : q.kind === 'color' ? t('Still mixing...') : q.kind === 'mc' ? t('Still thinking...') : t('Still typing...');
}

export function markText(q: QuestionView, m: QuestionView['marks'][string]): string {
  const right = m.k === 'r', word = q.kind === 'match';
  if (q.at === 'ex') return right ? (m.color ? t('Closest!') : word ? t('Same word!') : t('Right!')) : word ? t('No match') : t('Wrong');
  const points = m.d ? (m.d < 0 ? '\u2212' + -m.d : String(m.d)) : '0';
  return right ? t(m.color ? 'Closest, +{n}' : word ? 'Same word, +{n}' : 'Right, +{n}', { n: points }) : t(word ? 'No match, {n}' : 'Wrong, {n}', { n: points });
}
