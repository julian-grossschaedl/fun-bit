'use client';
// The pop-ups of the lobby: sound, kick, leave, move players, countdown.
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { GameInfo } from '../game-contract';
import { teamCount, teamIndex } from '../room/room';
import type { Player, RoomAction } from '../room/types';
import type { RoomView } from '../room/view';
import { Avatar, Icon } from './pixels';
import { play, setSound, useSound, type SoundKind } from './sound';

export function Dialog({ label, className = '', panel = '', onClose, children }: { label: string; className?: string; panel?: string; onClose?: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const before = document.activeElement;
    box.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current?.(); };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); if (before instanceof HTMLElement) before.focus(); };
  }, []);
  return (
    <div ref={box} tabIndex={-1} className={('over ' + className).trim()} role="dialog" aria-modal="true" aria-label={label}>
      <div className={('px panel ' + panel).trim()}>{children}</div>
    </div>
  );
}

export const CloseButton = ({ onClick, label = 'Close' }: { onClick: () => void; label?: string }) => (
  <button type="button" className="px btn small plain sq" aria-label={label} onClick={onClick}><span><Icon name="close" /></span></button>
);

export function Switch({ on, off = false, label, onFlip }: { on: boolean; off?: boolean; label: string; onFlip: () => void }) {
  const lit = on && !off;
  return (
    <button type="button" role="switch" className={'px switch pf' + (lit ? ' on' : '')} aria-checked={lit} aria-label={label} disabled={off} onClick={onFlip}>
      <span className="knob" /><span className="swt">{lit ? 'On' : 'Off'}</span>
    </button>
  );
}

const SOUND_ROWS: [SoundKind, string, string][] = [
  ['buzz', 'Buzzers', 'When someone buzzes.'],
  ['game', 'Game sounds', 'Right, wrong, the clock and the winner.'],
  ['react', 'Reactions', 'Hearts, laughs and boos.'],
  ['ui', 'Buttons and lobby', 'Taps, and people coming and going.'],
];

export function SoundDialog({ onClose }: { onClose: () => void }) {
  const s = useSound(), wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  return (
    <Dialog label="Sound" className="sndo" panel="dlg fixd" onClose={onClose}>
      <div className="dh"><div className="dt"><h2 className="pf">Sound</h2><p>Only changes what you hear.</p></div><CloseButton onClick={onClose} /></div>
      <div className="dbody">
        <div className="srow"><div className="sl"><h3 className="pf">All sound</h3></div><div className="sc">
          <Switch label="All sound" on={!s.mute} onFlip={() => { setSound({ mute: !s.mute }); play('pick'); }} />
        </div></div>
        <div className="srow"><div className="sl"><h3 className="pf">Volume</h3><p>{s.mute ? 'Off' : s.vol + '%'}</p></div><div className="sc">
          <label className="pkl volr"><span className="sr">Volume</span>
            <input type="range" min="0" max="100" step="5" value={s.vol} style={{ background: `linear-gradient(90deg,#FFD23F ${s.mute ? 0 : s.vol}%,#fff 0)` }}
              onChange={(e) => { setSound({ vol: +e.target.value, mute: false }); clearTimeout(wait.current); wait.current = setTimeout(() => play('right'), 160); }} />
          </label>
        </div></div>
        {SOUND_ROWS.map(([key, label, help]) => (
          <div className="srow" key={key}><div className="sl"><h3 className="pf">{label}</h3><p>{help}</p></div><div className="sc">
            <Switch label={label} on={s.snd[key]} off={s.mute} onFlip={() => setSound({ snd: { ...s.snd, [key]: !s.snd[key] } })} />
          </div></div>
        ))}
      </div>
      <div className="df"><button type="button" className="px btn" onClick={onClose}><span>Done</span></button></div>
    </Dialog>
  );
}

const wide: CSSProperties = { width: '100%' }, half: CSSProperties = { flex: 1 };

export function KickDialog({ player, onKeep, onKick }: { player: Player; onKeep: () => void; onKick: () => void }) {
  return (
    <Dialog label="Kick player" onClose={onKeep}>
      <Avatar look={player.look} bob style={{ width: 88, height: 110 }} />
      <h2 className="pf" style={{ fontSize: 48 }}>Kick {player.name}?</h2>
      <p style={{ fontSize: 18 }}>{player.name} leaves the lobby and frees up a spot.</p>
      <div className="df" style={wide}>
        <button type="button" className="px btn plain" onClick={onKeep} style={half}><span>Keep</span></button>
        <button type="button" className="px btn leave" onClick={onKick} style={half}><span>Kick</span></button>
      </div>
    </Dialog>
  );
}

export function LeaveDialog({ note, title = 'Leave the lobby?', onStay, onLeave }: { note: string; title?: string; onStay: () => void; onLeave: () => void }) {
  return (
    <Dialog label="Leave" onClose={onStay}>
      <h2 className="pf" style={{ fontSize: 48 }}>{title}</h2>
      <p style={{ fontSize: 18 }}>{note}</p>
      <div className="df" style={wide}>
        <button type="button" className="px btn plain" onClick={onStay} style={half}><span>Stay</span></button>
        <button type="button" className="px btn leave" onClick={onLeave} style={half}><span>Leave</span></button>
      </div>
    </Dialog>
  );
}

export function MoveDialog({ view, game, send, onClose }: { view: RoomView; game: GameInfo; send: (a: RoomAction) => void; onClose: () => void }) {
  const isHost = view.me === view.hostId, count = teamCount(view.settings, game), title = isHost ? 'Move players' : 'Switch team';
  const rows = view.players.filter((p) => p.id !== view.gameHost && (isHost || p.id === view.me));
  return (
    <Dialog label={title} panel="dlg fixd" onClose={onClose}>
      <div className="dh"><div className="dt"><h2 className="pf">{title}</h2><p>{isHost ? 'Pick a team for everyone.' : 'Pick the team you want to play for.'}</p></div><CloseButton onClick={onClose} /></div>
      <div className="dbody"><ul className="mvl">
        {rows.map((p) => {
          const at = teamIndex(view.teamOf, p.id, count), label = p.id === view.me ? p.name + ' (you)' : p.name;
          return (
            <li className="mv" key={p.id}>
              <div className="mvn"><Avatar look={p.look} /><strong>{label}</strong></div>
              <div className="mvt" role="group" aria-label={label}>
                {game.teamNames.slice(0, count).map((name, i) => (
                  <button key={name} type="button" className={'px btn small' + (i === at ? ' tm' + i : ' plain')} aria-pressed={i === at} onClick={() => send({ type: 'team', player: p.id, team: i })}>
                    {i === at && <span><Icon name="check" /></span>}<span>{name}</span>
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ul></div>
      <div className="df"><button type="button" className="px btn" onClick={onClose}><span>Done</span></button></div>
    </Dialog>
  );
}

/** 3, 2, 1. After that the game screen opens. */
export function StartDialog({ game, tick, isHost, onBack }: { game: GameInfo; tick: number; isHost: boolean; onBack: () => void }) {
  return (
    <Dialog label="Game starting">
      <div className="shot" style={wide}><img src={game.art} alt="" /></div>
      <h2 className="pf" style={{ fontSize: 48 }}>{game.title}</h2>
      <p className="pf big3" aria-live="assertive">{Math.max(1, tick)}</p>
      {isHost && <button type="button" className="px btn yellow" onClick={onBack}><span>Back to lobby</span></button>}
    </Dialog>
  );
}
