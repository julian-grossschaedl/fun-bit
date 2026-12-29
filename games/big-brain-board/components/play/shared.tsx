'use client';
// Small pieces used by the game screen and the TV.
import { both, t as tr } from '@/core/i18n/lang';
import type { Player, RoomAction } from '@/core/room/types';
import type { RoomView } from '@/core/room/view';
import { Avatar, Icon } from '@/core/ui/pixels';
import { DoneMark } from '@/core/ui/game-bar';
import { OwnSettingsButton } from '@/core/ui/dialogs';
import { settingValue } from '@/core/game-contract';
import { bigBrainBoard } from '../../info';
import type { GameAction } from '../../rules/apply';
import { spinAt, spinMs } from '../../rules/play';
import type { PlayView, SideView } from '../../view/view';
import { BONUS, REACTIONS } from './design-data';

/** Everything the game components need, made once per render in game.tsx. */
export type G = {
  view: RoomView; play: PlayView; tv: boolean;
  /** Server time. Moves on its own while a clock or the highlight runs. */
  now: number;
  /** A player's own phone while the board is on the big screen. */
  phone: boolean;
  teams: boolean;
  act: (a: GameAction) => Promise<boolean>;
  /** For the game host's steps: a second press within half a second is ignored, so a double tap never skips a step. */
  step: (a: GameAction) => void;
  send: (a: RoomAction) => void;
  react: (k: number) => void;
  openSound: () => void;
};

export const setting = (view: RoomView, key: string) => settingValue(bigBrainBoard, view.settings, key);
export const num = (n: number) => (n < 0 ? '\u2212' + -n : String(n));
export { both };

export const playerOf = (g: G, id: string): Player | undefined => g.view.players.find((p) => p.id === id);
export const nameOf = (g: G, id: string) => playerOf(g, id)?.name ?? tr('Someone');
export const sideOf = (g: G, id: string) => g.play.sides.find((s) => s.id === id);
export const sideName = (g: G, id: string) => sideOf(g, id)?.name ?? '';
export const hostName = (g: G) => nameOf(g, g.view.gameHost);
export const labelOf = (g: G, s: SideView) => (s.id === g.play.my ? s.name + (g.teams ? (' ' + tr('(yours)')) : (' ' + tr('(you)'))) : s.name);
export const teamClass = (s: SideView) => (s.team === null ? '' : ' tm' + s.team);
export const numClass = (n: number) => 'pf num' + (n < 0 ? ' neg' : '');

export function Avatars({ g, side, still = false }: { g: G; side: SideView; still?: boolean }) {
  return (
    <span className="avs">
      {side.members.slice(0, 4).map((id, i) => { const p = playerOf(g, id); return p && <Avatar key={id} look={p.look} bob={!still} style={still ? undefined : { animationDelay: -i * 0.3 + 's' }} />; })}
    </span>
  );
}

export const Logo = () => <div className="logo mini"><span className="a">Fun</span><span className="b">Bit</span></div>;

export const SoundButton = ({ g }: { g: G }) => <OwnSettingsButton onClick={g.openSound} />;

export const canReact = (g: G) => !g.tv && !g.play.isGameHost && !!setting(g.view, 'react');
export const ReactIcon = ({ k }: { k: number }) => { const r = REACTIONS[k]!; return <svg aria-hidden="true" width="30" height="28" viewBox="0 0 12 11" shapeRendering="crispEdges"><path d={r.d} fill="#2A1248" transform="translate(.4 .4)" /><path d={r.d} fill={r.c} /></svg>; };
export function Reactions({ g, sound = false }: { g: G; sound?: boolean }) {
  return (
    <div className="reacts" role="group" aria-label={tr('Send a reaction')}>
      {REACTIONS.map((r, k) => <button key={r.label} type="button" className="px btn small plain sq rx" aria-label={tr(r.label)} onClick={() => g.react(k)}><ReactIcon k={k} /></button>)}
      {sound && <SoundButton g={g} />}
    </div>
  );
}

export const spinning = (g: G) => g.now < g.play.spinUntil;
/** Who has answered already, as signs above the avatars. */
export function WhoIsDone({ g, sides, has }: { g: G; sides: SideView[]; has: string[] }) {
  return <ul className="wst">{sides.map((s) => <li key={s.id}><DoneMark done={has.includes(s.id)} yes={tr('{name} answered', { name: s.name })} no={tr('Waiting for {name}', { name: s.name })} /><Avatars g={g} side={s} still /><span className="n">{s.name}</span></li>)}</ul>;
}

