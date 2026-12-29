'use client';
// Final bet, winner screen, "Fix points", "Bring this question back" and moving players.
import { useState } from 'react';
import { CloseButton, Dialog } from '@/core/ui/dialogs';
import { Avatar, Icon } from '@/core/ui/pixels';
import { bigBrainBoard } from '../../info';
import type { PlayView, SideView } from '../../view/view';
import { Avatars, canReact, hostName, labelOf, num, numClass, playerOf, Reactions, setting, sideName, teamClass, WhoIsDone, type G } from './shared';

type Bet = NonNullable<PlayView['bet']>;

export function BetList({ g, bet, tv = false }: { g: G; bet: Bet; tv?: boolean }) {
  if (!tv) return g.phone ? null : <WhoIsDone g={g} sides={g.play.sides} has={bet.has} />;
  return (
    <ul className={'judge tvj'}>
      {g.play.sides.map((s) => {
        const has = bet.has.includes(s.id);
        return <li key={s.id} className={'px jd' + (has ? ' r' : '')}><Avatars g={g} side={s} /><span className="jn"><strong>{labelOf(g, s)}</strong><span className="sub">{has ? 'Bet is in' : 'Still thinking...'}</span></span>{has && <span className="oi"><Icon name="check" s={3} /></span>}</li>;
      })}
    </ul>
  );
}

function BetForm({ g, bet, start, onSent }: { g: G; bet: Bet; start: number | null; onSent: () => void }) {
  const { max } = bet, have = g.play.sides.find((s) => s.id === g.play.my)?.score ?? 0;
  const [raw, setRaw] = useState(start ?? Math.round(max / 100) * 50), v = Math.max(0, Math.min(max, raw));
  const presets: [string, number][] = [['Nothing', 0], ['Half', Math.round(max / 20) * 10], [max > have ? 'Max' : 'All in!', max]];
  const lose = setting(g.view, 'below') ? have - v : Math.max(Math.min(0, have), have - v);
  return (
    <div className="px betb">
      <strong className="pf bq">{g.teams ? 'How much does your team bet?' : 'How much do you bet?'}</strong>
      <p>{g.teams ? 'Your team has' : 'You have'} {num(have)} points. You can bet up to {max}.</p>
      <div className="bnum">
        <button type="button" className="px btn plain sq" aria-label="Bet 50 less" disabled={v <= 0} onClick={() => setRaw(v - 50)}><span><Icon name="minus" /></span></button>
        <output className="pf">{v}</output>
        <button type="button" className="px btn plain sq" aria-label="Bet 50 more" disabled={v >= max} onClick={() => setRaw(v + 50)}><span><Icon name="plus" /></span></button>
      </div>
      <label className="pkl"><span className="sr">Your bet</span><input type="range" min={0} max={max} step={10} value={v} style={{ background: `linear-gradient(90deg,#FFD23F ${max ? (v / max) * 100 : 0}%,#fff 0)` }} onChange={(e) => setRaw(+e.target.value)} /></label>
      <div className="bpre">{presets.map(([label, x]) => <button key={label} type="button" className={'px btn small ' + (v === x ? 'yellow' : 'plain')} aria-pressed={v === x} onClick={() => setRaw(x)}><span>{label}</span></button>)}</div>
      <div className="bout"><span>If you are right: <b>{num(have + v)}</b></span><span>If you are wrong: <b>{num(lose)}</b></span></div>
      <button type="button" className="px btn blk" onClick={async () => { if (await g.act({ type: 'bet', amount: v })) onSent(); }}><span><Icon name="check" /></span><span>Place my bet</span></button>
    </div>
  );
}

