'use client';
// Decides which screen is open: name -> join or host -> lobby or board maker -> game.
import { useEffect, useState } from 'react';
import { hostParty, joinParty, lookUp, useRoom, type Gone } from '@/core/realtime/client';
import { NAME_MAX, type Look } from '@/core/room/types';
import { ART } from '@/core/ui/avatar-data';
import { ChooseScreen, NameScreen } from '@/core/ui/home';
import { Lobby } from '@/core/ui/lobby';
import { Background } from '@/core/ui/pixels';
import { TvLobby } from '@/core/ui/tv-lobby';
import { settingValue, type Settings } from '@/core/game-contract';
import type { RoomAction } from '@/core/room/types';
import type { RoomView } from '@/core/room/view';
import { LoadDialog } from '@/games/big-brain-board/components/quiz-dialogs';
import { Maker } from '@/games/big-brain-board/components/maker';
import { GameScreen, ReactionLayer, TvGame } from '@/games/big-brain-board/components/play/game';
import type { PlayView } from '@/games/big-brain-board/view/view';
import { useQuizzes } from '@/games/big-brain-board/components/use-quizzes';
import { findGame, GAMES } from '@/games/registry';

const WRONG_CODE = [
  'Nope. That party only exists in your head.',
  'We knocked. A confused raccoon answered.',
  'Wrong code. Did your cat type that?',
  'So close! Actually, no. Not close at all.',
];
const PROFILE = 'funbit-profile';

/** Name and avatar from the last visit. */
function savedProfile(): { name: string; look: Look } | null {
  try {
    const p = JSON.parse(localStorage.getItem(PROFILE) ?? 'null'), parts = [ART.bodies, ART.colors, ART.faces, ART.hats];
    const ok = typeof p?.name === 'string' && Array.isArray(p.look) && p.look.length === 4 && parts.every((x, i) => Object.hasOwn(x, p.look[i]));
    return ok ? { name: p.name.slice(0, NAME_MAX), look: p.look } : null;
  } catch {
    return null;
  }
}

type Screen = { at: 'loading' } | { at: 'name' } | { at: 'choose' } | { at: 'lobby'; code: string };

export function PartyApp({ code = '' }: { code?: string }) {
  const [screen, setScreen] = useState<Screen>({ at: code ? 'loading' : 'name' });
  const [name, setName] = useState('');
  const [look, setLook] = useState<Look>(['toast', 'sky', 'derp', 'party']);
  const [invite, setInvite] = useState<{ code: string; host: string } | null>(null);
  const [badCode, setBadCode] = useState({ code: '', error: '' });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    const p = savedProfile();
    if (p) { setName(p.name); setLook(p.look); }
    if (!code) return;
    let over = false;
    void lookUp(code).then((res) => {
      if (over) return;
      if (res.ok && res.data.joined) return setScreen({ at: 'lobby', code });
      if (res.ok) setInvite({ code, host: res.data.host });
      else setBadCode({ code: code.slice(0, 5), error: res.missing ? WRONG_CODE[1]! : res.error });
      setScreen({ at: 'name' });
    });
    return () => { over = true; };
  }, [code]);

  const enter = (room: string) => {
    try { localStorage.setItem(PROFILE, JSON.stringify({ name: name.trim(), look })); } catch { /* private mode */ }
    // With the code in the address, reloading brings you back into the room.
    window.history.replaceState(null, '', `/join/${room}`);
    setInvite(null); setBadCode({ code: '', error: '' }); setNotice(''); setError('');
    setScreen({ at: 'lobby', code: room });
  };
  const exit = (why: string) => {
    window.history.replaceState(null, '', '/');
    setNotice(why);
    setScreen({ at: 'choose' });
  };
  const knock = async (room: string): Promise<string | void> => {
    setBusy(true);
    const res = await joinParty(room, { name, look });
    setBusy(false);
    if (res.ok) return enter(res.data.code);
    if (!res.missing) return res.error;
    setTries(tries + 1);
    return WRONG_CODE[tries % WRONG_CODE.length];
  };
  const host = async () => {
    setBusy(true);
    const res = await hostParty({ name, look });
    setBusy(false);
    if (res.ok) enter(res.data.code); else setNotice(res.error);
  };
  const go = async () => {
    if (invite) return setError((await knock(invite.code)) || '');
    setScreen({ at: 'choose' });
  };

  return (
    <div className="party">
      <Background />
      {screen.at === 'name' && <NameScreen name={name} look={look} invite={invite} busy={busy} error={error} onName={setName} onLook={setLook} onGo={go} />}
      {screen.at === 'choose' && (
        <ChooseScreen name={name.trim() || 'you'} look={look} notice={notice} startCode={badCode.code} startError={badCode.error} busy={busy}
          onBack={() => { setNotice(''); setScreen({ at: 'name' }); }} onHost={host} onJoin={knock} />
      )}
      {screen.at === 'lobby' && <Room key={screen.code} code={screen.code} onExit={exit} />}
    </div>
  );
}

