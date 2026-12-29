'use client';
// The open question: what everyone sees, the players' controls and the game host's buttons.
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode, type RefObject } from 'react';
import { Dialog } from '@/core/ui/dialogs';
import type { IconName } from '@/core/ui/icon-data';
import { Avatar, Icon } from '@/core/ui/pixels';
import { gap, hexOf, inkOn, type Hsl } from '../../quiz-file/color';
import type { Media } from '../../quiz-file/quiz';
import type { GameAction } from '../../rules/apply';
import type { QuestionView, SideView } from '../../view/view';
import { ColorPicker } from '../color-picker';
import { Avatars, BonusBanner, canReact, hostName, labelOf, nameOf, num, playerOf, Reactions, setting, sideName, sideOf, WhoIsDone, type G } from './shared';
import { facts, kindText, markText, rowText, sayText, type Facts, hasAnswer, seatsOf } from './texts';

const KIND_ICON: Record<QuestionView['kind'], IconName> = { buzz: 'buzz', first: 'mic', all: 'pencil', mc: 'list', color: 'drop', pair: 'people', team: 'bubble', match: 'match' };
const LETTERS = 'ABCDEF';

/** `team` = the team of a single player who has their own row. */
type Row = { side: SideView; key: string; order: string; who: string; current: boolean; team?: string };
/** Who is listed below the question, and in which order. */
export function rowsOf(g: G, q: QuestionView, f: Facts): Row[] {
  if (!(q.asked || f.live)) return [];
  if (!q.shown && (q.kind === 'mc' || (q.kind === 'color' && !g.play.isGameHost))) return [];
  let rows: Row[];
  // "Everyone types" in teams: one row per player. In the final one per team, because a team has one bet.
  if (q.kind === 'all' && g.teams && q.at !== 'fin') {
    return seatsOf(g, q).map((side) => ({ side, key: side.id, order: '', who: '', current: false, team: g.play.sides.find((s) => s.members.includes(side.id))!.name })).filter((r) => !g.phone || g.play.sides.find((s) => s.id === g.play.my)?.members.includes(r.key));
  }
  if (f.live) {
    const start = f.first?.auto ? 1 : 0;
    rows = q.buzz.flatMap((b, i) => {
      const side = sideOf(g, b.id);
      return side ? [{ side, key: 'b' + b.n, order: b.auto ? '' : ['1st', '2nd', '3rd'][i - start] ?? `${i - start + 1}th`, who: g.teams && !b.auto ? nameOf(g, b.who) : '', current: f.cur?.n === b.n }] : [];
    }).reverse();
  } else {
    const far = (s: SideView) => { const a = q.answers[s.id]; return a && q.hex ? gap(a, q.hex) : 9; };
    const sides = q.kind === 'color' && q.shown ? g.play.sides.slice().sort((x, y) => far(x) - far(y)) : g.play.sides;
    rows = sides.map((side) => ({ side, key: side.id, order: '', who: '', current: false }));
  }
  return g.phone ? rows.filter((r) => r.side.id === g.play.my) : rows;
}

export function Chips({ g, q, f, tv = false }: { g: G; q: QuestionView; f: Facts; tv?: boolean }) {
  const points = q.at === 'ex' ? 'Example, no points' : q.at === 'fin' ? (g.play.my ? `Your bet: ${q.points}` : 'Final question') : `${q.points} points`;
  const clock = q.asked && !q.shown && f.seconds !== null && q.limit > 0;
  return (
    <>
      <div className="qtop">
        <span className="px chip pf">{q.cat}</span><span className="px chip pts pf">{points}</span>
        {!tv && g.play.isGameHost && <span className="px chip kind pf"><Icon name={KIND_ICON[q.kind]} /><span>{kindText(g, q, f)}</span></span>}
        {clock && <span className={'px chip clock pf' + (f.seconds! <= 5 ? ' low' : '')} role="timer" aria-label="Seconds left"><Icon name="clock" s={tv ? 3 : 2} /><span>{f.over ? "Time's up!" : f.paused ? `${f.seconds} (paused)` : `${f.seconds} sec`}</span></span>}
      </div>
      {clock && <div className="tbar"><i style={{ width: `${Math.min(100, (f.ms! / (q.limit * 1000)) * 100)}%` }} /></div>}
    </>
  );
}

