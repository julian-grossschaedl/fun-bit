'use client';
// Final bet, winner screen, "Fix points", "Bring this question back" and moving players.
import { teamNames } from '@/core/room/room';
import { teamLabel } from '@/core/ui/team-name';
import { t } from '@/core/i18n/lang';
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
        return <li key={s.id} className={'px jd' + (has ? ' r' : '')}><Avatars g={g} side={s} /><span className="jn"><strong>{labelOf(g, s)}</strong><span className="sub">{has ? t('Bet is in') : t('Still thinking...')}</span></span>{has && <span className="oi"><Icon name="check" s={3} /></span>}</li>;
      })}
    </ul>
  );
}

function BetForm({ g, bet, start, onSent }: { g: G; bet: Bet; start: number | null; onSent: () => void }) {
  const { max } = bet, have = g.play.sides.find((s) => s.id === g.play.my)?.score ?? 0;
  const [raw, setRaw] = useState(start ?? Math.round(max / 100) * 50), v = Math.max(0, Math.min(max, raw));
  const presets: [string, number][] = [[t('Nothing'), 0], [t('Half'), Math.round(max / 20) * 10], [max > have ? t('Max') : t('All in!'), max]];
  const lose = setting(g.view, 'below') ? have - v : Math.max(Math.min(0, have), have - v);
  return (
    <div className="px betb">
      <strong className="pf bq">{g.teams ? t('How much does your team bet?') : t('How much do you bet?')}</strong>
      <p>{g.teams ? t('Your team has {n} points. You can bet up to {max}.', { n: num(have), max }) : t('You have {n} points. You can bet up to {max}.', { n: num(have), max })}</p>
      <div className="bnum">
        <button type="button" className="px btn plain sq" aria-label={t('Bet 50 less')} disabled={v <= 0} onClick={() => setRaw(v - 50)}><span><Icon name="minus" /></span></button>
        <output className="pf">{v}</output>
        <button type="button" className="px btn plain sq" aria-label={t('Bet 50 more')} disabled={v >= max} onClick={() => setRaw(v + 50)}><span><Icon name="plus" /></span></button>
      </div>
      <label className="pkl"><span className="sr">{t('Your bet')}</span><input type="range" min={0} max={max} step={10} value={v} style={{ background: `linear-gradient(90deg,#FFD23F ${max ? (v / max) * 100 : 0}%,#fff 0)` }} onChange={(e) => setRaw(+e.target.value)} /></label>
      <div className="bpre">{presets.map(([label, x]) => <button key={label} type="button" className={'px btn small ' + (v === x ? 'yellow' : 'plain')} aria-pressed={v === x} onClick={() => setRaw(x)}><span>{label}</span></button>)}</div>
      <div className="bout"><span>{t('If you are right:')} <b>{num(have + v)}</b></span><span>{t('If you are wrong:')} <b>{num(lose)}</b></span></div>
      <button type="button" className="px btn blk" onClick={async () => { if (await g.act({ type: 'bet', amount: v })) onSent(); }}><span><Icon name="check" /></span><span>{t('Place my bet')}</span></button>
    </div>
  );
}

