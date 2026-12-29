'use client';
// The running game on a player's device and on the TV.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import type { Reaction } from '@/core/realtime/client';
import type { RoomAction } from '@/core/room/types';
import type { RoomView } from '@/core/room/view';
import { LeaveDialog, SoundDialog } from '@/core/ui/dialogs';
import { GameBar, MenuDialog } from '@/core/ui/game-bar';
import { Icon } from '@/core/ui/pixels';
import { play as playSound, tone, useSound } from '@/core/ui/sound';
import type { GameAction } from '../../rules/apply';
import type { PlayView } from '../../view/view';
import { BUZZERS, REACTIONS } from './design-data';
import type { Where } from '../../quiz-file/quiz';
import { EditList, EditQuestion, openWhere } from './edit';
import { BackDialog, BetList, BetScreen, FixDialog, MovePlayers, WinnerBody, WinnerScreen } from './more';
import { AnswerMedia, Chips, hostStep, Judge, moment, Options, Question, QuestionText, RightAnswer, rowsOf, stepAction, Steal, tooEarly, Waiting } from './question';
import { BoardGrid, BonusBanner, canReact, litSide, Logo, mayPick, ReactIcon, Reactions, Scores, setting, spinning, statusText, type G } from './shared';
import { lang, t, t as tr } from '@/core/i18n/lang';
import { facts, tvSayText } from './texts';
import { translated } from './translated';

/** Server time, refreshed only while something on the screen moves with it. */
function useServerTime(skew: number, play: PlayView): number {
  const [now, setNow] = useState(() => Date.now() + skew);
  const until = Math.max(play.q?.until ?? 0, play.spinUntil);
  useEffect(() => {
    const tick = () => setNow(Date.now() + skew);
    tick();
    const t = setInterval(() => { tick(); if (Date.now() + skew > until + 500) clearInterval(t); }, 60);
    return () => clearInterval(t);
  }, [until, skew, play.q?.n]);
  return now;
}

/** Plays the right sound when the view changes. */
function useCues(view: RoomView, play: PlayView, now: number) {
  const old = useRef<PlayView | null>(null), beat = useRef('');
  useEffect(() => {
    const a = old.current, b = play;
    old.current = b;
    if (!a || a === b) return;
    const q = b.q, p = a.q && q && a.q.n === q.n ? a.q : null, size = (o: object) => Object.keys(o).length;
    if (q && p) {
      const last = q.buzz.at(-1);
      if (last && !last.auto && !p.buzz.some((x) => x.n === last.n)) {
        const i = Math.max(0, view.players.findIndex((x) => x.id === last.who));
        return tone(BUZZERS[i % BUZZERS.length]!.map((f, j) => [f, j * 0.09, 0.1]), i % 2 ? 'sawtooth' : 'square', 0.08, 'buzz');
      }
      if (q.stole && !p.stole) return playSound('steal');
      const fresh = Object.entries(q.marks).filter(([k, m]) => p.marks[k]?.k !== m.k);
      if (fresh.length) return playSound(fresh.some(([, m]) => m.k === 'r') ? 'right' : 'wrong');
      if ((q.shown && !p.shown) || (q.asked && !p.asked) || q.given.length > p.given.length) return playSound('show');
      if (q.over && !p.over) return playSound('timeup');
      if (q.tips > p.tips) return playSound('hint');
      // Buzzers open again, or more time.
      if (q.buzz.length < p.buzz.length || q.from !== p.from || (p.over && !q.over)) return playSound('show');
      if (q.has.length > p.has.length || q.hasWord.length > p.hasWord.length || q.hasClue.length > p.hasClue.length || size(q.bets) > size(p.bets)) return playSound('pick');
      return;
    }
    if (b.phase === 'done' && a.phase !== 'done') return playSound('win');
    if (q) return playSound(q.bonus ? 'bonus' : 'open');
    if (b.phase === 'bet' && a.phase !== 'bet') return playSound('show');
    if (b.board !== a.board) return playSound('show');
    const mine = (x: PlayView) => !!x.my && x.turn === x.my && !x.q && x.phase === 'board';
    if ((b.spins === a.spins || !b.spinUntil) && mine(b) && !mine(a)) return playSound('turn');
    if (a.q || Object.keys(b.used ?? {}).length < Object.keys(a.used ?? {}).length) return playSound('close');
    if ((b.want && !a.want) || (b.bet?.has.length ?? 0) > (a.bet?.has.length ?? 0)) return playSound('pick');
  }, [play, view.players]);

  // Clock ticks in the last five seconds, and one per hop of the highlight.
  const left = play.q?.until ? Math.ceil((play.q.until - now) / 1000) : 0;
  const hop = now < play.spinUntil ? litSide({ play, now } as G) : '';
  const key = hop ? 'h' + hop : left > 0 && left <= 5 ? `t${play.q!.n}-${left}` : '';
  const mine = !!play.my && play.turn === play.my;
  useEffect(() => {
    if (key && key !== beat.current) playSound('tick');
    // The highlight stopped on me.
    if (!key && beat.current.startsWith('h') && mine) playSound('turn');
    beat.current = key;
  }, [key, mine]);
}