function BigMedia({ media: m, alt, autoPlay, reveal = false }: { media: Media; alt: string; autoPlay: boolean; reveal?: boolean }) {
  return (
    <div className={'qmedia' + (reveal ? ' reveal' : '')}>
      {m.k === 'pic' && <img className="mimg" src={m.u} alt={alt} />}
      {m.k === 'snd' && <audio controls autoPlay={autoPlay} src={m.u} />}
      {m.k === 'vid' && <video controls playsInline autoPlay={autoPlay} src={m.u} />}
    </div>
  );
}

/** The picture, sound or video of the answer. Before the reveal only the game host has it, as a small preview. */
export function AnswerMedia({ g, q }: { g: G; q: QuestionView }) {
  const m = q.answerMedia;
  if (!m || g.phone) return null;
  // It starts by itself on one device only: the big screen, or the game host's when there is none.
  if (q.shown) return <BigMedia reveal media={m} alt="Picture for the answer" autoPlay={g.tv || (g.play.isGameHost && !setting(g.view, 'screen'))} />;
  return (
    <div className="px mcard">
      {m.k === 'pic' && <img className="mimg" src={m.u} alt="Picture for the answer" />}
      {m.k === 'snd' && <audio controls src={m.u} />}
      {m.k === 'vid' && <video controls playsInline src={m.u} />}
      <span className="qn"><strong className="pf">Shown with the answer</strong><span>Only you can see this</span></span>
    </div>
  );
}

export function QuestionText({ q, text, autoPlay = false }: { q: QuestionView; text: string; autoPlay?: boolean }) {
  return (
    <>
      <p className="asking pf">{text}</p>
      {/* The answer's picture or sound takes its place, so two sounds never play together. */}
      {q.media && !(q.shown && q.answerMedia) && <BigMedia media={q.media} alt="Picture for this question" autoPlay={autoPlay} />}
    </>
  );
}

export function Waiting({ g, q, f }: { g: G; q: QuestionView; f: Facts }) {
  const boss = hostName(g);
  return (
    <>
      <p className="asking pf">{f.live ? 'Listen up!' : 'Get ready!'}</p>
      <p className="shout">{f.live ? `${boss} is reading the question. Buzz as soon as you know it!` : `${boss} is about to show the question.`}</p>
    </>
  );
}

export function Options({ g, q, f, tv = false }: { g: G; q: QuestionView; f: Facts; tv?: boolean }) {
  const host = g.play.isGameHost, mine = g.play.my ? q.answers[g.play.my] : undefined;
  return (
    <ul className="opts">
      {(q.options ?? []).map((t, i) => {
        const k = LETTERS[i]!, good = q.right === i, isMine = mine === k;
        if (!t.trim()) return null;
        const picked = g.play.sides.filter((s) => (host || q.shown) && q.answers[s.id] === k), cls = 'px opt' + (good ? ' good' : q.shown && isMine ? ' badly' : isMine ? ' mine' : '');
        const inside = (
          <>
            <span className="ok2 pf">{k}</span><span className="ot pf">{t}</span>
            {good && <span className="oi" role="img" aria-label="Right answer"><Icon name="check" s={tv ? 4 : 3} /></span>}
            {!tv && q.shown && isMine && !good && <span className="oi" role="img" aria-label="Wrong"><Icon name="close" s={3} /></span>}
            <span className="avs">{picked.flatMap((s) => s.members.slice(0, 4)).map((id) => { const p = playerOf(g, id); return p && <Avatar key={id} look={p.look} />; })}</span>
          </>
        );
        return <li key={k}>{tv ? <div className={cls}>{inside}</div> : <button type="button" className={cls} disabled={host || !g.play.my || !q.asked || q.shown || f.over} aria-pressed={isMine} onClick={() => void g.act({ type: 'answer', n: q.n, text: k })}>{inside}</button>}</li>;
      })}
    </ul>
  );
}

