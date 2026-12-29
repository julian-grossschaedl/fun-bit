'use client';
import { rich, t as tr, tn } from '../i18n/lang';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { settingValue, type GameInfo } from '../game-contract';
import { isTeams, outsider, startProblem, teamCount, teamIndex, teamNames } from '../room/room';
import { MAX_PLAYERS, type Look, type Player, type RoomAction } from '../room/types';
import type { RoomView } from '../room/view';
import { KickDialog, LeaveDialog, MoveDialog, OwnSettingsButton, SoundDialog, StartDialog, TeamNameDialog } from './dialogs';
import { teamLabel } from './team-name';
import { Avatar, Icon } from './pixels';
import { copyText } from './copy';
import { useDrag } from './drag';
import { NotEligible, SettingsDialog, type QuizTools } from './settings';


/** One line such as "2 boards, Solo, 30 sec, Game host: Mochi". */
function summary(view: RoomView, game: GameInfo): string {
  const free = settingValue(game, view.settings, 'minus') === 'none';
  return [
    view.content.boards ? tn(view.content.boards, '{n} board', '{n} boards') : view.content.id === 'own-topics' ? tn(view.content.questions, '{n} own topic', '{n} own topics') : view.content.id !== 'topics' && tn(view.content.questions, '{n} question', '{n} questions'),
    ...game.settings.filter((d) => !(d.key === 'below' && free) && (!d.when || d.when((key) => settingValue(game, view.settings, key)))).map((d) => tr(d.say?.(settingValue(game, view.settings, d.key)) ?? '')),
    !game.allTeams && tr('Game host: {name}', { name: (view.players.find((p) => p.id === view.gameHost)?.name ?? '') }),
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

function PlayerRow({ p, i, view, runs, onKick, onGrab }: { p: Player; i: number; view: RoomView; /** Is the game host. */ runs: boolean; onKick: (p: Player) => void; onGrab?: (e: PointerEvent<HTMLElement>) => void }) {
  const me = p.id === view.me, canKick = view.me === view.hostId && !me;
  return (
    <li className={'px pl' + (me ? ' mine' : '') + (canKick ? ' hask' : '') + (onGrab ? ' drag' : '')} onPointerDown={onGrab}>
      <Avatar look={p.look} bob style={{ animationDelay: -i * 0.3 + 's' }} />
      <span className="n">{me ? tr('{name} (you)', { name: p.name }) : p.name}</span>
      {runs && <span className="mc" role="img" aria-label={tr('Game host')}><Icon name="mic" /></span>}
      {p.id === view.hostId && <span className="crown" role="img" aria-label={tr('Host')}><Icon name="crown" /></span>}
      <span className={'st' + (p.ready ? ' ok' : '')}>{p.ready && <Icon name="check" s={1.5} />}{p.ready ? tr('Ready') : tr('Not ready')}</span>
      {canKick && <button type="button" className="out" aria-label={tr('Kick {name}', { name: p.name })} title={tr('Kick {name}', { name: p.name })} onClick={() => onKick(p)}><span><Icon name="close" s={1.5} /></span></button>}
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
      <span className="it"><strong className="pf">{copied ? tr('Link copied!') : tr('Invite friends')}</strong><small>{tn(free, '{n} free spot', '{n} free spots')}</small></span>
      <Icon name={copied ? 'check' : 'copy'} />
    </button>
  );
}

export function Lobby({ view, games, skew, send, quiz, startInSettings = false, onLeave }: {
  view: RoomView; games: GameInfo[]; skew: number; send: (a: RoomAction) => void; quiz: QuizTools | null;
  /** Opens with the settings, for coming back from the board maker. */
  startInSettings?: boolean; onLeave: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [dialog, setDialog] = useState<'' | 'settings' | 'sound' | 'leave' | 'move'>(startInSettings ? 'settings' : '');
  const [kick, setKick] = useState('');
  const [naming, setNaming] = useState<number | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const tick = useTick(view.startAt, skew);
  const grab = useDrag<string>('pp', (id, team) => view.teamOf[id] !== Number(team), (id, team) => {
    if (view.players.some((p) => p.id === id)) send({ type: 'team', player: id, team: Number(team) });
  });

  const game = games.find((g) => g.id === view.game) ?? games[0]!;
  const me = view.players.find((p) => p.id === view.me), host = view.players.find((p) => p.id === view.hostId);
  if (!me || !host) return null;
  const isHost = me === host, outside = outsider(view, game), amGameHost = me.id === outside, teams = isTeams(view.settings, game), count = teamCount(view.settings, game);
  const myTeam = teams && !amGameHost ? teamIndex(view.teamOf, me.id, count) : null, homeless = teams && !amGameHost && myTeam === null;
  const problem = startProblem(view, game, view.content), waiting = view.players.filter((p) => !p.ready).length;
  const note = problem ? tr(problem) : (homeless ? tr('You have no team yet.') : waiting ? tr('{n} not ready yet', { n: waiting }) : tr('Everyone is ready!'));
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
  const canMove = (p: Player) => teams && p.id !== outside && (isHost || p === me);
  const rows = (list: Player[]) => list.map((p) => <PlayerRow key={p.id} p={p} i={view.players.indexOf(p)} view={view} runs={p.id === view.gameHost && !game.allTeams} onKick={(x) => setKick(x.id)} onGrab={canMove(p) ? (e) => grab(e, p.id) : undefined} />);
  const names = teamNames(view, game).slice(0, count).map((name) => teamLabel(game, name));
  const joinTeam = (team: number) => send({ type: 'team', player: me.id, team });
  const crew = view.players.filter((p) => p.id !== outside), noTeam = crew.filter((p) => teamIndex(view.teamOf, p.id, count) === null);
  const copyLabel = tr('Copy invite link for party {code}', { code: view.code });

  return (
    <>
      <main className="lobby">
        <header className="top">
          <div className="logo mini"><span className="a">Fun</span><span className="b">Bit</span></div>
          <div className="me pf"><Avatar look={me.look} bob /><span>{me.name}</span></div>
        </header>
        <div className="bar">
          <button type="button" className="px barcode pf" onClick={copy} aria-label={copyLabel}><span>{copied ? tr('Copied!') : view.code}</span><span><Icon name={copied ? 'check' : 'copy'} /></span></button>
          <button type="button" className="px barwho pf" onClick={() => setSheet(!sheet)} aria-expanded={sheet} aria-label={tr('Show all players')}>
            <span className="stack">{view.players.slice(0, 3).map((p) => <Avatar key={p.id} look={p.look} />)}</span>
            <span>{view.players.length}/{MAX_PLAYERS}</span>
            <span style={sheet ? { transform: 'scaleY(-1)' } : undefined}><Icon name="chevron" /></span>
          </button>
          <button type="button" className="px lvb" aria-label={tr('Leave lobby')} onClick={() => setDialog('leave')}><span><Icon name="door" /></span></button>
        </div>
        <div className="cols">
          {sheet && <button type="button" className="scrim" aria-label={tr('Close player list')} onClick={() => setSheet(false)} />}
          <section className={'px panel pp' + (sheet ? ' open' : '')} aria-label={tr('Party')}>
            <div>
              <div className="lab"><span>{tr('Party code')}</span></div>
              <button type="button" className="px codebtn pf" onClick={copy} aria-label={copyLabel}><span className="c">{view.code}</span><span><Icon name="copy" s={3} /></span></button>
              <div className="copynote" aria-live="polite">{copied ? <span className="copied pf"><Icon name="check" />{tr('Copied!')}</span> : <span>{link.replace(/^https?:\/\//, '')}</span>}</div>
            </div>
            <div className="ph pf"><h2 style={{ font: 'inherit' }}>{tr('Players')}</h2><span>{view.players.length}/{MAX_PLAYERS}</span></div>
            {teams ? (
              <div className="list tlist">
                {(isHost || !amGameHost) && <p className="draghint">{isHost ? tr('Drag players into a team.') : tr('Drag yourself into a team.')}</p>}
                {outside && <section className="grp"><div className="gt"><span className="pf">{tr('Game host')}</span></div><ul>{rows(view.players.filter((p) => p.id === outside))}</ul></section>}
                {names.map((name, i) => (
                  <section key={i} className={'grp tm' + i} data-drop={i}>
                    <div className="gt"><span className="pf tnm">{name}</span>
                      <button type="button" className="ren" aria-label={tr('Rename {team}', { team: name })} title={tr('Rename {team}', { team: name })} onClick={() => setNaming(i)}><Icon name="pencil" /></button>
                      {!amGameHost && myTeam !== i && <button type="button" className="px btn small plain" onClick={() => joinTeam(i)}><span>{myTeam === null ? tr('Join') : tr('Switch')}</span></button>}
                    </div>
                    <ul>{rows(crew.filter((p) => teamIndex(view.teamOf, p.id, count) === i))}</ul>
                  </section>
                ))}
                {noTeam.length > 0 && <section className="grp"><div className="gt"><span className="pf">{tr('No team yet')}</span></div><ul>{rows(noTeam)}</ul></section>}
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
                <button type="button" className="px btn small sky" onClick={() => send({ type: 'shuffle' })}><span><Icon name="shuffle" /></span><span>{tr('Shuffle')}</span></button>
                <button type="button" className="px btn small sky" onClick={() => setDialog('move')}><span>{tr('Move players')}</span></button>
              </div>
            )}
            <button type="button" className="px btn small leave" onClick={() => setDialog('leave')}><span><Icon name="door" /></span><span>{tr('Leave lobby')}</span></button>
          </section>

          <section className="px panel gp" aria-label={tr('Games')}>
            <div className="gh">
              <OwnSettingsButton onClick={() => setDialog('sound')} />
              <h2 className="pf">{isHost ? tr('Pick a game') : tr('The games')}</h2>
              <p className="sub">{isHost ? tr('You wear the crown, so you run the show.') : tr('{name} has the crown and picks what you play.', { name: host.name })}</p>
            </div>
            <div className="scroll">
              <div className="grid">
                {games.map((g) => {
                  const on = g.id === game.id;
                  return (
                    <button key={g.id} type="button" className={'px card' + (isHost ? ' can' : '') + (on ? ' on' : '')} disabled={!isHost} aria-pressed={on} onClick={() => send({ type: 'pick', game: g.id })}>
                      <span className="shot"><img src={g.art} alt="" />{on && <span className="tag pf"><Icon name="check" />{isHost ? tr('Picked!') : tr("Host's pick")}</span>}</span>
                      <h3 className="pf">{tr(g.title)}</h3><p>{tr(g.desc)}</p>
                      <span className="cnt"><Icon name="people" />{tr('{min}–{max} players', { min: g.min, max: g.max })}</span>
                    </button>
                  );
                })}
                <aside className="px soonb"><img src="/art/soon.png" alt={tr('Little builders in cone hats hammering on mystery crates')} /><div><strong className="pf">{tr('More games coming soon')}</strong><p>{tr('The builders are on it. Mind the wet paint.')}</p></div></aside>
              </div>
              {isHost && <NotEligible view={view} game={game} send={send} />}
              {bigScreen && (
                <div className="px tvl"><span className="tvi"><Icon name="tv" s={4} /></span>
                  {isHost ? <div><strong className="pf">{tr('Big screen is on')}</strong><p>{rich('Open {site} on your TV.', { site: <b>{view.origin.replace(/^https?:\/\//, '')}/tv/{view.code}</b> })}</p></div>
                    : <div><strong className="pf">{tr('This one plays on a big screen')}</strong><p>{tr('Watch the TV. Your phone is your buzzer.')}</p></div>}
                  {isHost && <button type="button" className="px btn small sky" onClick={() => window.open(`/tv/${view.code}`, '_blank')}><span>{tr('See the TV view')}</span></button>}
                </div>
              )}
            </div>
            {isHost ? (
              <div className="foot host">
                <div className="shot th"><img src={game.art} alt="" /></div>
                <div className="inf"><div className="t pf">{tr(game.title)}</div><div>{note}</div><div className="sum">{summary(view, game)}</div></div>
                <div className="go">
                  <button type="button" className="px btn set sky" onClick={() => setDialog('settings')}><span><Icon name="gear" s={3} /></span><span>{tr('Settings')}</span></button>
                  <button type="button" className="px btn big" disabled={!!problem} onClick={() => { close(); send({ type: 'start' }); }}><span><Icon name="play" s={3} /></span><span>{tr('Start game')}</span></button>
                </div>
              </div>
            ) : (
              <div className="foot guest">
                <div className="shot th"><img src={game.art} alt="" /></div>
                <div className="inf"><div className="t pf">{tr(game.title)}</div>
                  {homeless ? <div role="status">{tr('Pick your team!')}</div> : <div className="dots" role="status">{tr('Waiting for host')}<i>.</i><i>.</i><i>.</i></div>}
                  <div className="sum">{summary(view, game)}</div>
                </div>
                {myTeam !== null && <button type="button" className="px btn swb plain" onClick={() => setDialog('move')}><span>{tr('Switch team')}</span></button>}
                {homeless ? (
                  <div className="tj">{names.map((name, i) => <button key={i} type="button" className={'px btn tm' + i} onClick={() => joinTeam(i)}><span>{name}</span></button>)}</div>
                ) : (
                  <button type="button" className={'px btn big ' + (me.ready ? 'mint' : 'yellow')} aria-pressed={me.ready} onClick={() => send({ type: 'ready', ready: !me.ready })}>
                    {me.ready && <span><Icon name="check" s={3} /></span>}<span>{me.ready ? tr('Ready!') : tr("I'm ready!")}</span>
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
      {naming !== null && teams && naming < count && tick === null && <TeamNameDialog view={view} game={game} team={naming} send={send} onClose={() => setNaming(null)} />}
      {victim && isHost && <KickDialog player={victim} onKeep={() => setKick('')} onKick={() => { setKick(''); send({ type: 'kick', player: victim.id }); }} />}
      {tick !== null && <StartDialog game={game} tick={tick} isHost={isHost} onBack={() => send({ type: 'backToLobby' })} />}
      {dialog === 'leave' && <LeaveDialog note={(isHost && nextHost ? (tr('The crown goes to {name}.', { name: nextHost.name }) + ' ') : '') + tr('You can come back with the code {code}.', { code: view.code })} onStay={close} onLeave={onLeave} />}
    </>
  );
}
