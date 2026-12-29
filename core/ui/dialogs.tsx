'use client';
// The pop-ups of the lobby: sound, kick, leave, move players, countdown.
import { LANGS, setLang, t, useLang } from '../i18n/lang';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { GameInfo } from '../game-contract';
import { outsider, teamCount, teamIndex, teamNames, teamNameTaken } from '../room/room';
import { TEAM_NAME_MAX, type Player, type RoomAction } from '../room/types';
import type { RoomView } from '../room/view';
import { Avatar, Icon } from './pixels';
import { teamLabel } from './team-name';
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

export const CloseButton = ({ onClick, label = t('Close') }: { onClick: () => void; label?: string }) => (
  <button type="button" className="px btn small plain sq" aria-label={label} onClick={onClick}><span><Icon name="close" /></span></button>
);

export function Switch({ on, off = false, label, onFlip }: { on: boolean; off?: boolean; label: string; onFlip: () => void }) {
  const lit = on && !off;
  return (
    <button type="button" role="switch" className={'px switch pf' + (lit ? ' on' : '')} aria-checked={lit} aria-label={label} disabled={off} onClick={onFlip}>
      <span className="knob" /><span className="swt">{lit ? t('On') : t('Off')}</span>
    </button>
  );
}

/** Every device has its own language. The names of the languages are never translated. */
export function LangSwitch() {
  const now = useLang();
  return (
    <div className="seg" role="group" aria-label={t('Language')}>
      {LANGS.map(([key, name]) => <button key={key} type="button" lang={key} className={'px btn small ' + (now === key ? 'yellow on' : 'plain')} aria-pressed={now === key} onClick={() => setLang(key)}>{now === key && <span><Icon name="check" /></span>}<span>{name}</span></button>)}
    </div>
  );
}

/** The button for the settings of this device: the sound. */
export function OwnSettingsButton({ onClick }: { onClick: () => void }) {
  const s = useSound();
  return <button type="button" className="px btn small plain sq mute" aria-label={t('Your settings')} title={t('Your settings')} onClick={onClick}><span><Icon name={s.mute || !s.vol ? 'soundOff' : 'gear'} /></span></button>;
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
    <Dialog label={t('Your settings')} className="sndo" panel="dlg fixd" onClose={onClose}>
      <div className="dh"><div className="dt"><h2 className="pf">{t('Your settings')}</h2><p>{t('Only for you, on this device.')}</p></div><CloseButton onClick={onClose} /></div>
      <div className="dbody">
        <div className="srow"><div className="sl"><h3 className="pf">{t('All sound')}</h3></div><div className="sc">
          <Switch label={t('All sound')} on={!s.mute} onFlip={() => { setSound({ mute: !s.mute }); play('pick'); }} />
        </div></div>
        <div className="srow"><div className="sl"><h3 className="pf">{t('Volume')}</h3><p>{s.mute ? t('Off') : s.vol + '%'}</p></div><div className="sc">
          <label className="pkl volr"><span className="sr">{t('Volume')}</span>
            <input type="range" min="0" max="100" step="5" value={s.vol} style={{ background: `linear-gradient(90deg,#FFD23F ${s.mute ? 0 : s.vol}%,#fff 0)` }}
              onChange={(e) => { setSound({ vol: +e.target.value, mute: false }); clearTimeout(wait.current); wait.current = setTimeout(() => play('right'), 160); }} />
          </label>
        </div></div>
        {SOUND_ROWS.map(([key, label, help]) => (
          <div className="srow" key={key}><div className="sl"><h3 className="pf">{t(label)}</h3><p>{t(help)}</p></div><div className="sc">
            <Switch label={t(label)} on={s.snd[key]} off={s.mute} onFlip={() => setSound({ snd: { ...s.snd, [key]: !s.snd[key] } })} />
          </div></div>
        ))}
      </div>
      <div className="df"><button type="button" className="px btn" onClick={onClose}><span>{t('Done')}</span></button></div>
    </Dialog>
  );
}

const wide: CSSProperties = { width: '100%' }, half: CSSProperties = { flex: 1 };

export function KickDialog({ player, onKeep, onKick }: { player: Player; onKeep: () => void; onKick: () => void }) {
  return (
    <Dialog label={t('Kick player')} onClose={onKeep}>
      <Avatar look={player.look} bob style={{ width: 88, height: 110 }} />
      <h2 className="pf" style={{ fontSize: 48 }}>{t('Kick {name}?', { name: player.name })}</h2>
      <p style={{ fontSize: 18 }}>{t('{name} leaves the lobby and frees up a spot.', { name: player.name })}</p>
      <div className="df" style={wide}>
        <button type="button" className="px btn plain" onClick={onKeep} style={half}><span>{t('Keep')}</span></button>
        <button type="button" className="px btn leave" onClick={onKick} style={half}><span>{t('Kick')}</span></button>
      </div>
    </Dialog>
  );
}