export function RightAnswer({ q }: { q: QuestionView }) {
  const note = q.shown ? 'The answer is' : 'Only you see this';
  if (q.hex) return <div className="px truth" style={{ '--face': q.hex, '--side': q.hex, color: inkOn(q.hex) } as CSSProperties}><span className="tt">{note}</span><strong className="tt pf">{q.hex}</strong></div>;
  // Only a picture or sound as the answer: its preview already says who can see it.
  if (!q.shown && !q.answer && q.answerMedia) return null;
  return q.answer !== null ? <div className={'px ans' + (q.shown ? '' : ' own')}><span>{note}</span><strong className="pf">{q.answer || (q.answerMedia ? '' : 'No answer written')}</strong></div> : null;
}

export function Steal({ g, q, f }: { g: G; q: QuestionView; f: Facts }) {
  const { my, isGameHost: host, sides } = g.play, won = f.wonBy, points = sideOf(g, won) && q.points;
  if (q.stole) return <p className="say2 pf hot" role="status">{sideName(g, q.stole.by)} stole {q.stole.d} points from {sideName(g, q.stole.from)}!</p>;
  if (q.bonus !== 'steal' || !won || sides.length < 2) return null;
  if (g.tv || !(host || my === won)) return <p className="say2 pf" role="status">{sideName(g, won)} is choosing who to steal from...</p>;
  return (
    <div className="px steal"><strong className="pf">{my === won ? `Who do you steal ${points} points from?` : `Who does ${sideName(g, won)} steal ${points} points from?`}</strong>
      <div className="strow">
        {sides.filter((s) => s.id !== won).map((s) => <button key={s.id} type="button" className="px btn small plain" onClick={() => void g.act({ type: 'steal', n: q.n, from: s.id })}><Avatars g={g} side={s} /><span>{labelOf(g, s)}</span><b>{num(s.score)}</b></button>)}
      </div>
    </div>
  );
}

export function Judge({ g, q, f, rows, tv = false }: { g: G; q: QuestionView; f: Facts; rows: Row[]; tv?: boolean }) {
  const host = g.play.isGameHost, last = useRef({ key: '', at: 0 });
  const mark = (key: string, k: 'r' | 'w') => {
    // The same button takes the mark back, so a double tap must not do both.
    const t = Date.now(), id = key + k;
    if (last.current.key === id && t - last.current.at < 500) return;
    last.current = { key: id, at: t };
    void g.act({ type: 'mark', n: q.n, key, k: q.marks[key]?.k === k ? null : k });
  };
  return (
    <ul className={'judge' + (tv ? ' tvj' : '')}>
      {rows.map(({ side: s, key, order, who, current, team }) => {
        const m = q.marks[key], right = m?.k === 'r', wrong = m?.k === 'w', has = hasAnswer(q, s), color = q.kind === 'color' ? q.answers[s.id] : undefined;
        const can = host && (q.at === 'fin' && q.shown ? true : q.kind === 'mc' || q.kind === 'color' || q.kind === 'match' ? q.shown && has : f.live || has), [plus, minus] = q.worth[s.id] ?? [0, 0], ex = q.at === 'ex';
        const clue = q.kind === 'pair' && (host || q.shown) ? q.clues[s.id] : undefined;
        return (
          <li key={key} className={'px jd' + (right ? ' r' : wrong ? ' w' : current ? ' cur' : '')}>
            {order && <span className="ord pf">{order}</span>}
            <Avatars g={g} side={s} />
            {color && <span className="dot" style={{ background: color }} />}
            <span className="jn"><strong>{who ? `${who}, ${s.name}` : team ? `${s.name}, ${team}` : labelOf(g, s)}</strong>{clue && <span className="clt">{nameOf(g, q.writers[s.id] ?? '')} wrote: {clue}</span>}<span className="sub">{rowText(g, q, f, s)}</span></span>
            {!tv && host && q.kind === 'pair' && clue && !q.given.includes(s.id) && !q.shown && <button type="button" className="px btn small yellow" onClick={() => void g.act({ type: 'give', n: q.n, side: s.id })}><span><Icon name="eye" /></span><span>Show to team</span></button>}
            {!tv && can && (
              <>
                <button type="button" className={'px btn small ' + (right || !m ? 'mint' : 'plain')} aria-pressed={right} aria-label={`${s.name} got it right`} onClick={() => mark(key, 'r')}><span><Icon name="check" /></span><span className="rw">Right</span><span>{ex ? '' : `+${plus}`}</span></button>
                <button type="button" className={'px btn small ' + (wrong || !m ? 'red' : 'plain')} aria-pressed={wrong} aria-label={`${s.name} got it wrong`} onClick={() => mark(key, 'w')}><span><Icon name="close" /></span><span className="rw">Wrong</span><span>{ex ? '' : minus ? `\u2212${minus}` : '0'}</span></button>
              </>
            )}
            {!host && m && <span className={'pf res ' + (right ? 'ok' : 'no')}>{markText(q, m)}</span>}
          </li>
        );
      })}
    </ul>
  );
}