export function BetScreen({ g, bet }: { g: G; bet: Bet }) {
  const host = g.play.isGameHost, n = bet.has.length, all = g.play.sides.length;
  /** The bet I am changing. The old one stays valid until the new one is placed. */
  const [redo, setRedo] = useState<number | null>(null);
  return (
    <Dialog label="Final question, place your bet" className="qover" panel="dlg ask betd">
      <div className="qtop"><span className="px chip pts pf bchip"><Icon name="trophy" /><span>Final question</span></span></div>
      <div className="qbody">
        <div className="topic"><span>The topic is</span><p className="asking pf">{bet.topic}</p></div>
        {g.play.my && (bet.mine === null || redo !== null) && <BetForm g={g} bet={bet} start={redo} onSent={() => setRedo(null)} />}
        {bet.mine !== null && redo === null && (
          <>
            <div className="px ans"><span>Only {g.teams ? 'your team' : 'you'} can see this</span><strong className="pf">{g.teams ? 'Your team bet' : 'You bet'} {bet.mine}.</strong></div>
            <button type="button" className="px btn small plain reo" onClick={() => setRedo(bet.mine)}><span>Change my bet</span></button>
          </>
        )}
        <p className="say2 pf" role="status">{n} of {all} have bet.{host ? (n < all ? ' Anyone without a bet plays for 0.' : ' Lock the bets when you are ready.') : n < all ? '' : ` ${hostName(g)} is about to show the question.`}</p>
        <BetList g={g} bet={bet} />
      </div>
      {host && <div className="df"><button type="button" className="px btn plain" onClick={() => g.step({ type: 'skip' })}><span>Skip it</span></button><button type="button" className="px btn" onClick={() => g.step({ type: 'bets' })}><span>Lock the bets</span></button></div>}
    </Dialog>
  );
}

const CONFETTI = Array.from({ length: 36 }, (_, i) => ({ left: `${(i * 37) % 100}%`, background: ['#FFD23F', '#FF7AB5', '#4FE3B4', '#7DD3FF', '#FF8A3D'][i % 5], animationDelay: `${2.6 + ((i * 13) % 20) / 10}s`, width: 8 + (i % 3) * 4, height: 8 + (i % 2) * 6 }));

export function WinnerBody({ g }: { g: G }) {
  const { sides, my, awards } = g.play, rank = sides.slice().sort((a, b) => b.score - a.score), first = rank[0];
  const place = (s: SideView) => rank.findIndex((x) => x.score === s.score) + 1, tie = rank.filter((s) => s.score === first?.score).length > 1;
  return (
    <>
      <div className="conf" aria-hidden="true">{CONFETTI.map((st, i) => <i key={i} style={st} />)}</div>
      <h2 className="pf wint">{!first ? '' : tie ? "It's a tie!" : first.id === my ? (g.teams ? 'Your team wins!' : 'You win!') : `${first.name} ${g.teams ? 'win' : 'wins'}!`}</h2>
      <div className="pods">
        {[1, 0, 2].flatMap((i) => { const s = rank[i]; return s ? [<div key={s.id} className={'pod p' + (i + 1)}><Avatars g={g} side={s} /><strong className="pn">{labelOf(g, s)}</strong><div className={'px podb h' + place(s)}><span className="pf pp1">{place(s)}</span><span className={numClass(s.score)}>{num(s.score)}</span></div></div>] : []; })}
      </div>
      {rank.length > 3 && <ol className="rank rest">{rank.slice(3).map((s) => <li key={s.id} className={'px sco' + teamClass(s)}><span className="pf pos">{place(s)}</span><Avatars g={g} side={s} /><span className="n">{labelOf(g, s)}</span><span className={numClass(s.score)}>{num(s.score)}</span></li>)}</ol>}
      {awards.length > 0 && <ul className="prizes">{awards.map((a) => { const s = sides.find((x) => x.id === a.side); return s && <li key={a.title} className="px prize"><Avatars g={g} side={s} /><span className="pzt"><strong className="pf">{a.title}</strong><span>{s.name}: {a.note}</span></span></li>; })}</ul>}
    </>
  );
}

export function WinnerScreen({ g }: { g: G }) {
  const host = g.play.isGameHost, boss = host || g.view.me === g.view.hostId;
  return (
    <Dialog label="Final scores" panel="dlg fin win">
      <div className="wbody"><WinnerBody g={g} />{canReact(g) && <Reactions g={g} sound />}</div>
      {boss && (
        <div className="df">
          {host && <button type="button" className="px btn plain" onClick={() => g.step({ type: 'again' })}><span>Play again</span></button>}
          <button type="button" className="px btn" onClick={() => g.send({ type: 'backToLobby' })}><span>Back to lobby</span></button>
        </div>
      )}
    </Dialog>
  );
}

