'use client';
// The running game on a player's device and on the TV.
import { t as tr } from '@/core/i18n/lang';
import { useEffect, useRef, useState } from 'react';
import type { RoomAction } from '@/core/room/types';
import type { RoomView } from '@/core/room/view';
import { Dialog, LeaveDialog, SoundDialog } from '@/core/ui/dialogs';
import { DoneMark, GameBar, MenuDialog } from '@/core/ui/game-bar';
import { Avatar, Icon } from '@/core/ui/pixels';
import { play as playSound } from '@/core/ui/sound';
import type { CheatAction } from '../rules/apply';
import type { CheatView, TurnView } from '../view/view';
import './cheat.css';

type Send = (a: RoomAction, fast?: boolean) => Promise<boolean>;
type Props = { view: RoomView; play: CheatView; skew: number; send: Send };
type Act = (a: CheatAction) => Promise<boolean>;

const playerOf = (view: RoomView, id: string) => view.players.find((p) => p.id === id);
const nameOf = (view: RoomView, id: string) => (id === view.me ? tr('You') : playerOf(view, id)?.name ?? tr('Someone'));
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
  const { view, play, send, onLeave } = props, turn = play.turn;
  const [dialog, setDialog] = useState<'' | 'menu' | 'sound' | 'leave'>('');
  const act: Act = (a) => send({ type: 'game', action: a }), draft = useRef(''), left = useClock(props, act, draft);
  useCues(play, view.me);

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

  const host = play.isGameHost, nextHost = view.players.find((p) => p.id !== view.me), n = play.n;
  return (
    <>
      <main className="play">
        <GameBar title={tr('Turn {n} of {turns}', { n: play.n, turns: play.turns })} onMenu={host ? () => setDialog('menu') : undefined} onSound={() => setDialog('sound')} onLeave={() => setDialog('leave')} />
        {turn && <TurnPanel key={play.n} view={view} play={play} turn={turn} left={left} act={act} draft={draft} />}
        {play.phase === 'done' && <section className="px panel ck" />}
        <Scores view={view} play={play} />
      </main>
      {play.phase === 'done' && (
        <Dialog label={tr('Final scores')} panel="dlg fin win">
          <div className="wbody"><Winner view={view} play={play} /></div>
          {(host || view.me === view.hostId) && (
            <div className="df">
              {host && <button type="button" className="px btn plain" onClick={() => void act({ type: 'again', n: play.n })}><span>{tr('Play again')}</span></button>}
              <button type="button" className="px btn" onClick={() => void send({ type: 'backToLobby' })}><span>{tr('Back to lobby')}</span></button>
            </div>
          )}
        </Dialog>
      )}
      {dialog === 'menu' && host && (
        <MenuDialog onClose={() => setDialog('')} onEnd={() => void send({ type: 'backToLobby' })} items={[
          play.phase === 'vote' && { label: tr('End voting'), icon: 'check', onClick: () => void act({ type: 'endVote', n }) },
          (play.phase === 'answer' || play.phase === 'vote') && { label: tr('Skip this turn'), icon: 'play', onClick: () => void act({ type: 'skip', n }) },
          !!turn?.result && { label: turn.result.correct ? tr('Answer was wrong') : tr('Answer was right'), icon: 'pencil', onClick: () => void act({ type: 'mark', n, correct: !turn.result!.correct }) },
          { label: tr('Your settings'), icon: 'gear', onClick: () => setDialog('sound') },
          { label: tr('Leave game'), icon: 'door', onClick: () => setDialog('leave') },
        ]} />
      )}
      {dialog === 'sound' && <SoundDialog onClose={() => setDialog('')} />}
      {dialog === 'leave' && <LeaveDialog title={tr('Leave the game?')} note={(view.me === view.hostId && nextHost ? (tr('The crown goes to {name}.', { name: nextHost.name }) + ' ') : '') + tr('You can come back with the code {code}.', { code: view.code })} onStay={() => setDialog('')} onLeave={onLeave} />}
    </>
  );
}

