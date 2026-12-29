'use client';
// Decides which screen is open: name -> join or host -> lobby or board maker -> game.
import { both, t as tr, useLanguage } from '@/core/i18n/lang';
import { LangSwitch } from '@/core/ui/dialogs';
import './words';
import { useButtonSounds, useRoomSounds } from '@/core/ui/room-sounds';
import { play as playSound } from '@/core/ui/sound';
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
import { CheatScreen, CheatTv } from '@/games/whos-cheating/components/game';
import { QuestionsPanel } from '@/games/whos-cheating/components/questions';
import { useOwnText } from '@/core/ui/use-own-text';
import type { CheatView } from '@/games/whos-cheating/view/view';
import { WaveScreen, WaveTv } from '@/games/wavelength/components/game';
import { TopicsPanel } from '@/games/wavelength/components/topics';
import type { WaveView } from '@/games/wavelength/view/view';

const WRONG_CODE = [
  'Nope. That party only exists in your head.',
  'We knocked. A confused raccoon answered.',
  'Wrong code. Did your cat type that?',
  'So close! Actually, no. Not close at all.',
];
const PROFILE = 'funbit-profile';
/** Code of the party I am in, to find the way back after closing the browser. */
const LAST_ROOM = 'funbit-room';
const lastRoom = () => { try { return localStorage.getItem(LAST_ROOM) ?? ''; } catch { return ''; } };
const keepRoom = (code: string) => { try { if (code) localStorage.setItem(LAST_ROOM, code); else localStorage.removeItem(LAST_ROOM); } catch { /* private mode */ } };

/** Code of the party whose board maker is open in this tab, so a reload or a lost party does not close it. */
const EDITING = 'funbit-editing';
const isEditing = (code: string) => { try { return sessionStorage.getItem(EDITING) === code; } catch { return false; } };
const keepEditing = (code: string) => { try { if (code) sessionStorage.setItem(EDITING, code); else sessionStorage.removeItem(EDITING); } catch { /* private mode */ } };

/** The party is gone, for example after a server restart, but its host is still writing a quiz: a new party for them. */
async function newPartyFor(who: { name: string; look: Look }): Promise<string | null> {
  await new Promise((r) => setTimeout(r, 500)); // the last letters are saved after 0.3 seconds
  const res = await hostParty(who);
  if (!res.ok) return null;
  keepEditing(res.data.code);
  return res.data.code;
}

