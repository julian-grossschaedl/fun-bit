'use client';
// The "write a question" window of the board maker.
import { t as tr } from '@/core/i18n/lang';
import { useEffect, useState, type ReactNode } from 'react';
import { mediaProblem, TYPES, type MediaKind } from '@/core/media/limits';
import { Dialog } from '@/core/ui/dialogs';
import type { IconName } from '@/core/ui/icon-data';
import { Icon } from '@/core/ui/pixels';
import { hexOf, hslOf } from '../quiz-file/color';
import { isLive, kindOf, LIMITS, needsTeams, problemOf, type FinalTile, type Kind, type Media, type Tile } from '../quiz-file/quiz';
import { ColorPicker } from './color-picker';

const LETTERS = 'ABCDEF';
export const KINDS: [Kind, string, IconName][] = [
  ['buzz', 'Buzzer', 'buzz'], ['first', 'Picker first', 'mic'], ['all', 'Everyone types', 'pencil'], ['mc', 'Multiple choice', 'list'], ['color', 'Color', 'drop'],
  ['pair', 'Team clue', 'people'], ['team', 'Every team types', 'bubble'], ['match', 'Word match', 'match'],
];
const HELP: Record<Kind, string> = {
  buzz: 'The first player to buzz gets to answer.',
  first: 'Everyone sees the question at once. Whoever picked the tile answers first. If that is wrong, the buzzers open for everyone else.',
  all: 'Every player types an answer. Only the game host sees them. In teams you see all answers of a team and mark the team once, right or wrong. In the final each team agrees on one answer.',
  mc: 'Every player picks one choice. The points are added automatically.',
  color: 'Every player mixes a color. The closest one gets the points automatically.',
  pair: 'One random player per team writes a clue. You check it, then show it to the rest of the team. They have to answer.',
  team: 'Each team shares one text field. Everyone on the team can type in it, and the team agrees on one answer.',
  match: 'Two players per team each write an answer, without seeing the other one. If both write the same word, the team gets the points.',
};
/** The short version for the cards. */
const SHORT: Record<Kind, string> = {
  buzz: 'First to buzz says it out loud', first: 'The picker answers, then the others buzz', all: 'Everyone writes, you mark', mc: 'Everyone picks A, B, C...', color: 'Mix a color, closest wins',
  pair: 'One writes a clue, the team guesses', team: 'One answer per team, typed together', match: 'Two write the same word',
};
const GROUPS: [string, Kind[]][] = [['Everyone', ['buzz', 'first', 'all', 'mc', 'color']], ['Only in teams', ['pair', 'team', 'match']]];
const MEDIA: [MediaKind, string, IconName][] = [['pic', 'Picture', 'picture'], ['snd', 'Sound', 'note'], ['vid', 'Video', 'film']];
const TIMES: [number | undefined, string][] = [[undefined, 'Default'], [0, 'No limit'], [15, '15'], [30, '30'], [60, '60']];

type Tab = 'question' | 'answer' | 'extras';

export function withKind(t: Tile, kind: Kind): Tile {
  const { first: _f, all: _a, mc: _m, color: _c, pair: _p, team: _t, match: _w, ...rest } = t;
  if (kind === 'buzz') return rest;
  const next: Tile = { ...rest, [kind]: true };
  if (kind === 'mc' && !next.opts) { next.opts = [t.a, '', '', '']; next.ok = 0; }
  if (kind === 'color' && !next.hex) { next.hsl = { h: 190, s: 70, l: 55 }; next.hex = hexOf(next.hsl); }
  return next;
}

const readFile = (f: File) => new Promise<string>((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(r.result as string);
  r.onerror = () => no(r.error);
  r.readAsDataURL(f);
});

function Field({ id, label, note, children }: { id: string; label: string; note?: string; children: ReactNode }) {
  return <div className="field"><label htmlFor={id}><span>{label}</span>{note && <span>{note}</span>}</label><span className="px inp">{children}</span></div>;
}

