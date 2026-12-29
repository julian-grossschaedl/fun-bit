'use client';
// The running game on a player's device and on the TV.
import { useEffect, useRef, useState } from 'react';
import type { RoomAction } from '@/core/room/types';
import type { RoomView } from '@/core/room/view';
import { Dialog, LeaveDialog, SoundDialog } from '@/core/ui/dialogs';
import { Avatar, Icon } from '@/core/ui/pixels';
import { play as playSound, useSound } from '@/core/ui/sound';
import type { CheatAction } from '../rules/apply';
import type { CheatView, TurnView } from '../view/view';
import './cheat.css';

type Send = (a: RoomAction, fast?: boolean) => Promise<boolean>;
type Props = { view: RoomView; play: CheatView; skew: number; send: Send };
type Act = (a: CheatAction) => Promise<boolean>;

const playerOf = (view: RoomView, id: string) => view.players.find((p) => p.id === id);
const nameOf = (view: RoomView, id: string) => (id === view.me ? 'You' : playerOf(view, id)?.name ?? 'Someone');
const Logo = () => <div className="logo mini"><span className="a">Fun</span><span className="b">Bit</span></div>;

/** One sound per change. Peeking is silent on purpose: a sound would give the player away. */
function useCues(play: CheatView, me: string) {
  const old = useRef<CheatView | null>(null);
  useEffect(() => {
    const a = old.current;
    old.current = play;
    if (!a) { if (play.turn?.who === me) playSound('turn'); return; }
    if (a.phase === play.phase && a.n === play.n) { if ((play.turn?.voted.length ?? 0) > (a.turn?.voted.length ?? 0)) playSound('pick'); return; }
    playSound(play.phase === 'done' ? 'win' : play.phase === 'result' ? (play.turn!.peeked ? 'steal' : 'right') : play.phase === 'vote' ? 'show' : play.turn?.who === me ? 'turn' : 'open');
  }, [play, me]);
}

/** Seconds left. Also reports to the server when the time is over; only the server decides. */
function useClock({ play, skew, view }: Props, act: Act, draft: React.RefObject<string>): number | null {
  const until = play.turn?.until ?? null, n = play.n, hot = !!view.me && play.turn?.who === view.me;
  const [left, setLeft] = useState<number | null>(null), latest = useRef(act);
  useEffect(() => { latest.current = act; });
  useEffect(() => {
    if (until === null) return setLeft(null);
    let sent = false, told = 0, beat = -1;
    const step = () => {
      const ms = until - (Date.now() + skew), sec = Math.max(0, Math.ceil(ms / 1000));
      setLeft(sec);
      if (sec !== beat && sec > 0 && sec <= 5) playSound('tick');
      beat = sec;
      if (!view.me) return;
      // What is typed so far counts, even if it was never locked in.
      if (ms <= 0 && hot && !sent && draft.current.trim()) { sent = true; void latest.current({ type: 'answer', n, text: draft.current }); }
      if (ms < -1600 && Date.now() - told > 1500) { told = Date.now(); void latest.current({ type: 'time', n }); }
    };
    step();
    const t = setInterval(step, 200);
    return () => clearInterval(t);
  }, [until, skew, n, hot, view.me, draft]);
  return left;
}

