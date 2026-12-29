'use client';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { settingValue, type GameInfo } from '../game-contract';
import { isTeams, startProblem, teamCount, teamIndex } from '../room/room';
import { MAX_PLAYERS, type Look, type Player, type RoomAction } from '../room/types';
import type { RoomView } from '../room/view';
import { KickDialog, LeaveDialog, MoveDialog, SoundDialog, StartDialog } from './dialogs';
import { Avatar, Icon } from './pixels';
import { copyText } from './copy';
import { useDrag } from './drag';
import { NotEligible, SettingsDialog, type QuizTools } from './settings';
import { useSound } from './sound';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** One line such as "2 boards, Solo, 30 sec, Game host: Mochi". */
function summary(view: RoomView, game: GameInfo): string {
  const free = settingValue(game, view.settings, 'minus') === 'none';
  return [
    view.content.boards ? plural(view.content.boards, 'board') : plural(view.content.questions, 'question'),
    ...game.settings.filter((d) => !(d.key === 'below' && free)).map((d) => d.say?.(settingValue(game, view.settings, d.key))),
    'Game host: ' + (view.players.find((p) => p.id === view.gameHost)?.name ?? ''),
  ].filter(Boolean).join(', ');
}

/** Counts 3, 2, 1 in server time. 0 or less = over. null = not starting. */
function useTick(startAt: number | null, skew: number): number | null {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (startAt === null) return;
    const step = () => setNow(Date.now() + skew);
    step();
    const t = setInterval(step, 100);
    return () => clearInterval(t);
  }, [startAt, skew]);
  return startAt === null ? null : Math.min(3, Math.ceil((startAt - (now || startAt - 2400)) / 800));
}

function PlayerRow({ p, i, view, onKick, onGrab }: { p: Player; i: number; view: RoomView; onKick: (p: Player) => void; onGrab?: (e: PointerEvent<HTMLElement>) => void }) {
  const me = p.id === view.me, canKick = view.me === view.hostId && !me;
  return (
    <li className={'px pl' + (me ? ' mine' : '') + (canKick ? ' hask' : '') + (onGrab ? ' drag' : '')} onPointerDown={onGrab}>
      <Avatar look={p.look} bob style={{ animationDelay: -i * 0.3 + 's' }} />
      <span className="n">{me ? p.name + ' (you)' : p.name}</span>
      {p.id === view.gameHost && <span className="mc" role="img" aria-label="Game host"><Icon name="mic" /></span>}
      {p.id === view.hostId && <span className="crown" role="img" aria-label="Host"><Icon name="crown" /></span>}
      <span className={'st' + (p.ready ? ' ok' : '')}>{p.ready && <Icon name="check" s={1.5} />}{p.ready ? 'Ready' : 'Not ready'}</span>
      {canKick && <button type="button" className="out" aria-label={'Kick ' + p.name} title={'Kick ' + p.name} onClick={() => onKick(p)}><span><Icon name="close" s={1.5} /></span></button>}
    </li>
  );
}

// Faded friends who are not here yet.
const GHOSTS: Look[] = [['ghost', 'violet', 'happy', 'none'], ['cat', 'violet', 'happy', 'none'], ['blob', 'violet', 'happy', 'none']];

/** One slot for all the free spots. A tap copies the invite link. */
function InviteSlot({ free, copied, onCopy }: { free: number; copied: boolean; onCopy: () => void }) {
  return (
    <button type="button" className="inv" onClick={onCopy}>
      <span className="gst">{GHOSTS.slice(0, free).map((look) => <Avatar key={look[0]} look={look} />)}</span>
      <span className="it"><strong className="pf">{copied ? 'Link copied!' : 'Invite friends'}</strong><small>{plural(free, 'free spot')}</small></span>
      <Icon name={copied ? 'check' : 'copy'} />
    </button>
  );
}