/** The lit side: hops around while "Who starts?" runs. */
export function litSide(g: G): string {
  const { sides, turn, spinUntil } = g.play, ids = sides.map((s) => s.id);
  return spinning(g) ? spinAt(ids, turn, spinMs(ids.length) - (spinUntil - g.now)) : turn;
}

export function Scores({ g }: { g: G }) {
  const lit = litSide(g);
  return (
    <ul className="scores">
      {g.play.sides.filter((s) => !g.phone || s.id === g.play.my).map((s) => (
        <li key={s.id} className={'px sco' + teamClass(s) + (s.id === g.play.my && !g.teams ? ' mine' : '') + (s.id === lit ? ' turn' : '')}>
          <Avatars g={g} side={s} /><span className="n">{labelOf(g, s)}</span><span className={numClass(s.score)}>{num(s.score)}</span>
        </li>
      ))}
    </ul>
  );
}

const wanted = (g: G) => { const w = g.play.want, col = w && g.play.cols[w.c]; return w && col ? tr('{name} for {p}', { name: col.name, p: col.tiles[w.r]?.p }) : ''; };
/** The line above the board. */
export function statusText(g: G): string {
  const { play } = g, mine = !!play.my && play.my === play.turn, turn = sideName(g, play.turn);
  const picked = (name: string) => (g.teams ? tr('{team} picked {tile}.', { team: name, tile: wanted(g) }) : tr('{name} picked {tile}.', { name, tile: wanted(g) }));
  if (play.phase !== 'board') return tr('The final question!');
  if (spinning(g)) return tr('Who starts?');
  if (!play.free) return tr('This board is done!');
  if (!play.turn) return play.isGameHost ? tr('Press "Who starts?" to choose who goes first.') : tr('{hostName} is about to choose who starts.', { hostName: hostName(g) });
  if (play.want) return play.isGameHost ? picked(turn) : mine ? (g.teams ? tr('Your team picked {tile}.', { tile: wanted(g) }) : tr('You picked {tile}.', { tile: wanted(g) })) : picked(turn);
  if (mine) return g.teams ? tr('Your team is up! Pick a tile.') : tr('Your turn! Pick a tile.');
  return g.teams ? tr('{team} are choosing a tile.', { team: turn }) : tr('{name} is choosing a tile.', { name: turn });
}
export const mayPick = (g: G) => !!g.play.my && g.play.my === g.play.turn && !g.play.want && !spinning(g) && g.play.phase === 'board' && !g.play.q;

export function BoardGrid({ g, onBack }: { g: G; onBack?: (key: string) => void }) {
  const { play } = g, host = play.isGameHost, anyExample = play.cols.some((c) => c.ex);
  return (
    <section className="px panel board"><div className="gridbox"><div className="qgrid">
      {play.cols.map((col, c) => (
        <section className="qcol" key={c}>
          <div className="px cat pf"><span>{col.name}</span></div>
          {col.ex ? <button type="button" className="px btn small plain exb" aria-label={tr('Example question for {name}', { name: col.name })} onClick={() => g.step({ type: 'open', at: 'ex', c, r: 0, n: play.n })}><span>{tr('Example')}</span>{col.ex === 'seen' && <span><Icon name="check" s={1.5} /></span>}</button>
            : anyExample && <span className="exg" />}
          <div className="tiles">
            {col.tiles.map((t, r) => {
              const back = host && t.state === 'used', open = t.state === 'open', want = play.want?.c === c && play.want.r === r;
              return (
                <button key={r} type="button" className={`px tile t${c % 6}` + (back ? ' used back' : !open ? ' used' : want ? ' want' : '')} disabled={!(back || (open && (host || mayPick(g))))}
                  aria-label={tr(back ? '{name}, {p} points, done, bring back' : open ? '{name}, {p} points' : '{name}, {p} points, done', { name: col.name, p: t.p })}
                  onClick={() => (back ? onBack?.(`${play.board}-${c}-${r}`) : host ? g.step({ type: 'open', at: 'tile', c, r, n: play.n }) : void g.act({ type: 'pick', c, r, n: play.n }))}>
                  <span className="p pf">{open || back ? t.p : ''}</span>
                  {back && <span className="bk"><Icon name="undo" /></span>}
                  {want && open && <span className="flag pf">{sideName(g, play.turn)}</span>}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div></div></section>
  );
}

export function BonusBanner({ bonus }: { bonus: string }) {
  const b = BONUS[bonus];
  return b ? <div className={'px bon b' + bonus}><strong className="pf">{tr(b[0])}</strong><span>{tr(b[1])}</span></div> : null;
}