export function CheatScreen(props: Props & { onLeave: () => void }) {
  const { view, play, send, onLeave } = props, sound = useSound(), turn = play.turn;
  const [dialog, setDialog] = useState<'' | 'sound' | 'leave'>(''), [sureEnd, setSureEnd] = useState(false);
  const act: Act = (a) => send({ type: 'game', action: a }), draft = useRef(''), left = useClock(props, act, draft);
  useCues(play, view.me);
  useEffect(() => {
    if (!sureEnd) return;
    const t = setTimeout(() => setSureEnd(false), 4000);
    return () => clearTimeout(t);
  }, [sureEnd]);

  // Space bar: look at the answer. Never while typing.
  const space = useRef<(() => void) | null>(null), mine = turn?.who === view.me && play.phase === 'answer';
  useEffect(() => { space.current = mine && !dialog ? () => { if (turn?.right === null) void act({ type: 'peek', n: play.n }); } : null; });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || !space.current || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      // A focused button would be pressed as well when the key goes up.
      if (e.target instanceof HTMLButtonElement) e.target.blur();
      if (!e.repeat) space.current();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  const host = play.isGameHost, nextHost = view.players.find((p) => p.id !== view.me), gameHost = playerOf(view, view.gameHost)?.name;
  return (
    <>
      <main className="play">
        <header className={'ph2' + (host ? '' : ' pl2')}>
          <Logo />
          <div className="pinfo"><strong className="pf">Turn {play.n} of {play.turns}</strong><span className="ghost"><Icon name="mic" /><span>{host ? "You're the game host" : `${gameHost} is the game host`}</span></span>
            <button type="button" className="px btn small plain sq mute" aria-label="Sound settings" onClick={() => setDialog('sound')}><span><Icon name={sound.mute || !sound.vol ? 'soundOff' : 'soundOn'} /></span></button></div>
          {host ? (
            <div className="ma">
              <button type="button" className={'px btn small ' + (sureEnd ? 'red' : 'plain')} onClick={() => (sureEnd ? void send({ type: 'backToLobby' }) : setSureEnd(true))}><span>{sureEnd ? 'Really end?' : 'End game'}</span></button>
              <button type="button" className="px btn small plain" onClick={() => setDialog('leave')}><span><Icon name="door" /></span><span>Leave game</span></button>
            </div>
          ) : <button type="button" className="px btn small plain lv" aria-label="Leave the game" onClick={() => setDialog('leave')}><span><Icon name="door" /></span><span className="rwt">Leave game</span></button>}
        </header>
        {turn && <TurnPanel key={play.n} view={view} play={play} turn={turn} left={left} act={act} draft={draft} />}
        {play.phase === 'done' && <section className="px panel ck" />}
        <Scores view={view} play={play} />
      </main>
      {play.phase === 'done' && (
        <Dialog label="Final scores" panel="dlg fin win">
          <div className="wbody"><Winner view={view} play={play} /></div>
          {(host || view.me === view.hostId) && (
            <div className="df">
              {host && <button type="button" className="px btn plain" onClick={() => void act({ type: 'again', n: play.n })}><span>Play again</span></button>}
              <button type="button" className="px btn" onClick={() => void send({ type: 'backToLobby' })}><span>Back to lobby</span></button>
            </div>
          )}
        </Dialog>
      )}
      {dialog === 'sound' && <SoundDialog onClose={() => setDialog('')} />}
      {dialog === 'leave' && <LeaveDialog title="Leave the game?" note={(view.me === view.hostId && nextHost ? `The crown goes to ${nextHost.name}. ` : '') + `You can come back with the code ${view.code}.`} onStay={() => setDialog('')} onLeave={onLeave} />}
    </>
  );
}