export function Lobby({ view, games, skew, send, quiz, startInSettings = false, onLeave }: {
  view: RoomView; games: GameInfo[]; skew: number; send: (a: RoomAction) => void; quiz: QuizTools;
  /** Opens with the settings, for coming back from the board maker. */
  startInSettings?: boolean; onLeave: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [dialog, setDialog] = useState<'' | 'settings' | 'sound' | 'leave' | 'move'>(startInSettings ? 'settings' : '');
  const [kick, setKick] = useState('');
  const sound = useSound(), copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const tick = useTick(view.startAt, skew);
  const grab = useDrag<string>('pp', (id, team) => view.teamOf[id] !== Number(team), (id, team) => {
    if (view.players.some((p) => p.id === id)) send({ type: 'team', player: id, team: Number(team) });
  });

  const game = games.find((g) => g.id === view.game) ?? games[0]!;
  const me = view.players.find((p) => p.id === view.me), host = view.players.find((p) => p.id === view.hostId);
  if (!me || !host) return null;
  const isHost = me === host, amGameHost = me.id === view.gameHost, teams = isTeams(view.settings, game), count = teamCount(view.settings, game);
  const myTeam = teams && !amGameHost ? teamIndex(view.teamOf, me.id, count) : null, homeless = teams && !amGameHost && myTeam === null;
  const problem = startProblem(view, game, view.content), waiting = view.players.filter((p) => !p.ready).length;
  const note = problem || (homeless ? 'You have no team yet.' : waiting ? `${waiting} not ready yet` : 'Everyone is ready!');
  const link = `${view.origin}/join/${view.code}`, bigScreen = !!settingValue(game, view.settings, 'screen');
  const victim = view.players.find((p) => p.id === kick), close = () => setDialog('');
  const nextHost = view.players.find((p) => p !== me), free = MAX_PLAYERS - view.players.length;

  const copy = async () => {
    await copyText(link);
    setCopied(true);
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(false), 1800);
  };
  // The host moves everyone, the others only themselves. The game host has no team.
  const canMove = (p: Player) => teams && p.id !== view.gameHost && (isHost || p === me);
  const rows = (list: Player[]) => list.map((p) => <PlayerRow key={p.id} p={p} i={view.players.indexOf(p)} view={view} onKick={(x) => setKick(x.id)} onGrab={canMove(p) ? (e) => grab(e, p.id) : undefined} />);
  const joinTeam = (team: number) => send({ type: 'team', player: me.id, team });
  const crew = view.players.filter((p) => p.id !== view.gameHost), noTeam = crew.filter((p) => teamIndex(view.teamOf, p.id, count) === null);
  const copyLabel = `Copy invite link for party ${view.code}`;

  return (
    <>
      <main className="lobby">
        <header className="top">
          <div className="logo mini"><span className="a">Fun</span><span className="b">Bit</span></div>
          <div className="me pf"><Avatar look={me.look} bob /><span>{me.name}</span></div>
        </header>
        <div className="bar">
          <button type="button" className="px barcode pf" onClick={copy} aria-label={copyLabel}><span>{copied ? 'Copied!' : view.code}</span><span><Icon name={copied ? 'check' : 'copy'} /></span></button>
          <button type="button" className="px barwho pf" onClick={() => setSheet(!sheet)} aria-expanded={sheet} aria-label="Show all players">
            <span className="stack">{view.players.slice(0, 3).map((p) => <Avatar key={p.id} look={p.look} />)}</span>
            <span>{view.players.length}/{MAX_PLAYERS}</span>
            <span style={sheet ? { transform: 'scaleY(-1)' } : undefined}><Icon name="chevron" /></span>
          </button>
          <button type="button" className="px lvb" aria-label="Leave lobby" onClick={() => setDialog('leave')}><span><Icon name="door" /></span></button>
        </div>
        <div className="cols">
          {sheet && <button type="button" className="scrim" aria-label="Close player list" onClick={() => setSheet(false)} />}
          <section className={'px panel pp' + (sheet ? ' open' : '')} aria-label="Party">
            <div>
              <div className="lab"><span>Party code</span></div>
              <button type="button" className="px codebtn pf" onClick={copy} aria-label={copyLabel}><span className="c">{view.code}</span><span><Icon name="copy" s={3} /></span></button>
              <div className="copynote" aria-live="polite">{copied ? <span className="copied pf"><Icon name="check" />Copied!</span> : <span>{link.replace(/^https?:\/\//, '')}</span>}</div>
            </div>
            <div className="ph pf"><h2 style={{ font: 'inherit' }}>Players</h2><span>{view.players.length}/{MAX_PLAYERS}</span></div>
            {teams ? (
              <div className="list tlist">
                {(isHost || !amGameHost) && <p className="draghint">{isHost ? 'Drag players into a team.' : 'Drag yourself into a team.'}</p>}
                <section className="grp"><div className="gt"><span className="pf">Game host</span></div><ul>{rows(view.players.filter((p) => p.id === view.gameHost))}</ul></section>
                {game.teamNames.slice(0, count).map((name, i) => (
                  <section key={name} className={'grp tm' + i} data-drop={i}>
                    <div className="gt"><span className="pf">{name}</span>
                      {!amGameHost && myTeam !== i && <button type="button" className="px btn small plain" onClick={() => joinTeam(i)}><span>{myTeam === null ? 'Join' : 'Switch'}</span></button>}
                    </div>
                    <ul>{rows(crew.filter((p) => teamIndex(view.teamOf, p.id, count) === i))}</ul>
                  </section>
                ))}
                {noTeam.length > 0 && <section className="grp"><div className="gt"><span className="pf">No team yet</span></div><ul>{rows(noTeam)}</ul></section>}
                {free > 0 && <InviteSlot free={free} copied={copied} onCopy={copy} />}
              </div>
            ) : (
              <ul className="list">
                {rows(view.players)}
                {free > 0 && <li className="invli"><InviteSlot free={free} copied={copied} onCopy={copy} /></li>}
              </ul>
            )}
            {teams && isHost && (
              <div className="pbtns">
                <button type="button" className="px btn small sky" onClick={() => send({ type: 'shuffle' })}><span><Icon name="shuffle" /></span><span>Shuffle</span></button>
                <button type="button" className="px btn small sky" onClick={() => setDialog('move')}><span>Move players</span></button>
              </div>
            )}
            <button type="button" className="px btn small leave" onClick={() => setDialog('leave')}><span><Icon name="door" /></span><span>Leave lobby</span></button>
          </section>

          <section className="px panel gp" aria-label="Games">
            <div className="gh">
              <button type="button" className="px btn small plain sq mute" aria-label="Sound settings" onClick={() => setDialog('sound')}><span><Icon name={sound.mute || !sound.vol ? 'soundOff' : 'soundOn'} /></span></button>
              <h2 className="pf">{isHost ? 'Pick a game' : 'The games'}</h2>
              <p className="sub">{isHost ? 'You wear the crown, so you run the show.' : `${host.name} has the crown and picks what you play.`}</p>
            </div>
            <div className="scroll">
              <div className="grid">
                {games.map((g) => {
                  const on = g.id === game.id;
                  return (
                    <button key={g.id} type="button" className={'px card' + (isHost ? ' can' : '') + (on ? ' on' : '')} disabled={!isHost} aria-pressed={on} onClick={() => send({ type: 'pick', game: g.id })}>
                      <span className="shot"><img src={g.art} alt="" />{on && <span className="tag pf"><Icon name="check" />{isHost ? 'Picked!' : "Host's pick"}</span>}</span>
                      <h3 className="pf">{g.title}</h3><p>{g.desc}</p>
                      <span className="cnt"><Icon name="people" />{g.min}–{g.max} players</span>
                    </button>
                  );
                })}
                <aside className="px soonb"><img src="/art/soon.png" alt="Little builders in cone hats hammering on mystery crates" /><div><strong className="pf">More games coming soon</strong><p>The builders are on it. Mind the wet paint.</p></div></aside>
              </div>
              {isHost && <NotEligible view={view} game={game} send={send} />}
              {bigScreen && (
                <div className="px tvl"><span className="tvi"><Icon name="tv" s={4} /></span>
                  {isHost ? <div><strong className="pf">Big screen is on</strong><p>Open <b>{view.origin.replace(/^https?:\/\//, '')}/tv/{view.code}</b> on your TV.</p></div>
                    : <div><strong className="pf">This one plays on a big screen</strong><p>Watch the TV. Your phone is your buzzer.</p></div>}
                  {isHost && <button type="button" className="px btn small sky" onClick={() => window.open(`/tv/${view.code}`, '_blank')}><span>See the TV view</span></button>}
                </div>
              )}
            </div>
            {isHost ? (
              <div className="foot host">
                <div className="shot th"><img src={game.art} alt="" /></div>
                <div className="inf"><div className="t pf">{game.title}</div><div>{note}</div><div className="sum">{summary(view, game)}</div></div>
                <div className="go">
                  <button type="button" className="px btn set sky" onClick={() => setDialog('settings')}><span><Icon name="gear" s={3} /></span><span>Settings</span></button>
                  <button type="button" className="px btn big" disabled={!!problem} onClick={() => { close(); send({ type: 'start' }); }}><span><Icon name="play" s={3} /></span><span>Start game</span></button>
                </div>
              </div>
            ) : (
              <div className="foot guest">
                <div className="shot th"><img src={game.art} alt="" /></div>
                <div className="inf"><div className="t pf">{game.title}</div>
                  {homeless ? <div role="status">Pick your team!</div> : <div className="dots" role="status">Waiting for host<i>.</i><i>.</i><i>.</i></div>}
                  <div className="sum">{summary(view, game)}</div>
                </div>
                {myTeam !== null && <button type="button" className="px btn swb plain" onClick={() => setDialog('move')}><span>Switch team</span></button>}
                {homeless ? (
                  <div className="tj">{game.teamNames.slice(0, count).map((name, i) => <button key={name} type="button" className={'px btn tm' + i} onClick={() => joinTeam(i)}><span>{name}</span></button>)}</div>
                ) : (
                  <button type="button" className={'px btn big ' + (me.ready ? 'mint' : 'yellow')} aria-pressed={me.ready} onClick={() => send({ type: 'ready', ready: !me.ready })}>
                    {me.ready && <span><Icon name="check" s={3} /></span>}<span>{me.ready ? 'Ready!' : "I'm ready!"}</span>
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
      </main>

      {dialog === 'settings' && isHost && tick === null && <SettingsDialog view={view} game={game} send={send} quiz={quiz} onClose={close} />}
      {dialog === 'sound' && <SoundDialog onClose={close} />}
      {dialog === 'move' && teams && tick === null && <MoveDialog view={view} game={game} send={send} onClose={close} />}
      {victim && isHost && <KickDialog player={victim} onKeep={() => setKick('')} onKick={() => { setKick(''); send({ type: 'kick', player: victim.id }); }} />}
      {tick !== null && <StartDialog game={game} tick={tick} isHost={isHost} onBack={() => send({ type: 'backToLobby' })} />}
      {dialog === 'leave' && <LeaveDialog note={(isHost && nextHost ? `The crown goes to ${nextHost.name}. ` : '') + `You can come back with the code ${view.code}.`} onStay={close} onLeave={onLeave} />}
    </>
  );
}