export function BetScreen({ g, bet }: { g: G; bet: Bet }) {
  const host = g.play.isGameHost, n = bet.has.length, all = g.play.sides.length;
  /** The bet I am changing. The old one stays valid until the new one is placed. */
  const [redo, setRedo] = useState<number | null>(null);
  return (
    <Dialog label={t('Final question, place your bet')} className="qover" panel="dlg ask betd">
      <div className="qtop"><span className="px chip pts pf bchip"><Icon name="trophy" /><span>{t('Final question')}</span></span></div>
      <div className="qbody">
        <div className="topic"><span>{t('The topic is')}</span><p className="asking pf">{bet.topic}</p></div>
        {g.play.my && (bet.mine === null || redo !== null) && <BetForm g={g} bet={bet} start={redo} onSent={() => setRedo(null)} />}
        {bet.mine !== null && redo === null && (
          <>
            <div className="px ans"><span>{g.teams ? t('Only your team can see this') : t('Only you can see this')}</span><strong className="pf">{g.teams ? t('Your team bet {n}.', { n: bet.mine }) : t('You bet {n}.', { n: bet.mine })}</strong></div>
            <button type="button" className="px btn small plain reo" onClick={() => setRedo(bet.mine)}><span>{t('Change my bet')}</span></button>
          </>
        )}
        <p className="say2 pf" role="status">{t('{n} of {all} have bet.', { n, all })}{host ? ' ' + (n < all ? t('Anyone without a bet plays for 0.') : t('Lock the bets when you are ready.')) : n < all ? '' : ' ' + t('{boss} is about to show the question.', { boss: hostName(g) })}</p>
        <BetList g={g} bet={bet} />
      </div>
      {host && <div className="df"><button type="button" className="px btn plain" onClick={() => g.step({ type: 'skip' })}><span>{t('Skip it')}</span></button><button type="button" className="px btn" onClick={() => g.step({ type: 'bets' })}><span>{t('Lock the bets')}</span></button></div>}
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
      <h2 className="pf wint">{!first ? '' : tie ? t("It's a tie!") : first.id === my ? (g.teams ? t('Your team wins!') : t('You win!')) : g.teams ? t('{team} win!', { team: first.name }) : t('{name} wins!', { name: first.name })}</h2>
      <div className="pods">
        {[1, 0, 2].flatMap((i) => { const s = rank[i]; return s ? [<div key={s.id} className={'pod p' + (i + 1)}><Avatars g={g} side={s} /><strong className="pn">{labelOf(g, s)}</strong><div className={'px podb h' + place(s)}><span className="pf pp1">{place(s)}</span><span className={numClass(s.score)}>{num(s.score)}</span></div></div>] : []; })}
      </div>
      {rank.length > 3 && <ol className="rank rest">{rank.slice(3).map((s) => <li key={s.id} className={'px sco' + teamClass(s)}><span className="pf pos">{place(s)}</span><Avatars g={g} side={s} /><span className="n">{labelOf(g, s)}</span><span className={numClass(s.score)}>{num(s.score)}</span></li>)}</ol>}
      {awards.length > 0 && <ul className="prizes">{awards.map((a) => { const s = sides.find((x) => x.id === a.side); return s && <li key={a.title} className="px prize"><Avatars g={g} side={s} /><span className="pzt"><strong className="pf">{t(a.title)}</strong><span>{s.name}: {t(a.note)}</span></span></li>; })}</ul>}
    </>
  );
}