type Flying = Reaction & { id: number; x: number; sway: number; spin: number };
export function ReactionLayer({ onReaction }: { onReaction: RefObject<((r: Reaction) => void) | null> }) {
  const [list, setList] = useState<Flying[]>([]), count = useRef(0);
  useEffect(() => {
    onReaction.current = (r) => {
      if (!REACTIONS[r.k]) return;
      const id = ++count.current;
      setList((l) => [...l.slice(-11), { ...r, id, x: 6 + Math.random() * 80, sway: Math.round(Math.random() * 60 - 30), spin: Math.round(Math.random() * 24 - 12) }]);
      tone([[500 + r.k * 90, 0, 0.05], [760 + r.k * 90, 0.05, 0.07]], 'triangle', 0.08, 'react');
      setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), 3200);
    };
    return () => { onReaction.current = null; };
  }, [onReaction]);
  if (!list.length) return null;
  return (
    <div className="fxl" aria-hidden="true">
      {list.map((f) => { const r = REACTIONS[f.k]!; return <span key={f.id} className="fx" style={{ left: f.x + '%', animationName: 'fly1', '--sway': f.sway + 'px', '--spin': f.spin + 'deg' } as CSSProperties}><svg viewBox="0 0 12 11"><path d={r.d} fill="#2A1248" transform="translate(.5 .5)" /><path d={r.d} fill={r.c} /></svg><b>{f.who}</b></span>; })}
    </div>
  );
}

const typing = (t: EventTarget | null) => t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || (t instanceof HTMLInputElement && t.type !== 'range');

type Props = { view: RoomView; play: PlayView; skew: number; send: (a: RoomAction, fast?: boolean) => Promise<boolean>; react: (k: number) => void };

