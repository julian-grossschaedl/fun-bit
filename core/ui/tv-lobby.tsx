'use client';
import type { GameInfo } from '../game-contract';
import { isTeams, teamCount, teamIndex } from '../room/room';
import { MAX_PLAYERS } from '../room/types';
import type { RoomView } from '../room/view';
import { Avatar, Icon } from './pixels';

/** The lobby on the big screen: the code and who is here. The TV is not a player. */
export function TvLobby({ view, game }: { view: RoomView; game: GameInfo }) {
  const site = view.origin.replace(/^https?:\/\//, ''), teams = isTeams(view.settings, game), count = teamCount(view.settings, game);
  return (
    <main className="tvv">
      <header className="tvh"><div className="logo mini"><span className="a">Fun</span><span className="b">Bit</span></div><span className="tvc">Join at {site} <b className="pf">{view.code}</b></span></header>
      <div className="tvl2">
        <section className="px panel tvcode"><p>Grab your phone and go to</p><strong className="pf tvu">{site}</strong><p>Your party code</p><strong className="px codebig pf">{view.code}</strong></section>
        <section className="px panel tvteam">
          <div className="tvq pf"><h2>Who is here?</h2><span>{view.players.length}/{MAX_PLAYERS}</span></div>
          <ul>
            {view.players.map((p, i) => {
              const isGameHost = p.id === view.gameHost, team = teams && !isGameHost ? teamIndex(view.teamOf, p.id, count) : null;
              return (
                <li key={p.id} className={'px tvp' + (team === null ? '' : ' tm' + team)}>
                  <Avatar look={p.look} bob style={{ animationDelay: -i * 0.3 + 's' }} />
                  <span className="jn"><strong>{p.name}</strong><span className="sub">{isGameHost ? 'Game host' : !teams ? (p.ready ? 'Ready' : 'Not ready') : team === null ? 'No team yet' : game.teamNames[team]}</span></span>
                  {!isGameHost && p.ready && <span className="oi"><Icon name="check" s={3} /></span>}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      <p className="stat pf">{view.players.find((p) => p.id === view.hostId)?.name} starts the game when everyone is ready.</p>
    </main>
  );
}