function TurnPanel({ view, play, turn: t, left, act, draft }: { view: RoomView; play: CheatView; turn: TurnView; left: number | null; act?: Act; draft?: React.RefObject<string> }) {
  const [text, setText] = useState(''), hot = t.who === view.me, who = nameOf(view, t.who), look = playerOf(view, t.who)?.look, n = play.n, host = play.isGameHost;
  const type = (next: string) => { setText(next); if (draft) draft.current = next; };
  useEffect(() => { if (draft) draft.current = ''; }, [draft]);
  const said = t.answer || (t.timedOut ? 'Time ran out!' : 'Said it out loud'), r = t.result;
  return (
    <section className="px panel ck">
      <div className="ckh">{look && <Avatar look={look} bob />}<strong>{hot ? 'Your turn!' : `${who} is in the hot seat`}</strong>{left !== null && <span className={'px chip clock pf' + (left <= 10 ? ' low' : '')}><Icon name="clock" /><span>{left} sec</span></span>}</div>
      <h2 className="asking pf">{t.question}</h2>

      {play.phase === 'answer' && (hot && act ? (
        <>
          {t.right === null ? <button type="button" className="px cks pf" onClick={() => void act({ type: 'peek', n })}>Reveal answer</button> : <div className="px cks pf" role="status">{t.right}</div>}
          <span className="spc">{t.right === null ? 'Or press the space bar. Nobody can see that you did.' : 'You peeked. Act natural.'}</span>
          <form className="typeit" onSubmit={(e) => { e.preventDefault(); void act({ type: 'answer', n, text }); }}>
            <span className="px inp"><input type="text" aria-label="Your answer" placeholder="Type your answer" maxLength={60} autoComplete="off" value={text} onChange={(e) => type(e.target.value)} /></span>
            <button type="submit" className="px btn mint"><span>Lock in</span></button>
          </form>
          <p>You can also say it out loud and lock in without typing.</p>
        </>
      ) : <><p>Watch {who} closely. Thinking, or reading?</p>{play.isRunner && <p>Right answer: <b>{t.right}</b></p>}</>)}

      {play.phase === 'vote' && (
        <>
          <p>{hot ? 'Your answer' : `${who} answered`}</p>
          <div className="px cksaid pf">{said}</div>
          {play.isRunner && <p>Right answer: <b>{t.right}</b></p>}
          {hot ? <p>Keep a straight face. They are voting.</p> : <h3 className="say2 pf">Did {who} peek?</h3>}
          {!hot && act && !play.isRunner && (
            <div className="ckv">
              <button type="button" className="px btn big" aria-pressed={t.myVote === true} onClick={() => void act({ type: 'vote', n, peeked: true })}><span>Peeked!</span></button>
              <button type="button" className="px btn big mint" aria-pressed={t.myVote === false} onClick={() => void act({ type: 'vote', n, peeked: false })}><span>Honest</span></button>
            </div>
          )}
          <p role="status">Waiting for {t.waiting.map((id) => (id === view.me ? 'you' : nameOf(view, id))).join(', ')}</p>
        </>
      )}

      {r && (
        <>
          <h3 className={'pf ckt ' + (t.peeked ? 'yes' : 'no')} role="status">{hot ? (t.peeked ? 'You peeked!' : 'You were honest!') : t.peeked ? `${who} peeked!` : `${who} was honest!`}</h3>
          <p>Right answer: <b>{t.right}</b>. {who} said: <b>{t.answer || (t.timedOut ? 'nothing in time' : 'it out loud')}</b> ({r.correct ? 'right' : 'wrong'}).{r.caught && ' Caught, so no points for the answer.'}</p>
          <ul className="ckr">
            {play.seats.filter((s) => s.id in r.gains).map((s) => {
              const p = playerOf(view, s.id), vote = r.votes[s.id];
              return p && <li key={s.id} className={'px sco' + (s.id === view.me ? ' mine' : '')}><Avatar look={p.look} /><span className="n">{p.name}</span>{vote !== undefined && <span className={'tagv' + (vote === t.peeked ? ' ok' : '')}>{vote ? 'Peeked' : 'Honest'}</span>}<span className="pf num">+{r.gains[s.id]}</span></li>;
            })}
          </ul>
        </>
      )}

      {host && act && (
        <div className="ckb">
          {play.phase === 'vote' && <button type="button" className="px btn small plain" onClick={() => void act({ type: 'endVote', n })}><span>End voting</span></button>}
          {!r && <button type="button" className="px btn small plain" onClick={() => void act({ type: 'skip', n })}><span>Skip this turn</span></button>}
          {r && <button type="button" className="px btn plain" onClick={() => void act({ type: 'mark', n, correct: !r.correct })}><span>{r.correct ? 'Answer was wrong' : 'Answer was right'}</span></button>}
          {r && <button type="button" className="px btn" onClick={() => void act({ type: 'next', n })}><span>{n < play.turns ? 'Next question' : 'Final scores'}</span></button>}
        </div>
      )}
      {r && !host && <p>{nameOf(view, view.gameHost)} goes to the next question.</p>}
    </section>
  );
}