function useGame({ view, play: sent, skew, send, react }: Props, tv: boolean, openSound: () => void): G {
  const language = lang(), play = useMemo(() => translated(sent, language), [sent, language]);
  const now = useServerTime(skew, play), lastStep = useRef(0), sound = useSound();
  const act = (a: GameAction) => send({ type: 'game', action: a }, a.type === 'buzz');
  const g: G = {
    view, play, tv, now, teams: setting(view, 'mode') === 'teams', phone: !!setting(view, 'screen') && !play.isGameHost && !tv,
    act, send: (a) => void send(a), react, openSound,
    step: (a) => {
      const t = Date.now();
      if (t - lastStep.current < 500) return;
      lastStep.current = t;
      void act(a);
    },
  };
  useCues(view, play, now);

  // Tells the server when the countdown is over. The game host's screen does it first, the others help out.
  const q = play.q, latest = useRef(act);
  useEffect(() => { latest.current = act; });
  useEffect(() => {
    if (tv || !q || q.until === null) return;
    const wait = q.until - (Date.now() + skew) + 60 + (play.isGameHost ? 0 : 400 + Math.random() * 800), n = q.n;
    // Again until the server agrees: this device may be a little early.
    let t: ReturnType<typeof setTimeout>;
    const tell = () => { void latest.current({ type: 'time', n }); t = setTimeout(tell, 1500); };
    t = setTimeout(tell, Math.max(0, wait));
    return () => clearTimeout(t);
  }, [tv, q?.n, q?.until, skew, play.isGameHost]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pictures aside, sounds and videos follow the sound panel.
  useEffect(() => {
    document.querySelectorAll<HTMLMediaElement>('.party audio, .party video').forEach((m) => { m.volume = sound.vol / 100; m.muted = sound.mute; });
  }, [sound, q?.n, q?.asked, q?.shown]);
  return g;
}

export function GameScreen(props: Props & { onLeave: () => void }) {
  const [dialog, setDialog] = useState<'' | 'menu' | 'sound' | 'fix' | 'move' | 'leave'>(''), [back, setBack] = useState(''), [reacting, setReacting] = useState(false);
  const [asked, setAsked] = useState(''), [list, setList] = useState(false), [editing, setEditing] = useState<Where | null>(null);
  const g = useGame(props, false, () => setDialog('sound')), { play, view } = g, q = play.q, host = play.isGameHost, close = () => setDialog('');
  const last = play.board + 1 >= play.boards, busy = spinning(g), nextHost = view.players.find((p) => p.id !== view.me);

  const spin = () => g.step({ type: 'spin', spins: play.spins }), next = () => g.step({ type: 'next', board: play.board });
  const nextText = !last ? tr('Next board') : play.finalNext ? tr('Final bet') : tr('Final scores');

  // The tile a player has picked. The game host opens it with one button.
  const { want } = play, openPick = host && want && !q && !busy ? () => g.step({ type: 'open', at: 'tile', c: want.c, r: want.r, n: play.n }) : null;

  // Space bar: the buzzer for players, the next step for the game host. Never while someone types.
  const space = useRef<(() => void) | null>(null);
  useEffect(() => {
    const f = q && facts(g, q), step = q && f ? hostStep(g, q, f) : '';
    space.current = dialog || back || list || editing ? null : !q || !f ? openPick : step ? () => (step === 'reveal' && tooEarly(g, q, f, true) ? setAsked(moment(q)) : g.step(stepAction(q, step))) : !host && f.live && !q.shown ? () => { if (f.may && !f.cur) void g.act({ type: 'buzz', n: q.n }); } : null;
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || typing(e.target) || !space.current) return;
      e.preventDefault();
      // A focused button would be pressed as well when the key goes up.
      if (e.target instanceof HTMLButtonElement) e.target.blur();
      if (!e.repeat) space.current();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  return (
    <>
      <main className="play">
        <GameBar title={tr('Board {n} of {boards}', { n: play.board + 1, boards: play.boards })} onMenu={host ? () => setDialog('menu') : undefined} onSound={g.openSound} onLeave={() => setDialog('leave')}>
          {host && !play.turn && <button type="button" className="px btn small" disabled={busy} onClick={spin}><span><Icon name="die" /></span><span>{tr('Who starts?')}</span></button>}
          {openPick && <button type="button" className="px btn small" onClick={openPick}><span><Icon name="play" /></span><span>{t('Open it')}</span><span className="kb">{tr('Space')}</span></button>}
          {host && !play.free && <button type="button" className="px btn small yellow" onClick={next}><span>{nextText}</span></button>}
          {canReact(g) && <button type="button" className={'px btn small sq ' + (reacting ? 'yellow' : 'plain')} aria-label={tr('Reactions')} aria-pressed={reacting} onClick={() => setReacting(!reacting)}><span><ReactIcon k={1} /></span></button>}
        </GameBar>
        <p className={'stat pf' + (mayPick(g) ? ' myturn' : '')} role="status">{statusText(g)}</p>
        {!g.phone || mayPick(g) ? <BoardGrid g={g} onBack={setBack} /> : <section className="px panel lookup"><span className="lkt"><Icon name="tv" s={9} /></span><h2 className="pf">{tr('Look at the big screen!')}</h2><p>{tr('Your phone wakes up when it is time to pick, buzz or answer.')}</p></section>}
        {canReact(g) && reacting && <Reactions g={g} />}
        <Scores g={g} />
      </main>
      {q && <Question key={q.n} g={g} q={q} asked={asked} onAsk={setAsked} onEdit={() => setEditing(openWhere(play))} />}
      {!q && play.bet && <BetScreen g={g} bet={play.bet} />}
      {play.phase === 'done' && <WinnerScreen g={g} />}
      {list && play.edit && <EditList g={g} edit={play.edit} onPick={setEditing} onClose={() => setList(false)} />}
      {editing && play.edit && <EditQuestion key={JSON.stringify(editing)} g={g} edit={play.edit} where={editing} onClose={() => setEditing(null)} />}
      {dialog === 'menu' && host && (
        <MenuDialog onClose={close} onEnd={() => g.send({ type: 'backToLobby' })} items={[
          !!play.turn && !busy && { label: tr('Who starts?'), icon: 'die', onClick: spin },
          { label: tr('Fix points'), icon: 'pencil', onClick: () => setDialog('fix') },
          !!play.edit && { label: tr('Edit questions'), icon: 'bubble', onClick: () => setList(true) },
          !!play.free && { label: nextText, icon: 'play', onClick: next },
          !!setting(view, 'screen') && { label: tr('Open the TV view'), icon: 'tv', onClick: () => window.open(`/tv/${view.code}`, '_blank') },
          { label: tr('Your settings'), icon: 'gear', onClick: () => setDialog('sound') },
        ]} />
      )}
      {dialog === 'fix' && host && <FixDialog g={g} onMove={() => setDialog('move')} onClose={close} />}
      {dialog === 'move' && host && <MovePlayers g={g} onClose={close} />}
      {back && host && !q && <BackDialog g={g} at={back} onClose={() => setBack('')} />}
      {dialog === 'sound' && <SoundDialog onClose={close} />}
      {dialog === 'leave' && <LeaveDialog title={tr('Leave the game?')} note={(view.me === view.hostId && nextHost ? (tr('The crown goes to {name}.', { name: nextHost.name }) + ' ') : '') + tr('You can come back with the code {code}.', { code: view.code })} onStay={close} onLeave={props.onLeave} />}
    </>
  );
}

export function TvGame(props: Props) {
  const g = useGame(props, true, () => {}), { play, view } = g, q = play.q, f = q && facts(g, q), say = q && f ? tvSayText(g, q, f) : '', done = play.phase === 'done';
  return (
    <main className="tvv">
      <header className="tvh"><Logo /><strong className="pf tvt">{tr('Board {n} of {boards}', { n: play.board + 1, boards: play.boards })}</strong><span className="tvc">{t('Join at {site}', { site: view.origin.replace(/^https?:\/\//, '') })} <b className="pf">{view.code}</b></span></header>
      {!q && play.phase === 'board' && <><p className="stat pf" role="status">{statusText(g)}</p><BoardGrid g={g} /></>}
      {q && f && (
        <section className="px panel tvask">
          <Chips g={g} q={q} f={f} tv />
          <div className="tvmid">
            <BonusBanner bonus={q.bonus} />
            {q.asked && q.text !== null ? <QuestionText q={q} text={q.text} autoPlay={!q.shown} /> : <Waiting g={g} q={q} f={f} />}
            {q.options && <Options g={g} q={q} f={f} tv />}
            {q.hints.length > 0 && <ol className="hints">{q.hints.map((t, i) => <li key={i} className="hint on"><span className="hn pf">{tr('Hint {n}', { n: i + 1 })}</span><span className="ht">{t}</span></li>)}</ol>}
            <RightAnswer q={q} />
            <AnswerMedia g={g} q={q} />
            {say && <p className={'say2 pf' + (f.cur ? ' hot' : '')} role="status">{say}</p>}
            <Judge g={g} q={q} f={f} rows={rowsOf(g, q, f)} tv />
            {q.shown && <Steal g={g} q={q} f={f} />}
          </div>
        </section>
      )}
      {!q && play.bet && (
        <section className="px panel tvask">
          <div className="qtop"><span className="px chip pts pf bchip"><Icon name="trophy" s={3} /><span>{tr('Final question')}</span></span></div>
          <div className="tvmid"><p className="shout">{tr('The topic is')}</p><p className="asking pf">{play.bet.topic}</p><p className="say2 pf">{tr('Place your secret bets on your phones!')}</p><BetList g={g} bet={play.bet} tv /></div>
        </section>
      )}
      {done ? <section className="px panel tvask tvfin win"><WinnerBody g={g} /></section> : <Scores g={g} />}
    </main>
  );
}