/** Adds one picture, sound or video, or shows the one that is there. */
function MediaPicker({ label, alt, media, onChange }: { label: string; alt: string; media?: Media; onChange: (m: Media | null) => void }) {
  const [error, setError] = useState('');
  const add = (k: MediaKind) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = ''; // so the same file can be picked again
    if (!f) return;
    const problem = mediaProblem(k, f.type, f.size);
    setError(problem && tr(problem));
    if (problem) return;
    try { onChange({ k, u: await readFile(f), n: f.name.slice(0, 80) }); } catch { setError(tr('This file could not be read.')); }
  };
  return (
    <>
      {media ? (
        <div className="px mcard">
          {media.k === 'pic' && <img className="mimg" src={media.u} alt={alt} />}
          {media.k === 'snd' && <audio controls src={media.u} />}
          {media.k === 'vid' && <video controls playsInline src={media.u} />}
          <span className="qn"><strong className="pf">{tr(MEDIA.find(([k]) => k === media.k)![1])}</strong><span>{media.n}</span></span>
          <button type="button" className="px btn small plain" onClick={() => onChange(null)}><span>{tr('Remove')}</span></button>
        </div>
      ) : (
        <div className="brow med" role="group" aria-label={label}>
          {MEDIA.map(([k, name, icon]) => <label key={k} className="px btn small plain"><input type="file" className="sr" accept={TYPES[k].join(',')} onChange={add(k)} /><span><Icon name={icon} /></span><span>{tr(name)}</span></label>)}
        </div>
      )}
      {error && <p className="err" role="alert"><Icon name="alert" /><span>{error}</span></p>}
    </>
  );
}