/** One text field with a send button. Empties itself only after the server took it. */
function SendForm({ id, label, placeholder, max, onText, onSend }: { id: string; label: string; placeholder: string; max: number; onText?: (text: string) => void; onSend: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState(''), [busy, setBusy] = useState(false);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !text.trim()) return;
    setBusy(true);
    if (await onSend(text.trim())) setText('');
    setBusy(false);
  };
  return (
    <form className="typeit" onSubmit={send}>
      <label className="sr" htmlFor={id}>{label}</label>
      <span className="px inp"><input id={id} type="text" maxLength={max} autoComplete="off" placeholder={placeholder} value={text} onChange={(e) => { setText(e.target.value); onText?.(e.target.value); }} /></span>
      <button type="submit" className="px btn" disabled={busy || !text.trim()}><span><Icon name="export" /></span><span>Send</span></button>
    </form>
  );
}

/** The field a whole team types in. The newest text wins; nobody's cursor jumps while they type. */
function ShareForm({ g, q }: { g: G; q: QuestionView }) {
  const [text, setText] = useState(q.shared?.text ?? ''), typed = useRef(0), wanted = useRef<string | null>(null), busy = useRef(false);
  const side = sideOf(g, g.play.my)!, remote = q.shared?.text ?? '', by = q.shared?.by;
  useEffect(() => {
    // My own typing is newer than what the server just sent, so wait for a short pause.
    const wait = Math.max(0, 700 - (Date.now() - typed.current)), t = setTimeout(() => { if (wanted.current === null && !busy.current) setText(remote); }, wait);
    return () => clearTimeout(t);
  }, [remote]);
  const push = async () => {
    if (busy.current) return;
    busy.current = true;
    // Only the newest text is sent, however fast someone types.
    while (wanted.current !== null) { const next = wanted.current; wanted.current = null; await g.act({ type: 'share', n: q.n, text: next }); }
    busy.current = false;
  };
  return (
    <form className="share" onSubmit={(e) => { e.preventDefault(); wanted.current = null; if (text.trim()) void g.act({ type: 'lock', n: q.n, text: text.trim() }); }}>
      <div className="shh"><Avatars g={g} side={side} /><label htmlFor="team-answer">{!by ? 'Everyone on your team can type here.' : `${by === g.view.me ? 'You' : nameOf(g, by)} typed last.`}</label></div>
      <div className="typeit">
        <span className="px inp"><input id="team-answer" type="text" maxLength={60} autoComplete="off" placeholder="Your team's answer" value={text} onChange={(e) => { setText(e.target.value); typed.current = Date.now(); wanted.current = e.target.value; void push(); }} /></span>
        <button type="submit" className="px btn" disabled={!text.trim()}><span><Icon name="check" /></span><span>Lock it in</span></button>
      </div>
    </form>
  );
}

