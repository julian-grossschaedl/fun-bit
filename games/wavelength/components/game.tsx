'use client';
// The running game on a player's device and on the TV.
import { teamLabel } from '@/core/ui/team-name';
import { wavelength } from '../info';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { lang, t } from '@/core/i18n/lang';
import type { RoomAction } from '@/core/room/types';
import type { RoomView } from '@/core/room/view';
import { Dialog, LeaveDialog, SoundDialog } from '@/core/ui/dialogs';
import { GameBar, MenuDialog } from '@/core/ui/game-bar';
import { Avatar, Icon } from '@/core/ui/pixels';
import { play as playSound } from '@/core/ui/sound';
import type { WaveAction } from '../rules/apply';
import { clueProblem, MAX_CLUE } from '../rules/play';
import type { WaveView } from '../view/view';
import { Slider, useSharedPick } from './slider';
import './wave.css';

type Send = (a: RoomAction, fast?: boolean) => Promise<boolean>;
type Props = { view: RoomView; play: WaveView; skew: number; send: Send };
type Act = (a: WaveAction) => Promise<boolean>;

const playerOf = (view: RoomView, id: string) => view.players.find((p) => p.id === id);
const nameOf = (view: RoomView, id: string) => playerOf(view, id)?.name ?? t('Someone');
const label = (name: string) => teamLabel(wavelength, name);
const teamName = (play: WaveView, team: number) => label(play.teams.find((x) => x.team === team)?.name ?? '');

const roundText = (play: WaveView) => (play.goal ? t('Round {n}, goal: {goal}', { n: play.round, goal: play.goal }) : t('Round {n} of {all}', { n: play.round, all: play.rounds }));

function useCues(play: WaveView, me: string) {
  const old = useRef<WaveView | null>(null);
  useEffect(() => {
    const a = old.current, mine = play.turn?.giver === me && play.phase === 'clue';
    old.current = play;
    if (!a) { if (mine) playSound('turn'); return; }
    if (a.phase === play.phase && a.n === play.n) { if (a.turn?.pick !== play.turn?.pick) playSound('pick'); return; }
    playSound(play.phase === 'done' ? 'win' : play.phase === 'result' ? (play.turn!.points ? 'right' : 'wrong') : play.phase === 'guess' ? 'show' : mine ? 'turn' : 'open');
  }, [play, me]);
}

/** Seconds left. Also reports to the server when the time is over; only the server decides. */
function useClock({ play, skew, view }: Props, act: Act, draft: RefObject<string>): number | null {
  const until = play.turn?.until ?? null, n = play.n, writing = !!view.me && play.phase === 'clue' && play.turn?.giver === view.me;
  const [left, setLeft] = useState<number | null>(null), latest = useRef(act);
  useEffect(() => { latest.current = act; });
  useEffect(() => {
    if (until === null) return setLeft(null);
    let sent = false, told = 0, beat = -1;
    const step = () => {
      const ms = until - (Date.now() + skew), sec = Math.max(0, Math.ceil(ms / 1000)), clue = draft.current.trim();
      setLeft(sec);
      if (sec !== beat && sec > 0 && sec <= 5) playSound('tick');
      beat = sec;
      if (!view.me) return;
      // A clue that is typed but not sent still counts.
      if (ms <= 0 && writing && !sent && clue && !clueProblem(clue)) { sent = true; void latest.current({ type: 'clue', n, text: clue }); }
      if (ms < -1600 && Date.now() - told > 1500) { told = Date.now(); void latest.current({ type: 'time', n }); }
    };
    step();
    const timer = setInterval(step, 200);
    return () => clearInterval(timer);
  }, [until, skew, n, writing, view.me, draft]);
  return left;
}

export function WaveScreen(props: Props & { onLeave: () => void }) {
  const { view, play, send, onLeave } = props, [dialog, setDialog] = useState<'' | 'menu' | 'sound' | 'leave'>('');
  const act: Act = (a) => send({ type: 'game', action: a }), draft = useRef(''), left = useClock(props, act, draft);
  useCues(play, view.me);
  const host = play.isGameHost, nextHost = view.players.find((p) => p.id !== view.me), n = play.n, close = () => setDialog('');
  return (
    <>
      <main className="play">
        <GameBar title={roundText(play)} onMenu={host ? () => setDialog('menu') : undefined} onSound={() => setDialog('sound')} onLeave={() => setDialog('leave')} />
        <div className="wvr">
          <Side view={view} play={play} />
          {play.turn ? <TurnPanel key={play.n} view={view} play={play} left={left} act={act} draft={draft} /> : <section className="px panel wl" />}
          <Side view={view} play={play} right />
        </div>
      </main>
      {play.phase === 'done' && (
        <Dialog label={t('Final scores')} panel="dlg fin win">
          <div className="wbody"><Winner view={view} play={play} /></div>
          {host && (
            <div className="df">
              <button type="button" className="px btn plain" onClick={() => void act({ type: 'again', n })}><span>{t('Play again')}</span></button>
              <button type="button" className="px btn" onClick={() => void send({ type: 'backToLobby' })}><span>{t('Back to lobby')}</span></button>
            </div>
          )}
        </Dialog>
      )}
      {dialog === 'menu' && host && (
        <MenuDialog onClose={close} onEnd={() => void send({ type: 'backToLobby' })} items={[
          (play.phase === 'clue' || play.phase === 'guess') && { label: t('Skip this turn'), icon: 'play', onClick: () => void act({ type: 'skip', n }) },
          { label: t('Your settings'), icon: 'gear', onClick: () => setDialog('sound') },
          { label: t('Leave game'), icon: 'door', onClick: () => setDialog('leave') },
        ]} />
      )}
      {dialog === 'sound' && <SoundDialog onClose={close} />}
      {dialog === 'leave' && <LeaveDialog title={t('Leave the game?')} note={(view.me === view.hostId && nextHost ? t('The crown goes to {name}.', { name: nextHost.name }) + ' ' : '') + t('You can come back with the code {code}.', { code: view.code })} onStay={close} onLeave={onLeave} />}
    </>
  );
}