/** Shows the chosen answer type. "Change type" opens all of them as cards. */
function KindPicker({ kind, final, locked, onPick }: { kind: Kind; final: boolean; locked: boolean; onPick: (k: Kind) => void }) {
  const [open, setOpen] = useState(false), [, name, icon] = KINDS.find(([k]) => k === kind)!;
  if (!open) return (
    <div className="px mcard kcard">
      <Icon name={icon} s={3} />
      <span className="kt"><strong className="pf">{tr(name)}</strong><span>{tr(HELP[kind])}</span></span>
      {!locked && <button type="button" className="px btn small sky" onClick={() => setOpen(true)}><span>{tr('Change type')}</span></button>}
    </div>
  );
  return (
    <div role="group" aria-label={tr('How do people answer?')}>
      {GROUPS.filter(([, list]) => !final || list.includes('all')).map(([title, list]) => (
        <div className="kgroup" key={title}>
          {!final && <div className="lab"><span>{tr(title)}</span></div>}
          <div className="kcards">
            {KINDS.filter(([k]) => list.includes(k) && !(final && isLive(k))).map(([k, label, pic]) => (
              <button key={k} type="button" className={'px opt' + (k === kind ? ' mine' : '')} aria-label={tr(label)} aria-pressed={k === kind} onClick={() => { if (k !== kind) onPick(k); setOpen(false); }}>
                <Icon name={pic} s={3} /><span className="kt"><strong className="pf">{tr(label)}</strong><span>{tr(SHORT[k])}</span></span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function TileEditor({ tile: t, where, title, position, teams, onChange, onNext, onRemove, onClose, live }: {
  tile: Tile | FinalTile; where: 'tile' | 'example' | 'final'; title: string; position: string;
  /** Is the game set to teams? */
  teams: boolean;
  /** Gets a function, so a slow file upload never overwrites what was typed meanwhile. */
  onChange: (fn: (t: Tile) => Tile) => void;
  onNext?: () => void; onRemove?: () => void; onClose: () => void;
  /** During a game: changes are sent with "Save". `open` = players are on this question right now, so its type stays. */
  live?: { open: boolean; dirty: boolean; busy: boolean; error: string; onSave: () => void };
}) {
  const [tab, setTab] = useState<Tab>('question');
  const [hexText, setHexText] = useState<string | null>(null);
  const kind = kindOf(t), opts = t.opts ?? [], hints = t.hints ?? [], final = where === 'final';
  const set = (change: Partial<FinalTile>) => onChange((x) => ({ ...x, ...change }));
  const swap = (list: string[], at: number, value: string) => list.map((x, i) => (i === at ? value : x));

  const dropOption = (i: number) => onChange((x) => {
    const left = (x.opts ?? []).filter((_, j) => j !== i), ok = x.ok ?? 0;
    return { ...x, opts: left, ok: ok > i || ok >= left.length ? Math.max(0, ok - 1) : ok };
  });
  const typeHex = (raw: string) => {
    const v = raw.toUpperCase().replace(/[^#0-9A-F]/g, ''), full = v.startsWith('#') ? v : '#' + v;
    setHexText(v);
    if (/^#[0-9A-F]{6}$/.test(full)) set({ hex: full, hsl: hslOf(full) });
  };

  // With a mouse and keyboard you can type at once. On a phone the keyboard would cover half of the window.
  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return;
    document.getElementById(tab === 'question' ? (final ? 'cell-topic' : 'cell-q') : tab === 'answer' ? 'cell-a' : '')?.focus();
  }, [tab, final]);

  const problem = problemOf(t), extraCount = hints.filter((h) => h.trim()).length + (t.time === undefined ? 0 : 1);
  const tabs: [Tab, string, IconName, ReactNode][] = [
    ['question', tr('Question'), 'bubble', t.q.trim() && <Icon name="check" />],
    ['answer', tr('Answer'), KINDS.find(([k]) => k === kind)![2], t.q.trim() && (problem ? <Icon name="alert" /> : <Icon name="check" />)],
    ['extras', tr('Extras'), 'bulb', extraCount > 0 && `(${extraCount})`],
  ];

  return (
    <Dialog label={tr('Write a question')} panel="dlg" onClose={live?.dirty ? undefined : onClose}>
      <div className="dh">
        <div className="dt"><h2 className="pf">{title}</h2><p>{position}</p></div>
        {where === 'tile' && (
          <div className="step"><span className="stl">{tr('Points')}</span>
            <button type="button" className="px btn small plain sq" aria-label={tr('Fewer points')} onClick={() => onChange((x) => ({ ...x, p: Math.max(50, x.p - 50) }))}><span><Icon name="minus" /></span></button>
            <output className="pf wide">{t.p}</output>
            <button type="button" className="px btn small plain sq" aria-label={tr('More points')} onClick={() => onChange((x) => ({ ...x, p: Math.min(LIMITS.points, x.p + 50) }))}><span><Icon name="plus" /></span></button>
          </div>
        )}
      </div>
      <div className="stabs st3" role="group" aria-label={tr('Parts of the question')}>
        {tabs.map(([key, label, icon, mark]) => (
          <button key={key} type="button" className={'px btn small stab ' + (key === tab ? 'yellow' : 'plain')} aria-label={label} aria-pressed={key === tab} onClick={() => setTab(key)}><Icon name={icon} /><span>{label}</span>{mark && <span className="tmk">{mark}</span>}</button>
        ))}
      </div>
      <div className="dbody edb" key={tab}>
        {tab === 'question' && (
          <>
            {where === 'example' && <div className="px warn exn"><span>{tr('Use this to explain how the column works. In the game only you get a button for it. You can show it any time, or just ignore it.')}</span></div>}
            {final && <Field id="cell-topic" label={tr('Topic')} note={tr('Players see this before they bet')}><input id="cell-topic" type="text" maxLength={LIMITS.topic} placeholder={tr('Like Sharks or The 90s')} value={(t as FinalTile).topic} onChange={(e) => set({ topic: e.target.value })} /></Field>}
            <Field id="cell-q" label={tr('Question')}><textarea id="cell-q" rows={3} maxLength={LIMITS.question} placeholder={tr('What do you want to ask?')} value={t.q} onChange={(e) => set({ q: e.target.value })} /></Field>
            <div className="field">
              <div className="lab"><span>{tr('Picture, sound or video')}</span><span>{tr('Optional')}</span></div>
              <MediaPicker label={tr('Add media')} alt={tr('Picture for this question')} media={t.m} onChange={(m) => onChange(({ m: _, ...x }) => (m ? { ...x, m } : x))} />
            </div>
          </>
        )}
        {tab === 'answer' && (
          <>
            <KindPicker kind={kind} final={final} locked={!!live?.open} onPick={(k) => { setHexText(null); onChange((x) => withKind(x, k)); }} />
            {needsTeams(t) && !teams && <p className="pnote">{tr('This only works in teams. In a solo game this board is not eligible.')}</p>}
            {kind === 'pair' && <Field id="cell-w" label={tr('Task for the writer')} note={tr('Only the writers and the game host see this')}><input id="cell-w" type="text" maxLength={LIMITS.task} placeholder={tr('Like: Describe a pineapple in three words')} value={t.w ?? ''} onChange={(e) => set({ w: e.target.value })} /></Field>}
            {kind !== 'mc' && kind !== 'color' && kind !== 'match' && <Field id="cell-a" label={tr('Answer')} note={tr('Only the game host sees this')}><input id="cell-a" type="text" maxLength={LIMITS.answer} placeholder={tr('The right answer')} value={t.a} onChange={(e) => set({ a: e.target.value })} /></Field>}
            {kind === 'mc' && (
              <div className="field">
                <div className="lab"><span>{tr('Choices')}</span><span>{tr('Check the right one')}</span></div>
                <div className="olist">
                  {opts.map((v, i) => {
                    const k = LETTERS[i], ok = t.ok === i;
                    return (
                      <div className="orow" key={i}>
                        <button type="button" className={'px btn small sq ' + (ok ? 'mint' : 'plain')} aria-label={tr('Choice {k} is right', { k })} aria-pressed={ok} onClick={() => set({ ok: i })}><span className={ok ? undefined : 'pf'}>{ok ? <Icon name="check" /> : k}</span></button>
                        <span className="px inp"><input type="text" maxLength={LIMITS.option} aria-label={tr('Choice {k}', { k })} placeholder={tr('Choice {k}', { k })} value={v} onChange={(e) => set({ opts: swap(opts, i, e.target.value) })} /></span>
                        {opts.length > 2 && <button type="button" className="px btn small plain sq" aria-label={tr('Remove choice {k}', { k })} onClick={() => dropOption(i)}><span><Icon name="close" /></span></button>}
                      </div>
                    );
                  })}
                </div>
                {opts.length < LIMITS.options && <button type="button" className="px btn small plain addb" onClick={() => set({ opts: [...opts, ''] })}><span><Icon name="plus" /></span><span>{tr('Add a choice')}</span></button>}
              </div>
            )}
            {kind === 'color' && (
              <div className="field">
                <div className="lab"><label htmlFor="cell-hex">{tr('The right color')}</label><span>{tr('Closest wins')}</span></div>
                <ColorPicker value={t.hsl ?? hslOf(t.hex!)} onChange={(hsl) => { setHexText(null); set({ hsl, hex: hexOf(hsl) }); }} />
                <div className="hexr"><span className="px inp"><input id="cell-hex" type="text" maxLength={7} autoComplete="off" spellCheck={false} value={hexText ?? t.hex} onChange={(e) => typeHex(e.target.value)} onBlur={() => setHexText(null)} /></span><span>{tr('Or type a color code')}</span></div>
              </div>
            )}
            {problem && <p className="pnote" role="status">{tr(problem)}</p>}
            <div className="field">
              <div className="lab"><span>{tr('Show with the answer')}</span><span>{tr('Secret until you show the answer')}</span></div>
              <MediaPicker label={tr('Add media to the answer')} alt={tr('Picture for the answer')} media={t.am} onChange={(am) => onChange(({ am: _, ...x }) => (am ? { ...x, am } : x))} />
            </div>
          </>
        )}
        {tab === 'extras' && (
          <>
            <div className="field">
              <div className="lab"><span>{tr('Hints')}</span><span>{tr('You show them one by one')}</span></div>
              <div className="olist">
                {hints.map((v, i) => (
                  <div className="orow" key={i}>
                    <span className="hn pf">{i + 1}</span>
                    <span className="px inp"><input type="text" maxLength={LIMITS.hint} aria-label={tr('Hint {n}', { n: i + 1 })} placeholder={i ? tr('A bit easier...') : tr('Start with a tricky one')} value={v} onChange={(e) => set({ hints: swap(hints, i, e.target.value) })} /></span>
                    <button type="button" className="px btn small plain sq" aria-label={tr('Remove hint {n}', { n: i + 1 })} onClick={() => set({ hints: hints.filter((_, j) => j !== i) })}><span><Icon name="close" /></span></button>
                  </div>
                ))}
              </div>
              {hints.length < LIMITS.hints && <button type="button" className="px btn small plain addb" onClick={() => set({ hints: [...hints, ''] })}><span><Icon name="bulb" /></span><span>{hints.length ? tr('Add another hint') : tr('Add a hint')}</span></button>}
            </div>
            <div className="field">
              <div className="lab"><span>{tr('Time limit')}</span><span>{t.time === undefined ? tr('Uses the game settings') : t.time ? tr('Only for this question') : tr('No clock for this question')}</span></div>
              <div className="seg tseg" role="group" aria-label={tr('Time limit')}>
                {TIMES.map(([v, label]) => <button key={label} type="button" className={'px btn small ' + (t.time === v ? 'yellow' : 'plain')} aria-pressed={t.time === v} onClick={() => onChange(({ time: _, ...x }) => (v === undefined ? x : { ...x, time: v }))}><span>{tr(label)}</span></button>)}
              </div>
            </div>
          </>
        )}
      </div>
      {live?.error && <p className="err" role="alert"><Icon name="alert" /><span>{live.error}</span></p>}
      {live ? (
        <div className="df">
          <button type="button" className="px btn plain" onClick={onClose}><span>{tr('Cancel')}</span></button>
          <button type="button" className="px btn" disabled={live.busy || !live.dirty || !t.q.trim()} onClick={live.onSave}><span><Icon name="save" /></span><span>{live.busy ? tr('One moment...') : tr('Save')}</span></button>
        </div>
      ) : (
        <div className="df">
          {onRemove && <button type="button" className="px btn plain" onClick={onRemove}><span>{tr('Remove')}</span></button>}
          {(tab === 'question' || onNext) && <button type="button" className="px btn plain" onClick={onClose}><span>{tr('Done')}</span></button>}
          {tab === 'question' ? <button type="button" className="px btn" onClick={() => setTab('answer')}><span>{tr('Next: Answer')}</span></button>
            : onNext ? <button type="button" className="px btn" onClick={onNext}><span>{tr('Next tile')}</span></button>
            : <button type="button" className="px btn" onClick={onClose}><span>{tr('Done')}</span></button>}
        </div>
      )}
    </Dialog>
  );
}