function Scores({ view, play }: { view: RoomView; play: CheatView }) {
  return (
    <ul className="scores">
      {play.seats.map((s) => { const p = playerOf(view, s.id); return p && <li key={s.id} className={'px sco' + (s.id === view.me ? ' mine' : '') + (s.id === play.turn?.who ? ' turn' : '')}><Avatar look={p.look} bob /><span className="n">{p.name}{s.id === view.me && ' (you)'}</span><span className="pf num">{s.score}</span></li>; })}
    </ul>
  );
}

const CONFETTI = Array.from({ length: 36 }, (_, i) => ({ left: `${(i * 37) % 100}%`, background: ['#FFD23F', '#FF7AB5', '#4FE3B4', '#7DD3FF', '#FF8A3D'][i % 5], animationDelay: `${2.6 + ((i * 13) % 20) / 10}s`, width: 8 + (i % 3) * 4, height: 8 + (i % 2) * 6 }));

function Winner({ view, play }: { view: RoomView; play: CheatView }) {
  const rank = play.seats.flatMap((s) => { const p = playerOf(view, s.id); return p ? [{ ...s, p }] : []; }).sort((a, b) => b.score - a.score), first = rank[0];
  const place = (score: number) => rank.findIndex((x) => x.score === score) + 1, tie = rank.filter((s) => s.score === first?.score).length > 1;
  return (
    <>
      <div className="conf" aria-hidden="true">{CONFETTI.map((st, i) => <i key={i} style={st} />)}</div>
      <h2 className="pf wint">{!first ? '' : tie ? "It's a tie!" : first.id === view.me ? 'You win!' : `${first.p.name} wins!`}</h2>
      <div className="pods">
        {[1, 0, 2].flatMap((i) => { const s = rank[i]; return s ? [<div key={s.id} className={'pod p' + (i + 1)}><span className="avs"><Avatar look={s.p.look} bob /></span><strong className="pn">{s.p.name}</strong><div className={'px podb h' + place(s.score)}><span className="pf pp1">{place(s.score)}</span><span className="pf num">{s.score}</span></div></div>] : []; })}
      </div>
      {rank.length > 3 && <ol className="rank rest">{rank.slice(3).map((s) => <li key={s.id} className="px sco"><span className="pf pos">{place(s.score)}</span><span className="avs"><Avatar look={s.p.look} /></span><span className="n">{s.p.name}</span><span className="pf num">{s.score}</span></li>)}</ol>}
      {play.awards.length > 0 && <ul className="prizes">{play.awards.map((a) => { const p = playerOf(view, a.who[0]!); return p && <li key={a.title} className="px prize"><span className="avs"><Avatar look={p.look} /></span><span className="pzt"><strong className="pf">{a.title}</strong><span>{a.who.map((id) => playerOf(view, id)?.name).join(', ')}: {a.note}</span></span></li>; })}</ul>}
    </>
  );
}

const NO_DRAFT = { current: '' };
/** The big screen: shows everything public, has no buttons. */
export function CheatTv(props: Props) {
  const { view, play } = props, left = useClock(props, async () => false, NO_DRAFT);
  useCues(play, '-');
  return (
    <main className="tvv">
      <header className="tvh"><Logo /><strong className="pf tvt">Turn {play.n} of {play.turns}</strong><span className="tvc">Join at {view.origin.replace(/^https?:\/\//, '')} <b className="pf">{view.code}</b></span></header>
      {play.turn && <TurnPanel key={play.n} view={view} play={play} turn={play.turn} left={left} />}
      {play.phase === 'done' ? <section className="px panel tvask tvfin win"><Winner view={view} play={play} /></section> : <Scores view={view} play={play} />}
    </main>
  );
}
