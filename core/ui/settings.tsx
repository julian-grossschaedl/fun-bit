'use client';
// Game settings with five tabs.
import { t, tn } from '../i18n/lang';
import { useState, type ReactNode } from 'react';
import { settingValue, type ContentInfo, type GameInfo, type SettingDef } from '../game-contract';
import { boardsText, isTeams } from '../room/room';
import type { RoomAction } from '../room/types';
import type { RoomView } from '../room/view';
import { CloseButton, Dialog, Switch } from './dialogs';
import type { IconName } from './icon-data';
import { Avatar, Icon } from './pixels';

type Send = (a: RoomAction) => void;
const TABS: [key: string, label: string, icon: IconName][] = [
  ['quiz', 'Quiz', 'tab_quiz'], ['players', 'Players', 'tab_players'], ['answers', 'Answers', 'tab_answers'], ['points', 'Points', 'tab_points'], ['extras', 'Extras', 'tab_extras'],
];

const contentText = (c: ContentInfo) => `${tn(c.boards, '{n} board', '{n} boards')}, ${tn(c.questions, '{n} question', '{n} questions')}`;

/** Boards with team questions only work in teams. Offers the fix. */
export function NotEligible({ view, game, send }: { view: RoomView; game: GameInfo; send: Send }) {
  const boards = view.content.teamBoards;
  if (!boards.length || isTeams(view.settings, game)) return null;
  return (
    <div className="px warn elig" role="alert">
      <span><strong className="pf">{t(boardsText(boards) + ' not eligible')}</strong>{boards.length > 1 ? t('They have team questions, and those only work in teams.') : t('It has team questions, and those only work in teams.')}</span>
      <button type="button" className="px btn small mint" onClick={() => send({ type: 'set', key: 'mode', value: 'teams' })}><span>{t('Play in teams')}</span></button>
    </div>
  );
}

/** What the game adds to the "Quiz" tab. The lobby itself knows nothing about boards and questions. */
export type QuizTools = {
  /** Replaces the quiz row, for games that have something else than boards. */
  panel?: ReactNode;
  /** Another name for the tab. */
  tab?: string;
  /** False when the quiz sits on another player's device. */
  canEdit: boolean;
  dirty: boolean;
  onEdit: () => void;
  onNew: () => void;
  loadDialog: (onClose: () => void) => ReactNode;
};

export function SettingsDialog({ view, game, send, quiz, onClose }: { view: RoomView; game: GameInfo; send: Send; quiz: QuizTools | null; onClose: () => void }) {
  const [tab, setTab] = useState(quiz ? 'quiz' : 'players');
  const [sure, setSure] = useState(false);
  const [loading, setLoading] = useState(false);
  const get = (key: string) => settingValue(game, view.settings, key);
  if (loading && quiz) return quiz.loadDialog(() => setLoading(false));
  return (
    <Dialog label={t('Game settings')} panel="dlg" onClose={onClose}>
      <div className="dh">
        <div className="shot dth"><img src={game.art} alt="" /></div>
        <div className="dt"><h2 className="pf">{t(game.title)}</h2><p>{t('Settings')}</p></div>
        <CloseButton label={t('Close settings')} onClick={onClose} />
      </div>
      <div className="stabs" role="group" aria-label={t('Settings groups')}>
        {TABS.filter(([key]) => (key === 'quiz' && quiz) || game.settings.some((d) => d.tab === key)).map(([key, label, icon]) => (
          <button key={key} type="button" className={'px btn small stab ' + (key === tab ? 'yellow' : 'plain')} aria-pressed={key === tab} onClick={() => setTab(key)}><Icon name={icon} /><span>{t((key === 'quiz' && quiz?.tab) || label)}</span></button>
        ))}
      </div>
      <div className="dbody setb">
        <NotEligible view={view} game={game} send={send} />
        {tab === 'quiz' && quiz?.panel}
        {tab === 'quiz' && quiz && !quiz.panel && (
          <div className="srow">
            <div className="sl"><h3 className="pf">{t('Quiz')}</h3><p>{t('The boards you will play, in order.')}</p></div>
            <div className="sc">
              <div className="px qcard">
                <div className="qn"><strong className="pf">{view.content.name}</strong><span>{contentText(view.content)}{quiz.dirty && t(', not saved')}</span></div>
                <button type="button" className="px btn small mint" disabled={!quiz.canEdit} title={quiz.canEdit ? undefined : t("This quiz is on another player's device")} onClick={quiz.onEdit}><span><Icon name="pencil" /></span><span>{t('Edit')}</span></button>
              </div>
              <div className="brow">
                <button type="button" className="px btn small sky" onClick={() => setLoading(true)}><span><Icon name="folder" /></span><span>{t('Load a quiz')}</span></button>
                <button type="button" className={'px btn small ' + (sure ? 'red' : 'plain')} onClick={() => (quiz.dirty && !sure ? setSure(true) : quiz.onNew())}><span><Icon name="plus" /></span><span>{sure ? t('Drop changes?') : t('New quiz')}</span></button>
              </div>
            </div>
          </div>
        )}
        {game.settings.filter((d) => d.tab === tab && (!d.when || d.when(get))).map((d) => <SettingRow key={d.key} def={d} view={view} game={game} send={send} />)}
      </div>
      <div className="df">
        <button type="button" className="px btn plain" onClick={() => send({ type: 'resetSettings' })}><span>{t('Reset all')}</span></button>
        <button type="button" className="px btn" onClick={onClose}><span>{t('Done')}</span></button>
      </div>
    </Dialog>
  );
}