function TurnPanel({ view, play, left, act, draft }: { view: RoomView; play: WaveView; left: number | null; act?: Act; draft?: RefObject<string> }) {
  const [text, setText] = useState(''), x = play.turn!, n = play.n, giving = x.giver === view.me && !!act, myTeam = play.my === x.team, guessing = myTeam && !giving && !!act;
  const giver = playerOf(view, x.giver), team = teamName(play, x.team), problem = clueProblem(text), who = nameOf(view, x.giver), done = play.phase === 'result';
  const pick = useSharedPick(n, x.pick, act);
  useEffect(() => { if (draft) draft.current = ''; }, [draft]);
  const type = (next: string) => { setText(next); if (draft) draft.current = next; };
  return (
    <section className="px panel wl">
      <div className="wlh">
        {giver && <Avatar look={giver.look} bob />}
        <span className={'px chip pf tm' + x.team}>{team}</span>
        {left !== null && !done && <span className={'px chip clock pf' + (left <= 10 ? ' low' : '')} role="timer"><Icon name="clock" /><span>{t('{n} sec', { n: left })}</span></span>}
      </div>
      <div className="wlt"><span>{t('Topic')}</span><h2 className="asking pf">{x.topic[lang()]}</h2></div>

      {play.phase === 'clue' && (giving ? (
        <>
          <div className="px wlx" role="status"><span>{t('Your secret number')}</span><strong className="pf">{x.target}</strong><small>{t('0 is the worst, 10 is the best.')}</small></div>
          <p>{t('Write one word, so that your team guesses the number.')}</p>
          <form className="typeit" onSubmit={(e) => { e.preventDefault(); if (text.trim() && !problem) void act!({ type: 'clue', n, text }); }}>
            <span className="px inp"><input type="text" aria-label={t('Your clue')} placeholder={t('One word')} maxLength={MAX_CLUE} autoComplete="off" value={text} onChange={(e) => type(e.target.value)} /></span>
            <button type="submit" className="px btn mint" disabled={!text.trim() || !!problem}><span>{t('Send')}</span></button>
          </form>
          {problem && <p className="err" role="alert"><Icon name="alert" /><span>{t(problem)}</span></p>}
        </>
      ) : <p className="say2 pf" role="status">{myTeam ? t('{name} is writing a clue for you...', { name: who }) : t('{name} is writing a clue...', { name: who })}</p>)}

      {play.phase !== 'clue' && (
        <>
          <div className="px wlc"><span>{t('{name} says', { name: who })}</span><strong className={'pf' + (x.clue.length > 13 ? ' long' : '')}>{x.clue || t('Nothing. Too slow!')}</strong></div>
          {done && <h3 className={'pf wlr ' + (x.points ? 'yes' : 'no')} role="status">{x.points === 3 ? t('Exactly right! +3') : x.points === 1 ? t('So close! +1') : t('Missed! 0 points')}</h3>}
          <Slider pick={guessing && !done ? pick.value : x.pick} target={done ? x.target : null} onPick={guessing && !done ? pick.move : undefined} />
        </>
      )}
      {play.phase === 'guess' && (
        guessing ? (
          <>
            <p role="status">{pick.value === null ? t('Which number is it? Move the slider together.') : pick.value !== x.pick || x.by === view.me ? t('You chose {n}.', { n: pick.value }) : t('{name} chose {n}.', { name: nameOf(view, x.by), n: pick.value })}</p>
            <button type="button" className="px btn big" disabled={pick.value === null} onClick={() => void pick.lock()}><span><Icon name="check" /></span><span>{pick.value === null ? t('Lock it in') : t('Lock in {n}', { n: pick.value })}</span></button>
          </>
        ) : giving ? <p role="status">{t('Your number was {n}. Keep a straight face...', { n: x.target ?? '' })}</p> : <p role="status">{t('{team} are guessing.', { team })}</p>
      )}
      {done && (
        <>
          <p>{x.pick === null ? t('The number was {n}. Nobody guessed.', { n: x.target! }) : t('The number was {n}, the guess was {pick}.', { n: x.target!, pick: x.pick })}</p>
          {play.isGameHost && act ? <button type="button" className="px btn" onClick={() => void act({ type: 'next', n })}><span>{t('Go on')}</span></button> : null}
        </>
      )}
    </section>
  );
}