/** One thing at a time: the question, then the answer and the vote, then the truth. Votes and points are in the score bar. */
function TurnPanel({ view, play, turn: t, left, act, draft }: { view: RoomView; play: CheatView; turn: TurnView; left: number | null; act?: Act; draft?: React.RefObject<string> }) {
  const [text, setText] = useState(''), hot = t.who === view.me, who = nameOf(view, t.who), look = playerOf(view, t.who)?.look, n = play.n, host = play.isGameHost;
  const type = (next: string) => { setText(next); if (draft) draft.current = next; };
  useEffect(() => { if (draft) draft.current = ''; }, [draft]);
  const said = t.answer || (t.timedOut ? tr('Time ran out!') : tr('Said it out loud')), r = t.result;
  return (
    <section className="px panel ck">
      <div className="ckh">{look && <Avatar look={look} bob />}<strong>{!hot ? who : play.phase === 'answer' ? tr('Your turn!') : tr('You')}</strong>{left !== null && <span className={'px chip clock pf' + (left <= 10 ? ' low' : '')}><Icon name="clock" /><span>{tr('{n} sec', { n: left })}</span></span>}</div>
      <h2 className={'asking pf' + (play.phase === 'answer' ? '' : ' past')}>{t.question}</h2>

      {play.phase === 'answer' && (hot && act ? (
        <>
          {t.right === null ? <button type="button" className="px cks pf" onClick={() => void act({ type: 'peek', n })}><span>{tr('Reveal answer')}</span><span className="kb" aria-hidden="true">{tr('Space')}</span></button> : <div className="px cks pf" role="status">{t.right}</div>}
          <form className="typeit" onSubmit={(e) => { e.preventDefault(); void act({ type: 'answer', n, text }); }}>
            <span className="px inp"><input type="text" aria-label={tr('Your answer')} placeholder={tr('Type it, or just say it')} maxLength={60} autoComplete="off" value={text} onChange={(e) => type(e.target.value)} /></span>
            <button type="submit" className="px btn mint"><span>{tr('Lock in')}</span></button>
          </form>
        </>
      ) : <p>{tr('Watch {who} closely!', { who })}</p>)}
      {play.isRunner && !r && <p>{tr('Right answer:')} <b>{t.right}</b></p>}

      {play.phase === 'vote' && (
        <>
          <div className="px cksaid pf">{said}</div>
          {hot ? <p>{tr('Keep a straight face...')}</p> : <h3 className="say2 pf">{tr('Did {who} peek?', { who })}</h3>}
          {!hot && act && !play.isRunner && (
            <div className="ckv">
              <button type="button" className="px btn big" aria-pressed={t.myVote === true} onClick={() => void act({ type: 'vote', n, peeked: true })}><span>{tr('Peeked!')}</span></button>
              <button type="button" className="px btn big mint" aria-pressed={t.myVote === false} onClick={() => void act({ type: 'vote', n, peeked: false })}><span>{tr('Honest')}</span></button>
            </div>
          )}
        </>
      )}

      {r && (
        <>
          <h3 className={'pf ckt ' + (t.peeked ? 'yes' : 'no')} role="status">{hot ? (t.peeked ? tr('You peeked!') : tr('You were honest!')) : t.peeked ? tr('{who} peeked!', { who }) : tr('{who} was honest!', { who })}</h3>
          <div className="ckl">
            <span className={'px cka ' + (r.correct ? 'ok' : 'no')}><Icon name={r.correct ? 'check' : 'close'} /><b>{said}</b><span className="sr">{r.correct ? tr('(right)') : tr('(wrong)')}</span></span>
            {!r.correct && <span>{tr('Right answer:')} <b>{t.right}</b></span>}
          </div>
          {host && act && (
            <div className="ckb">
              {/* Said out loud: only the game host knows if it was right. A typed answer can be corrected in the menu. */}
              {!t.answer && !t.timedOut && <button type="button" className="px btn plain" onClick={() => void act({ type: 'mark', n, correct: !r.correct })}><span>{r.correct ? tr('Answer was wrong') : tr('Answer was right')}</span></button>}
              <button type="button" className="px btn" onClick={() => void act({ type: 'next', n })}><span>{n < play.turns ? tr('Next question') : tr('Final scores')}</span></button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** The scores. Above the avatars: who has voted, and after that what they voted. */
function Scores({ view, play }: { view: RoomView; play: CheatView }) {
  const t = play.turn, r = t?.result;
  return (
    <ul className={'scores' + (play.phase === 'vote' || r ? ' votes' : '')}>
      {play.seats.map((s) => {
        const p = playerOf(view, s.id), vote = r?.votes[s.id], gain = r?.gains[s.id] ?? 0;
        return p && (
          <li key={s.id} className={'px sco' + (s.id === view.me ? ' mine' : '') + (s.id === t?.who ? ' turn' : '')}>
            {play.phase === 'vote' && s.id !== t?.who && <DoneMark done={!!t?.voted.includes(s.id)} yes={tr('{name} has voted', { name: p.name })} no={tr('{name} has not voted yet', { name: p.name })} />}
            {vote !== undefined && <span className={'tagv' + (vote === t!.peeked ? ' ok' : '')}>{vote ? tr('Peeked') : tr('Honest')}</span>}
            <Avatar look={p.look} bob /><span className="n">{p.name}{s.id === view.me && (' ' + tr('(you)'))}</span>{gain > 0 && <span className="pf gain">+{gain}</span>}<span className="pf num">{s.score}</span>
          </li>
        );
      })}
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
      <h2 className="pf wint">{!first ? '' : tie ? tr("It's a tie!") : first.id === view.me ? tr('You win!') : tr('{name} wins!', { name: first.p.name })}</h2>
      <div className="pods">
        {[1, 0, 2].flatMap((i) => { const s = rank[i]; return s ? [<div key={s.id} className={'pod p' + (i + 1)}><span className="avs"><Avatar look={s.p.look} bob /></span><strong className="pn">{s.p.name}</strong><div className={'px podb h' + place(s.score)}><span className="pf pp1">{place(s.score)}</span><span className="pf num">{s.score}</span></div></div>] : []; })}
      </div>
      {rank.length > 3 && <ol className="rank rest">{rank.slice(3).map((s) => <li key={s.id} className="px sco"><span className="pf pos">{place(s.score)}</span><span className="avs"><Avatar look={s.p.look} /></span><span className="n">{s.p.name}</span><span className="pf num">{s.score}</span></li>)}</ol>}
      {play.awards.length > 0 && <ul className="prizes">{play.awards.map((a) => { const p = playerOf(view, a.who[0]!); return p && <li key={a.title} className="px prize"><span className="avs"><Avatar look={p.look} /></span><span className="pzt"><strong className="pf">{tr(a.title)}</strong><span>{a.who.map((id) => playerOf(view, id)?.name).join(', ')}: {tr(a.note)}</span></span></li>; })}</ul>}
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
      <header className="tvh"><Logo /><strong className="pf tvt">{tr('Turn {n} of {turns}', { n: play.n, turns: play.turns })}</strong><span className="tvc">{tr('Join at {site}', { site: view.origin.replace(/^https?:\/\//, '') })} <b className="pf">{view.code}</b></span></header>
      {play.turn && <TurnPanel key={play.n} view={view} play={play} turn={play.turn} left={left} />}
      {play.phase === 'done' ? <section className="px panel tvask tvfin win"><Winner view={view} play={play} /></section> : <Scores view={view} play={play} />}
    </main>
  );
}