function helpFor(d: SettingDef, view: RoomView, game: GameInfo): string {
  const get = (key: string) => settingValue(game, view.settings, key), v = get(d.key);
  if (d.helps) return t(d.helps[String(v)] ?? d.help);
  if (d.key === 'below' && get('minus') === 'none') return t('Only matters when wrong answers cost points.');
  if (d.key === 'mode' && v !== 'teams' && view.content.teamBoards.length) return t(boardsText(view.content.teamBoards) + ' not eligible for solo.');
  if (d.key === 'final' && v && !view.content.hasFinal) return t('This quiz has no final question yet. Write one in the board maker.');
  if (d.key === 'minus' && v !== 'none') return t('A wrong 400 costs {n} points.', { n: v === 'half' ? 200 : 400 });
  return t(d.help);
}

function SettingRow({ def: d, view, game, send }: { def: SettingDef; view: RoomView; game: GameInfo; send: Send }) {
  const v = settingValue(game, view.settings, d.key), put = (value: string | number | boolean) => send({ type: 'set', key: d.key, value });
  return (
    <div className="srow">
      <div className="sl"><h3 className="pf">{t(d.label)}</h3><p>{helpFor(d, view, game)}</p></div>
      <div className="sc">
        {d.type === 'choice' && (
          <div className="seg" role="group" aria-label={t(d.label)}>
            {d.options.map(([key, label]) => (
              <button key={key} type="button" className={'px btn small ' + (v === key ? 'yellow on' : 'plain')} aria-pressed={v === key} onClick={() => put(key)}>
                {v === key && <span><Icon name="check" /></span>}<span>{t(label)}</span>
              </button>
            ))}
          </div>
        )}
        {d.type === 'number' && (
          <div className="step">
            <button type="button" className="px btn small plain sq" aria-label={t('Fewer')} disabled={Number(v) <= d.min} onClick={() => put(Number(v) - 1)}><span><Icon name="minus" /></span></button>
            <output className="pf">{v}</output>
            <button type="button" className="px btn small plain sq" aria-label={t('More')} disabled={Number(v) >= d.max} onClick={() => put(Number(v) + 1)}><span><Icon name="plus" /></span></button>
          </div>
        )}
        {d.type === 'toggle' && <Switch label={t(d.label)} on={!!v} off={d.key === 'below' && settingValue(game, view.settings, 'minus') === 'none'} onFlip={() => put(!v)} />}
        {d.type === 'player' && (
          <div className="who" role="group" aria-label={t(d.label)}>
            {view.players.map((p) => {
              const on = p.id === view.gameHost;
              return (
                <button key={p.id} type="button" className={'px whob' + (on ? ' on' : '')} aria-pressed={on} onClick={() => put(p.id)}>
                  <Avatar look={p.look} /><span className="wn">{p.id === view.me ? t('{name} (you)', { name: p.name }) : p.name}</span>{on && <span className="wm"><Icon name="mic" /></span>}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
