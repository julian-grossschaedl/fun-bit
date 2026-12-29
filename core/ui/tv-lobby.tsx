'use client';
import { t } from '../i18n/lang';
import type { GameInfo } from '../game-contract';
import { isTeams, outsider, teamCount, teamIndex, teamNames } from '../room/room';
import { MAX_PLAYERS } from '../room/types';
import type { RoomView } from '../room/view';
import { LangSwitch } from './dialogs';
import { Avatar, Icon } from './pixels';
import { teamLabel } from './team-name';

/** The lobby on the big screen: the code and who is here. The TV is not a player. */
export function TvLobby({ view, game }: { view: RoomView; game: GameInfo }) {
  const site = view.origin.replace(/^https?:\/\//, ''), teams = isTeams(view.settings, game), count = teamCount(view.settings, game);
  return (
    <main className="tvv">
      <header className="tvh"><div className="logo mini"><span className="a">Fun</span><span className="b">Bit</span></div><span className="tvc">{t('Join at {site}', { site })} <b className="pf">{view.code}</b></span><LangSwitch /></header>
      <div className="tvl2">
        <section className="px panel tvcode"><p>{t('Grab your phone and go to')}</p><strong className="pf tvu">{site}</strong><p>{t('Your party code')}</p><strong className="px codebig pf">{view.code}</strong></section>
        <section className="px panel tvteam">
          <div className="tvq pf"><h2>{t('Who is here?')}</h2><span>{view.players.length}/{MAX_PLAYERS}</span></div>
          <ul>
            {view.players.map((p, i) => {
              const isGameHost = p.id === (teams ? outsider(view, game) : view.gameHost), team = teams && !isGameHost ? teamIndex(view.teamOf, p.id, count) : null;
              return (
                <li key={p.id} className={'px tvp' + (team === null ? '' : ' tm' + team)}>
                  <Avatar look={p.look} bob style={{ animationDelay: -i * 0.3 + 's' }} />
                  <span className="jn"><strong>{p.name}</strong><span className="sub">{isGameHost ? t('Game host') : !teams ? (p.ready ? t('Ready') : t('Not ready')) : team === null ? t('No team yet') : teamLabel(game, teamNames(view, game)[team] ?? '')}</span></span>
                  {!isGameHost && p.ready && <span className="oi"><Icon name="check" s={3} /></span>}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      <p className="stat pf">{t('{name} starts the game when everyone is ready.', { name: view.players.find((p) => p.id === view.hostId)?.name })}</p>
    </main>
  );
}