/** Something chosen or typed but not sent yet. It is sent by itself when the time runs out. */
type Draft = RefObject<GameAction | null>;

function ColorForm({ g, q, draft }: { g: G; q: QuestionView; draft: Draft }) {
  const [color, setColor] = useState<Hsl>({ h: 200, s: 50, l: 50 });
  const answer = (c: Hsl): GameAction => ({ type: 'answer', n: q.n, text: hexOf(c) });
  return (
    <form className="colf" onSubmit={(e) => { e.preventDefault(); void g.act(answer(color)); }}>
      <ColorPicker value={color} onChange={(c) => { setColor(c); draft.current = answer(c); }} />
      <button type="submit" className="px btn"><span><Icon name="export" /></span><span>Send my color</span></button>
    </form>
  );
}

/** Everything a player can press or type. */
function PlayerControls({ g, q, f, draft }: { g: G; q: QuestionView; f: Facts; draft: Draft }) {
  const { my } = g.play, n = q.n;
  if (!my || q.shown) return null;
  const typing = q.asked && !f.over, list: ReactNode[] = [];
  if (f.live) {
    const open = f.may && !f.cur;
    const text = open ? 'BUZZ!' : f.over && !f.cur ? "Time's up!" : f.auto ? (f.cur!.id === my ? 'Your turn!' : 'Locked') : f.cur?.id === my ? 'You buzzed!' : 'Locked';
    list.push(<button key="b" type="button" className="px buzz pf" disabled={!open} onPointerDown={(e) => { if (open && e.button === 0) void g.act({ type: 'buzz', n }); }} onClick={() => void g.act({ type: 'buzz', n })}><span>{text}</span></button>);
    if (open && !g.phone) list.push(<p key="s" className="spc">Or press the space bar</p>);
  }
  if (q.kind === 'color' && typing && !f.answered) list.push(<ColorForm key="c" g={g} q={q} draft={draft} />);
  if (q.kind === 'pair' && f.iWrite && typing && !q.hasClue.includes(my)) list.push(<SendForm key="cl" id="my-clue" label="Your clue" placeholder="Write your clue" max={120} onSend={(text) => g.act({ type: 'clue', n, text })} />);
  if (q.kind === 'team' && typing && !f.answered) list.push(<ShareForm key="sh" g={g} q={q} />);
  if (q.kind === 'team' && f.answered) {
    list.push(<div key="lk" className="px clue"><span>Your team&apos;s answer</span><strong className="pf">{q.answers[my]}</strong></div>);
    if (!f.over && !q.marks[my]) list.push(<button key="rd" type="button" className="px btn small plain reo" onClick={() => void g.act({ type: 'redo', n })}><span>Change our answer</span></button>);
  }
  if (q.kind === 'match' && f.inDuo) {
    if (q.myWord) list.push(<div key="w" className="px clue"><span>You wrote</span><strong className="pf">{q.myWord}</strong></div>);
    else if (typing) list.push(<SendForm key="wf" id="my-word" label="Your word" placeholder="Your word" max={30} onText={(text) => { draft.current = text.trim() ? { type: 'word', n, text: text.trim() } : null; }} onSend={(text) => g.act({ type: 'word', n, text })} />);
  }
  if (typing && !f.answered && (q.kind === 'all' || (q.kind === 'pair' && f.given && (!f.iWrite || f.alone)))) {
    list.push(<SendForm key="a" id="my-answer" label="Your answer" placeholder="Type your answer" max={60} onText={(text) => { draft.current = text.trim() ? { type: 'answer', n, text: text.trim() } : null; }} onSend={(text) => g.act({ type: 'answer', n, text })} />);
  }
  return <>{list}</>;
}