export function LeaveDialog({ note, title = t('Leave the lobby?'), onStay, onLeave }: { note: string; title?: string; onStay: () => void; onLeave: () => void }) {
  return (
    <Dialog label={t('Leave')} onClose={onStay}>
      <h2 className="pf" style={{ fontSize: 48 }}>{title}</h2>
      <p style={{ fontSize: 18 }}>{note}</p>
      <div className="df" style={wide}>
        <button type="button" className="px btn plain" onClick={onStay} style={half}><span>{t('Stay')}</span></button>
        <button type="button" className="px btn leave" onClick={onLeave} style={half}><span>{t('Leave')}</span></button>
      </div>
    </Dialog>
  );
}

export function MoveDialog({ view, game, send, onClose }: { view: RoomView; game: GameInfo; send: (a: RoomAction) => void; onClose: () => void }) {
  const isHost = view.me === view.hostId, count = teamCount(view.settings, game), title = isHost ? t('Move players') : t('Switch team');
  const rows = view.players.filter((p) => p.id !== outsider(view, game) && (isHost || p.id === view.me));
  return (
    <Dialog label={title} panel="dlg fixd" onClose={onClose}>
      <div className="dh"><div className="dt"><h2 className="pf">{title}</h2><p>{isHost ? t('Pick a team for everyone.') : t('Pick the team you want to play for.')}</p></div><CloseButton onClick={onClose} /></div>
      <div className="dbody"><ul className="mvl">
        {rows.map((p) => {
          const at = teamIndex(view.teamOf, p.id, count), label = p.id === view.me ? t('{name} (you)', { name: p.name }) : p.name;
          return (
            <li className="mv" key={p.id}>
              <div className="mvn"><Avatar look={p.look} /><strong>{label}</strong></div>
              <div className="mvt" role="group" aria-label={label}>
                {teamNames(view, game).slice(0, count).map((name, i) => (
                  <button key={i} type="button" className={'px btn small' + (i === at ? ' tm' + i : ' plain')} aria-pressed={i === at} onClick={() => send({ type: 'team', player: p.id, team: i })}>
                    {i === at && <span><Icon name="check" /></span>}<span>{teamLabel(game, name)}</span>
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ul></div>
      <div className="df"><button type="button" className="px btn" onClick={onClose}><span>{t('Done')}</span></button></div>
    </Dialog>
  );
}

/** Everyone in the lobby may give every team a name. */
export function TeamNameDialog({ view, game, team, send, onClose }: { view: RoomView; game: GameInfo; team: number; send: (a: RoomAction) => void; onClose: () => void }) {
  const [text, setText] = useState(() => teamLabel(game, teamNames(view, game)[team]!));
  const usual = t(game.teamNames[team]!), name = text.trim() === usual ? '' : text.trim(), taken = !!name && teamNameTaken(view, game, team, name);
  return (
    <Dialog label={t('Rename team')} panel="tmn" onClose={onClose}>
      <h2 className="pf">{t('Rename team')}</h2>
      <form onSubmit={(e) => { e.preventDefault(); if (taken) return; send({ type: 'nameTeam', team, name }); onClose(); }}>
        <span className="px inp"><input type="text" aria-label={t('Team name')} maxLength={TEAM_NAME_MAX} autoComplete="off" autoFocus placeholder={usual} value={text} onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value)} /></span>
        <p role="status">{taken ? t('Another team has that name already.') : t('Leave it empty for the usual name.')}</p>
        <div className="df">
          <button type="button" className="px btn plain" onClick={onClose}><span>{t('Cancel')}</span></button>
          <button type="submit" className="px btn" disabled={taken}><span>{t('Rename')}</span></button>
        </div>
      </form>
    </Dialog>
  );
}

/** 3, 2, 1. After that the game screen opens. */
export function StartDialog({ game, tick, isHost, onBack }: { game: GameInfo; tick: number; isHost: boolean; onBack: () => void }) {
  return (
    <Dialog label={t('Game starting')}>
      <div className="shot" style={wide}><img src={game.art} alt="" /></div>
      <h2 className="pf" style={{ fontSize: 48 }}>{t(game.title)}</h2>
      <p className="pf big3" aria-live="assertive">{Math.max(1, tick)}</p>
      {isHost && <button type="button" className="px btn yellow" onClick={onBack}><span>{t('Back to lobby')}</span></button>}
    </Dialog>
  );
}