function FixRow({ g, s }: { g: G; s: SideView }) {
  const [text, setText] = useState<string | null>(null);
  const by = (d: number) => { setText(null); void g.act({ type: 'fix', side: s.id, by: d, id: String(Math.random()) }); };
  const save = () => { const n = text === null ? NaN : parseInt(text, 10); if (!Number.isNaN(n) && n !== s.score) void g.act({ type: 'fix', side: s.id, to: n, id: '' }); setText(null); };
  return (
    <li className={'px jd' + teamClass(s)}>
      <Avatars g={g} side={s} /><span className="jn"><strong>{labelOf(g, s)}</strong></span>
      <button type="button" className="px btn small plain" aria-label={'Take 50 from ' + s.name} onClick={() => by(-50)}><span>−50</span></button>
      <span className="px inp fxi"><input type="text" inputMode="numeric" maxLength={6} aria-label={'Score of ' + s.name} value={text ?? String(s.score)} onBlur={save} onKeyDown={(e) => { if (e.key === 'Enter') save(); }}
        onChange={(e) => setText(e.target.value.replace(/\u2212/g, '-').replace(/(?!^-)[^0-9]/g, ''))} /></span>
      <button type="button" className="px btn small plain" aria-label={'Give 50 to ' + s.name} onClick={() => by(50)}><span>+50</span></button>
    </li>
  );
}

export function FixDialog({ g, onMove, onClose }: { g: G; onMove: () => void; onClose: () => void }) {
  return (
    <Dialog label="Fix points" panel="dlg fixd" onClose={onClose}>
      <div className="dh"><div className="dt"><h2 className="pf">Fix points</h2><p>Tap minus or plus, or type the right score.</p></div><CloseButton onClick={onClose} /></div>
      <ul className="judge">{g.play.sides.map((s) => <FixRow key={s.id} g={g} s={s} />)}</ul>
      <div className="df">{g.teams && <button type="button" className="px btn sky" onClick={onMove}><span><Icon name="shuffle" /></span><span>Move players</span></button>}<button type="button" className="px btn" onClick={onClose}><span>Done</span></button></div>
    </Dialog>
  );
}

export function BackDialog({ g, at, onClose }: { g: G; at: string; onClose: () => void }) {
  const used = g.play.used?.[at], [, c, r] = at.split('-').map(Number), col = g.play.cols[c!];
  if (!used || !col) return null;
  const rows = Object.entries(used.points).filter(([id]) => g.play.sides.some((s) => s.id === id)), bring = (undo: boolean) => { void g.act({ type: 'back', key: at, undo }); onClose(); };
  return (
    <Dialog label="Bring a question back" panel="dlg fixd" onClose={onClose}>
      <div className="dt"><h2 className="pf">Bring this question back?</h2><p>{col.name} for {col.tiles[r!]?.p} goes back on the board.</p></div>
      <p className="backq pf">{used.text}</p>
      {rows.length > 0 && <ul className="blist">{rows.map(([id, d]) => <li key={id}><span>{sideName(g, id)}</span><strong className={numClass(d)}>{d > 0 ? '+' : ''}{num(d)}</strong></li>)}</ul>}
      <div className="bbtn">
        <button type="button" className="px btn" onClick={() => bring(true)}><span><Icon name="undo" /></span><span>{rows.length ? 'Bring back, undo points' : 'Bring back'}</span></button>
        {rows.length > 0 && <button type="button" className="px btn plain" onClick={() => bring(false)}><span>Bring back, keep points</span></button>}
        <button type="button" className="px btn plain" onClick={onClose}><span>Cancel</span></button>
      </div>
    </Dialog>
  );
}

export function MovePlayers({ g, onClose }: { g: G; onClose: () => void }) {
  const teams = bigBrainBoard.teamNames.slice(0, Number(setting(g.view, 'teams')));
  return (
    <Dialog label="Move players" panel="dlg fixd" onClose={onClose}>
      <div className="dh"><div className="dt"><h2 className="pf">Move players</h2><p>Points stay with the team. Only the player moves.</p></div><CloseButton onClick={onClose} /></div>
      <div className="dbody"><ul className="mvl">
        {g.play.sides.flatMap((s) => s.members.map((id) => ({ s, p: playerOf(g, id) }))).map(({ s, p }) => p && (
          <li className="mv" key={p.id}>
            <div className="mvn"><Avatar look={p.look} /><strong>{p.name}</strong></div>
            <div className="mvt" role="group" aria-label={p.name}>
              {teams.map((name, i) => { const on = i === s.team; return <button key={name} type="button" className={'px btn small' + (on ? ' tm' + i : ' plain')} aria-pressed={on} disabled={!on && s.members.length < 2} onClick={() => void g.act({ type: 'move', player: p.id, team: i })}>{on && <span><Icon name="check" /></span>}<span>{name}</span></button>; })}
            </div>
          </li>
        ))}
      </ul></div>
      <div className="df"><button type="button" className="px btn" onClick={onClose}><span>Done</span></button></div>
    </Dialog>
  );
}