/** What the space bar does for the game host right now. */
export function hostStep(g: G, q: QuestionView, f: Facts): 'show' | 'hint' | 'reveal' | '' {
  if (!g.play.isGameHost || q.shown || (f.cur && !f.auto)) return '';
  return !q.asked ? 'show' : q.tips < q.hints.length ? 'hint' : f.cur ? '' : 'reveal';
}
export const stepAction = (q: QuestionView, step: 'show' | 'hint' | 'reveal'): GameAction => (step === 'show' ? { type: 'show', n: q.n } : step === 'hint' ? { type: 'hint', n: q.n, i: q.tips } : { type: 'reveal', n: q.n, buzz: q.buzz.length });

const Key = () => <span className="kb">Space</span>;

export function Question({ g, q, onEdit }: { g: G; q: QuestionView; onEdit: () => void }) {
  const f = facts(g, q), host = g.play.isGameHost, { my } = g.play, rows = rowsOf(g, q, f), step = hostStep(g, q, f), draft = useRef<GameAction | null>(null);
  const unmarked = rows.some((r) => !q.marks[r.key]), say = sayText(g, q, f, unmarked), writing = f.iWrite && !f.given && q.kind === 'pair';

  // A color, word or answer that is ready but not sent still counts when the time is up.
  const act = useRef(g.act), answered = f.answered || !!q.myWord;
  useEffect(() => { act.current = g.act; });
  useEffect(() => {
    if (!f.over) return;
    if (draft.current && !answered) void act.current(draft.current);
    draft.current = null;
  }, [f.over, answered]);

  const seeText = q.text !== null && (host || q.asked) && (!g.phone || f.iWrite);
  const hints = host ? q.hints : q.hints.slice(0, q.tips), showHints = (q.asked || f.live) && !q.shown && !g.phone && hints.length > 0;
  const buzzed = q.buzz.length > q.from, reopen = host && !q.shown && (f.live ? buzzed || f.over : f.over);
  // Nothing goes on without it: then it is a big button, otherwise it waits behind "More".
  const stuck = reopen && !f.cur && (f.over || (f.live && !f.anyMay)), [more, setMore] = useState(false);
  // Everyone answers at once: signs show who is done. The game host gets rows only for what can be marked.
  const together = f.group && q.asked && !q.shown && !f.over, seats = seatsOf(g, q), ready = (s: SideView) => hasAnswer(q, s) || !!q.marks[s.id] || (q.kind === 'pair' && q.hasClue.includes(s.id) && !q.given.includes(s.id));
  const list = host ? (together ? rows.filter((r) => ready(r.side)) : rows) : q.shown ? rows : f.live ? rows.filter((r) => q.marks[r.key]) : [];
  const signs = !together ? [] : host ? seats.filter((s) => !ready(s)) : seats;
  const again = <button type="button" className="px btn small yellow reo" onClick={() => void g.act({ type: 'reopen', n: q.n, buzz: q.buzz.length })}><span><Icon name="undo" /></span><span>{f.group ? 'Give more time' : f.auto ? 'Open buzzers for everyone' : 'Reopen buzzers for everyone'}</span></button>;

  return (
    <Dialog label="Question" className="qover" panel="dlg ask">
      <Chips g={g} q={q} f={f} />
      <div className="qbody">
        <BonusBanner bonus={q.bonus} />
        {host && q.task && <div className="px task"><span>The writers see</span><strong>{q.task}</strong></div>}
        {seeText && <QuestionText q={q} text={writing ? q.task ?? q.text! : q.text!} />}
        {q.kind === 'pair' && f.given && !q.shown && my && <div className="px clue"><span>{nameOf(g, f.writer)} wrote</span><strong className="pf">{q.clues[my]}</strong></div>}
        {g.phone && q.asked && !q.shown && !f.iWrite && <p className="lookq"><Icon name="tv" /><span>The question is on the big screen.</span></p>}
        {q.options && <Options g={g} q={q} f={f} />}
        <RightAnswer q={q} />
        {showHints && (
          <ol className="hints" aria-live="polite">
            {hints.map((t, i) => {
              const seen = i < q.tips, next = host && i === q.tips;
              // The game host only needs the next hint, or the last one when all are out.
              if (host && i !== Math.min(q.tips, hints.length - 1)) return null;
              return (
                <li key={i} className={seen ? 'hint on' : 'hint'}><span className="hn pf">Hint {i + 1}{host && hints.length > 1 && `/${hints.length}`}</span><span className="ht">{t}</span>
                  {next && <button type="button" className="px btn small yellow" onClick={() => g.step({ type: 'hint', n: q.n, i })}><span><Icon name="bulb" /></span><span>Show hint</span>{step === 'hint' && <Key />}</button>}
                  {host && seen && <span className="hs on">Shown</span>}
                </li>
              );
            })}
          </ol>
        )}
        {!host && !q.asked && <Waiting g={g} q={q} f={f} />}
        <AnswerMedia g={g} q={q} />
        {say && <p className={'say2 pf' + (f.cur ? ' hot' : '')} role="status">{say}</p>}
        {!host && <PlayerControls key={q.n} g={g} q={q} f={f} draft={draft} />}
        {q.shown && <Steal g={g} q={q} f={f} />}
        <Judge g={g} q={q} f={f} rows={list} />
        {signs.length > 0 && <WhoIsDone g={g} sides={signs} has={q.has} />}
        {stuck && again}
        {q.shown && canReact(g) && <Reactions g={g} />}
      </div>
      {host && more && (
        <div className="tools" onClick={() => setMore(false)}>
          <button type="button" className="px btn small plain" aria-label="Edit this question" onClick={onEdit}><span><Icon name="pencil" /></span><span>Edit</span></button>
          {q.at !== 'ex' && <button type="button" className="px btn small plain" onClick={() => g.step({ type: 'put', n: q.n })}><span><Icon name="back" /></span><span>{q.at === 'fin' ? 'Back to bets' : 'Put it back'}</span></button>}
          {q.at === 'ex' && !q.shown && <button type="button" className="px btn small plain" onClick={() => g.step({ type: 'close', n: q.n })}><span><Icon name="close" /></span><span>Close example</span></button>}
          {!q.shown && !f.over && q.limit > 0 && <button type="button" className="px btn small plain" onClick={() => void g.act({ type: 'notime', n: q.n })}><span><Icon name="clock" /></span><span>Remove time limit</span></button>}
          {!q.asked && f.live && <button type="button" className="px btn small plain" onClick={() => g.step(stepAction(q, 'reveal'))}><span><Icon name="eye" /></span><span>Show answer</span></button>}
          {reopen && !stuck && again}
        </div>
      )}
      {host && (
        <div className="df">
          <button type="button" className={'px btn moreb ' + (more ? 'yellow' : 'plain')} aria-expanded={more} onClick={() => setMore(!more)}><span>More</span></button>
          {!q.asked && <button type="button" className="px btn mainb" onClick={() => g.step(stepAction(q, 'show'))}><span><Icon name="eye" /></span><span>Show question</span>{step === 'show' && <Key />}</button>}
          {q.asked && !q.shown && <button type="button" className="px btn sky mainb" onClick={() => g.step(stepAction(q, 'reveal'))}><span><Icon name="eye" /></span><span>Show answer</span>{step === 'reveal' && <Key />}</button>}
          {q.shown && <button type="button" className="px btn mainb" disabled={q.at === 'fin' && unmarked} onClick={() => g.step({ type: 'close', n: q.n })}><span>{q.at === 'fin' ? 'See final scores' : 'Back to board'}</span></button>}
        </div>
      )}
    </Dialog>
  );
}