/** Half of the teams, with everybody's name. The first team is on the left, the second on the right. */
function Side({ view, play, right = false }: { view: RoomView; play: WaveView; right?: boolean }) {
  const giver = play.phase === 'done' ? '' : play.turn?.giver;
  return (
    <ul className="wsd">
      {play.teams.filter((_, i) => i % 2 === (right ? 1 : 0)).map((s) => (
        <li key={s.team} className={`px sco wtc tm${s.team}` + (s.team === play.turn?.team && giver ? ' turn' : '')}>
          <div className="wtn"><strong className="pf">{label(s.name)}{s.team === play.my && ' ' + t('(yours)')}</strong><span className="pf num">{s.score}</span></div>
          <ul className="wtm">
            {s.members.map((id) => {
              const p = playerOf(view, id);
              return p && <li key={id} className={id === view.me ? 'own' : ''}><Avatar look={p.look} /><span>{p.name}</span>{id === giver && <span className="wtg" role="img" aria-label={t('Gives the clue')}><Icon name="pencil" /></span>}</li>;
            })}
          </ul>
        </li>
      ))}
    </ul>
  );
}
const TeamAvatars = ({ view, ids }: { view: RoomView; ids: string[] }) => <span className="avs">{ids.slice(0, 4).map((id, i) => { const p = playerOf(view, id); return p && <Avatar key={id} look={p.look} bob style={{ animationDelay: -i * 0.3 + 's' }} />; })}</span>;

const CONFETTI = Array.from({ length: 36 }, (_, i) => ({ left: `${(i * 37) % 100}%`, background: ['#FFD23F', '#FF7AB5', '#4FE3B4', '#7DD3FF', '#FF8A3D'][i % 5], animationDelay: `${2.6 + ((i * 13) % 20) / 10}s`, width: 8 + (i % 3) * 4, height: 8 + (i % 2) * 6 }));
function Winner({ view, play }: { view: RoomView; play: WaveView }) {
  const rank = play.teams.slice().sort((a, b) => b.score - a.score), first = rank[0], tie = rank.filter((s) => s.score === first?.score).length > 1;
  const place = (score: number) => rank.findIndex((x) => x.score === score) + 1, best = Math.max(...play.teams.map((s) => s.hits)), exact = best > 0 ? play.teams.filter((s) => s.hits === best) : [];
  return (
    <>
      <div className="conf" aria-hidden="true">{CONFETTI.map((st, i) => <i key={i} style={st} />)}</div>
      <h2 className="pf wint">{!first ? '' : tie ? t("It's a tie!") : first.team === play.my ? t('Your team wins!') : t('{team} win!', { team: label(first.name) })}</h2>
      <div className="pods">
        {[1, 0, 2].flatMap((i) => { const s = rank[i]; return s ? [<div key={s.team} className={'pod p' + (i + 1)}><TeamAvatars view={view} ids={s.members} /><strong className="pn">{label(s.name)}</strong><div className={'px podb h' + place(s.score)}><span className="pf pp1">{place(s.score)}</span><span className="pf num">{s.score}</span></div></div>] : []; })}
      </div>
      {rank[3] && <ol className="rank rest"><li className={`px sco tm${rank[3].team}`}><span className="pf pos">{place(rank[3].score)}</span><TeamAvatars view={view} ids={rank[3].members} /><span className="n">{label(rank[3].name)}</span><span className="pf num">{rank[3].score}</span></li></ol>}
      {exact.length > 0 && <ul className="prizes"><li className="px prize"><TeamAvatars view={view} ids={exact[0]!.members} /><span className="pzt"><strong className="pf">{t('Mind readers')}</strong><span>{exact.map((s) => label(s.name)).join(', ')}: {best === 1 ? t('1 exact guess') : t('{n} exact guesses', { n: best })}</span></span></li></ul>}
    </>
  );
}

const NO_DRAFT = { current: '' };
/** The big screen: shows everything public, has no buttons. */
export function WaveTv(props: Props) {
  const { view, play } = props, left = useClock(props, async () => false, NO_DRAFT);
  useCues(play, '-');
  return (
    <main className="tvv">
      <header className="tvh"><div className="logo mini"><span className="a">Fun</span><span className="b">Bit</span></div><strong className="pf tvt">{roundText(play)}</strong><span className="tvc">{t('Join at {site}', { site: view.origin.replace(/^https?:\/\//, '') })} <b className="pf">{view.code}</b></span></header>
      {play.phase === 'done' ? <section className="px panel tvask tvfin win"><Winner view={view} play={play} /></section> : (
        <div className="wvr"><Side view={view} play={play} />{play.turn && <TurnPanel key={play.n} view={view} play={play} left={left} />}<Side view={view} play={play} right /></div>
      )}
    </main>
  );
}