/** True once the countdown is over and the game screen can open. */
function useStarted(view: RoomView | null, skew: number): boolean {
  const [, wake] = useState(0), at = view?.play ? view.startAt : null, left = at === null ? -1 : at - (Date.now() + skew);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => wake((n) => n + 1), left + 5);
    return () => clearTimeout(t);
  });
  return at !== null && left <= 0;
}

const GONE: Record<Gone, string> = {
  removed: 'The host kicked you out of the lobby. Awkward.',
  missing: 'That party is over.',
};

function Room({ code, onExit }: { code: string; onExit: (why: string) => void }) {
  const [leaving, setLeaving] = useState(false);
  const { view, online, error, skew, send, react, onReaction, away } = useRoom(code, (why) => onExit(leaving ? '' : GONE[why]));
  const playing = useStarted(view, skew);
  const leave = async () => {
    setLeaving(true);
    if (await send({ type: 'leave' })) onExit(''); else setLeaving(false);
  };
  return (
    <>
      {view && (playing ? <GameScreen view={view} play={view.play as PlayView} skew={skew} send={send} react={react} onLeave={leave} /> : <InRoom view={view} skew={skew} send={send} onLeave={leave} />)}
      <ReactionLayer onReaction={onReaction} />
      {view && online && !error && away.length > 0 && (
        <div className="note gone" role="status"><span>{away.join(' and ')} lost the connection.</span><button type="button" className="px btn small yellow" onClick={() => void send({ type: 'claim' })}><span>Take over as host</span></button></div>
      )}
      {(error || !online) && <p className="note" role="status">{error || 'Connection lost. Trying again...'}</p>}
    </>
  );
}

/** Lobby or board maker. */
function InRoom({ view, skew, send, onLeave }: { view: RoomView; skew: number; send: (a: RoomAction) => Promise<boolean>; onLeave: () => void }) {
  const quizzes = useQuizzes(view.code, view), { work } = quizzes;
  const [making, setMaking] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const isHost = view.me === view.hostId, game = findGame(view.game) ?? GAMES[0];

  const applySettings = async (s: Settings) => { for (const [key, value] of Object.entries(s)) await send({ type: 'set', key, value }); };
  /** The room gets the new version when the host leaves the board maker. */
  const finish = async (toSettings: boolean) => {
    if (!work || !(await quizzes.publish(work.quiz))) return;
    setSettingsOpen(toSettings);
    setMaking(false);
  };
  const tools = {
    canEdit: !!work, dirty: !!work?.dirty,
    onEdit: () => setMaking(true),
    onNew: () => { quizzes.create(); setMaking(true); },
    loadDialog: (onClose: () => void) => <LoadDialog quizzes={quizzes} settings={view.settings} onSettings={applySettings} onPick={(q) => void quizzes.publish(q)} onClose={onClose} />,
  };
  return (
    <>
      {making && isHost && work
        ? <Maker quizzes={quizzes} quiz={work.quiz} dirty={work.dirty} teams={settingValue(game, view.settings, 'mode') === 'teams'} settings={view.settings}
            onTeams={() => void send({ type: 'set', key: 'mode', value: 'teams' })} onSettings={applySettings} onLobby={() => finish(false)} onUse={() => finish(true)} />
        : <Lobby view={view} games={GAMES} skew={skew} send={send} quiz={tools} startInSettings={settingsOpen} onLeave={onLeave} />}
      {quizzes.error && <p className="note" role="alert">{quizzes.error}</p>}
    </>
  );
}

export function TvApp({ code }: { code: string }) {
  const [gone, setGone] = useState(false);
  const { view, online, skew, send, react, onReaction } = useRoom(code, () => setGone(true), true);
  const playing = useStarted(view, skew);
  return (
    <div className="party">
      <Background />
      {view && !gone && (playing ? <TvGame view={view} play={view.play as PlayView} skew={skew} send={send} react={react} /> : <TvLobby view={view} game={findGame(view.game) ?? GAMES[0]} />)}
      <ReactionLayer onReaction={onReaction} />
      {(gone || !online) && <p className="note" role="status">{gone ? 'There is no party with this code.' : 'Connection lost. Trying again...'}</p>}
    </div>
  );
}