/** Tries a few times: right after a lost connection the first request often fails. */
async function findRoom(code: string) {
  for (let i = 0; ; i++) {
    const res = await lookUp(code);
    if (res.ok || res.missing || i === 3) return res;
    await new Promise((r) => setTimeout(r, 1500));
  }
}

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
  useButtonSounds();
  useLanguage();
  /** The old party was lost while editing, and this is its replacement. */
  const [moved, setMoved] = useState(false);

  useEffect(() => {
    const p = savedProfile();
    if (p) { setName(p.name); setLook(p.look); }
    const back = code || lastRoom();
    if (!back) return;
    let over = false;
    setScreen({ at: 'loading' });
    void findRoom(back).then(async (res) => {
      if (over) return;
      if (!res.ok && res.missing && p && isEditing(back)) {
        const fresh = await newPartyFor(p);
        if (over) return;
        if (fresh) {
          keepRoom(fresh);
          window.history.replaceState(null, '', `/join/${fresh}`);
          setMoved(true);
          return setScreen({ at: 'lobby', code: fresh });
        }
      }
      if (res.ok && res.data.joined) {
        keepRoom(back);
        window.history.replaceState(null, '', `/join/${back}`);
        return setScreen({ at: 'lobby', code: back });
      }
      if (!code) {
        // The party I was in is over, or I am not in it any more.
        if (res.ok || res.missing) keepRoom('');
        return setScreen({ at: 'name' });
      }
      if (res.ok) setInvite({ code, host: res.data.host });
      else setBadCode({ code: code.slice(0, 5), error: res.missing ? tr(WRONG_CODE[1]!) : tr(res.error) });
      setScreen({ at: 'name' });
    });
    return () => { over = true; };
  }, [code]);

  const enter = (room: string) => {
    playSound('join');
    try { localStorage.setItem(PROFILE, JSON.stringify({ name: name.trim(), look })); } catch { /* private mode */ }
    // With the code in the address, reloading brings you back into the room.
    window.history.replaceState(null, '', `/join/${room}`);
    keepRoom(room);
    setInvite(null); setBadCode({ code: '', error: '' }); setNotice(''); setError('');
    setScreen({ at: 'lobby', code: room });
  };
  const exit = (why: string) => {
    playSound('leave');
    keepRoom('');
    keepEditing('');
    window.history.replaceState(null, '', '/');
    setNotice(why);
    setScreen({ at: 'choose' });
  };
  const lost = async (old: string) => {
    const fresh = isEditing(old) ? await newPartyFor({ name, look }) : null;
    if (!fresh) return exit(tr(GONE.missing));
    enter(fresh);
    setMoved(true);
  };
  const knock = async (room: string): Promise<string | void> => {
    setBusy(true);
    const res = await joinParty(room, { name, look });
    setBusy(false);
    if (res.ok) return enter(res.data.code);
    if (!res.missing) return tr(res.error);
    setTries(tries + 1);
    return tr(WRONG_CODE[tries % WRONG_CODE.length]!);
  };
  const host = async () => {
    setBusy(true);
    const res = await hostParty({ name, look });
    setBusy(false);
    if (res.ok) enter(res.data.code); else setNotice(tr(res.error));
  };
  const go = async () => {
    if (invite) return setError((await knock(invite.code)) || '');
    setScreen({ at: 'choose' });
  };

  return (
    <div className="party">
      <Background />
      {(screen.at === 'name' || screen.at === 'choose') && <div className="langs"><LangSwitch /></div>}
      {screen.at === 'name' && <NameScreen name={name} look={look} invite={invite} busy={busy} error={error} onName={setName} onLook={setLook} onGo={go} />}
      {screen.at === 'choose' && (
        <ChooseScreen name={name.trim() || tr('you')} look={look} notice={notice} startCode={badCode.code} startError={badCode.error} busy={busy}
          onBack={() => { setNotice(''); setScreen({ at: 'name' }); }} onHost={host} onJoin={knock} />
      )}
      {screen.at === 'lobby' && <Room key={screen.code} code={screen.code} onExit={exit} onLost={() => void lost(screen.code)} />}
      {moved && screen.at === 'lobby' && (
        <div className="note gone" role="status"><span>{tr('The old party ended, so you have a new one: {code}. Your quiz is still here.', { code: screen.code })}</span><button type="button" className="px btn small yellow" onClick={() => setMoved(false)}><span>{tr('OK')}</span></button></div>
      )}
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

function Room({ code, onExit, onLost }: { code: string; onExit: (why: string) => void; onLost: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const { view, online, error, skew, send, react, onReaction, away } = useRoom(code, (why) => { if (why === 'missing' && !leaving) onLost(); else onExit(leaving ? '' : tr(GONE[why])); });
  const playing = useStarted(view, skew);
  useRoomSounds(view, skew);
  const leave = async () => {
    setLeaving(true);
    if (await send({ type: 'leave' })) onExit(''); else setLeaving(false);
  };
  return (
    <>
      {view && (playing ? view.game === 'cheat' ? <CheatScreen view={view} play={view.play as CheatView} skew={skew} send={send} onLeave={leave} /> : view.game === 'wave' ? <WaveScreen view={view} play={view.play as WaveView} skew={skew} send={send} onLeave={leave} /> : <GameScreen view={view} play={view.play as PlayView} skew={skew} send={send} react={react} onLeave={leave} /> : <InRoom view={view} skew={skew} send={send} onLeave={leave} />)}
      <ReactionLayer onReaction={onReaction} />
      {view && online && !error && away.length > 0 && (
        <div className="note gone" role="status"><span>{away.length > 1 ? tr('{names} have lost the connection.', { names: both(away) }) : tr('{name} lost the connection.', { name: away[0] })}</span><button type="button" className="px btn small yellow" onClick={() => void send({ type: 'claim' })}><span>{tr('Take over as host')}</span></button></div>
      )}
      {(error || !online) && <p className="note" role="status">{error ? tr(error) : tr('Connection lost. Trying again...')}</p>}
    </>
  );
}

/** Lobby or board maker. */
function InRoom({ view, skew, send, onLeave }: { view: RoomView; skew: number; send: (a: RoomAction) => Promise<boolean>; onLeave: () => void }) {
  const cheat = view.game === 'cheat', quizzes = useQuizzes(view.code, view, view.game === 'quiz'), { work } = quizzes, questions = useOwnText(view.code, view, 'cheat', 'funbit-cheat-questions'), topics = useOwnText(view.code, view, 'wave', 'funbit-wave-topics');
  const isHost = view.me === view.hostId;
  const [making, showMaker] = useState(() => isHost && isEditing(view.code));
  const setMaking = (on: boolean) => { keepEditing(on ? view.code : ''); showMaker(on); };
  const [settingsOpen, setSettingsOpen] = useState(false);
  const game = findGame(view.game) ?? GAMES[0];

  const applySettings = async (s: Settings) => { for (const [key, value] of Object.entries(s)) await send({ type: 'set', key, value }); };
  /** The room gets the new version when the host leaves the board maker. */
  const finish = async (toSettings: boolean) => {
    if (!isHost) {
      // Someone took over while the quiz was being written. It stays on this device.
      quizzes.say(tr('{name} is the host now. Your quiz is kept on this device.', { name: view.players.find((p) => p.id === view.hostId)?.name }));
      return setMaking(false);
    }
    if (!work || !(await quizzes.publish(work.quiz))) return;
    setSettingsOpen(toSettings);
    setMaking(false);
  };
  const tools = {
    panel: cheat ? <QuestionsPanel questions={questions} view={view} /> : view.game === 'wave' ? <TopicsPanel own={topics} view={view} /> : undefined,
    tab: view.game === 'wave' ? 'Topics' : undefined,
    canEdit: !!work, dirty: !!work?.dirty,
    onEdit: () => setMaking(true),
    onNew: () => { quizzes.create(); setMaking(true); },
    loadDialog: (onClose: () => void) => <LoadDialog quizzes={quizzes} settings={view.settings} onSettings={applySettings} onPick={(q) => void quizzes.publish(q)} onClose={onClose} />,
  };
  return (
    <>
      {making && work
        ? <Maker quizzes={quizzes} quiz={work.quiz} dirty={work.dirty} teams={settingValue(game, view.settings, 'mode') === 'teams'} settings={view.settings}
            onTeams={() => void send({ type: 'set', key: 'mode', value: 'teams' })} onSettings={applySettings} onLobby={() => finish(false)} onUse={() => finish(true)} />
        : <Lobby view={view} games={GAMES} skew={skew} send={send} quiz={tools} startInSettings={settingsOpen} onLeave={onLeave} />}
      {(quizzes.error || questions.error || topics.error) && <p className="note" role="alert">{quizzes.error || questions.error || topics.error}</p>}
    </>
  );
}

export function TvApp({ code }: { code: string }) {
  const [gone, setGone] = useState(false);
  useLanguage();
  const { view, online, skew, send, react, onReaction } = useRoom(code, () => setGone(true), true);
  const playing = useStarted(view, skew);
  useRoomSounds(view, skew);
  return (
    <div className="party">
      <Background />
      {view && !gone && (playing ? view.game === 'cheat' ? <CheatTv view={view} play={view.play as CheatView} skew={skew} send={send} /> : view.game === 'wave' ? <WaveTv view={view} play={view.play as WaveView} skew={skew} send={send} /> : <TvGame view={view} play={view.play as PlayView} skew={skew} send={send} react={react} /> : <TvLobby view={view} game={findGame(view.game) ?? GAMES[0]} />)}
      <ReactionLayer onReaction={onReaction} />
      {(gone || !online) && <p className="note" role="status">{gone ? tr('There is no party with this code.') : tr('Connection lost. Trying again...')}</p>}
    </div>
  );
}