export function WinnerScreen({ g }: { g: G }) {
  const host = g.play.isGameHost, boss = host || g.view.me === g.view.hostId;
  return (
    <Dialog label={t('Final scores')} panel="dlg fin win">
      <div className="wbody"><WinnerBody g={g} />{canReact(g) && <Reactions g={g} sound />}</div>
      {boss && (
        <div className="df">
          {host && <button type="button" className="px btn plain" onClick={() => g.step({ type: 'again' })}><span>{t('Play again')}</span></button>}
          <button type="button" className="px btn" onClick={() => g.send({ type: 'backToLobby' })}><span>{t('Back to lobby')}</span></button>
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
      <button type="button" className="px btn small plain" aria-label={t('Take 50 from {name}', { name: s.name })} onClick={() => by(-50)}><span>−50</span></button>
      <span className="px inp fxi"><input type="text" inputMode="numeric" maxLength={6} aria-label={t('Score of {name}', { name: s.name })} value={text ?? String(s.score)} onBlur={save} onKeyDown={(e) => { if (e.key === 'Enter') save(); }}
        onChange={(e) => setText(e.target.value.replace(/\u2212/g, '-').replace(/(?!^-)[^0-9]/g, ''))} /></span>
      <button type="button" className="px btn small plain" aria-label={t('Give 50 to {name}', { name: s.name })} onClick={() => by(50)}><span>+50</span></button>
    </li>
  );
}

export function FixDialog({ g, onMove, onClose }: { g: G; onMove: () => void; onClose: () => void }) {
  return (
    <Dialog label={t('Fix points')} panel="dlg fixd" onClose={onClose}>
      <div className="dh"><div className="dt"><h2 className="pf">{t('Fix points')}</h2><p>{t('Tap minus or plus, or type the right score.')}</p></div><CloseButton onClick={onClose} /></div>
      <ul className="judge">{g.play.sides.map((s) => <FixRow key={s.id} g={g} s={s} />)}</ul>
      <div className="df">{g.teams && <button type="button" className="px btn sky" onClick={onMove}><span><Icon name="shuffle" /></span><span>{t('Move players')}</span></button>}<button type="button" className="px btn" onClick={onClose}><span>{t('Done')}</span></button></div>
    </Dialog>
  );
}

export function BackDialog({ g, at, onClose }: { g: G; at: string; onClose: () => void }) {
  const used = g.play.used?.[at], [, c, r] = at.split('-').map(Number), col = g.play.cols[c!];
  if (!used || !col) return null;
  const rows = Object.entries(used.points).filter(([id]) => g.play.sides.some((s) => s.id === id)), bring = (undo: boolean) => { void g.act({ type: 'back', key: at, undo }); onClose(); };
  return (
    <Dialog label={t('Bring a question back')} panel="dlg fixd" onClose={onClose}>
      <div className="dt"><h2 className="pf">{t('Bring this question back?')}</h2><p>{t('{name} for {p} goes back on the board.', { name: col.name, p: col.tiles[r!]?.p })}</p></div>
      <p className="backq pf">{used.text}</p>
      {rows.length > 0 && <ul className="blist">{rows.map(([id, d]) => <li key={id}><span>{sideName(g, id)}</span><strong className={numClass(d)}>{d > 0 ? '+' : ''}{num(d)}</strong></li>)}</ul>}
      <div className="bbtn">
        <button type="button" className="px btn" onClick={() => bring(true)}><span><Icon name="undo" /></span><span>{rows.length ? t('Bring back, undo points') : t('Bring back')}</span></button>
        {rows.length > 0 && <button type="button" className="px btn plain" onClick={() => bring(false)}><span>{t('Bring back, keep points')}</span></button>}
        <button type="button" className="px btn plain" onClick={onClose}><span>{t('Cancel')}</span></button>
      </div>
    </Dialog>
  );
}

export function MovePlayers({ g, onClose }: { g: G; onClose: () => void }) {
  const teams = teamNames(g.view, bigBrainBoard).slice(0, Number(setting(g.view, 'teams')));
  return (
    <Dialog label={t('Move players')} panel="dlg fixd" onClose={onClose}>
      <div className="dh"><div className="dt"><h2 className="pf">{t('Move players')}</h2><p>{t('Points stay with the team. Only the player moves.')}</p></div><CloseButton onClick={onClose} /></div>
      <div className="dbody"><ul className="mvl">
        {g.play.sides.flatMap((s) => s.members.map((id) => ({ s, p: playerOf(g, id) }))).map(({ s, p }) => p && (
          <li className="mv" key={p.id}>
            <div className="mvn"><Avatar look={p.look} /><strong>{p.name}</strong></div>
            <div className="mvt" role="group" aria-label={p.name}>
              {teams.map((name, i) => { const on = i === s.team; return <button key={i} type="button" className={'px btn small' + (on ? ' tm' + i : ' plain')} aria-pressed={on} disabled={!on && s.members.length < 2} onClick={() => void g.act({ type: 'move', player: p.id, team: i })}>{on && <span><Icon name="check" /></span>}<span>{teamLabel(bigBrainBoard, name)}</span></button>; })}
            </div>
          </li>
        ))}
      </ul></div>
      <div className="df"><button type="button" className="px btn" onClick={onClose}><span>{t('Done')}</span></button></div>
    </Dialog>
  );
}
