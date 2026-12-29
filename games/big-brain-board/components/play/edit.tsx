'use client';
// The game host changes questions while the game runs.
import { useState } from 'react';
import { changeQuestion, uploadMedia } from '@/core/realtime/client';
import { CloseButton, Dialog } from '@/core/ui/dialogs';
import { Icon } from '@/core/ui/pixels';
import { patchQuiz } from '../../quiz-file/library';
import { kindOf, newExample, newFinal, tileAt, withTile, written, type Tile, type Where } from '../../quiz-file/quiz';
import type { PlayView } from '../../view/view';
import { KINDS, TileEditor } from '../tile-editor';
import type { G } from './shared';

type Edit = NonNullable<PlayView['edit']>;
const KIND = Object.fromEntries(KINDS.map(([k, label, icon]) => [k, { label, icon }]));

/** The question that is open right now. */
export const openWhere = (play: PlayView): Where | null => {
  const { q, edit } = play;
  return q && edit ? { at: q.at, board: play.board, c: Math.max(0, q.c), r: Math.max(0, q.r) } : null;
};

/** All questions of this board as a list. */
export function EditList({ g, edit, onPick, onClose }: { g: G; edit: Edit; onPick: (w: Where) => void; onClose: () => void }) {
  const { play } = g, board = play.board;
  const row = (w: Where, t: Tile | null, label: string, note = '') => {
    const has = written(t ?? undefined), kind = KIND[t ? kindOf(t) : 'buzz']!;
    return (
      <li key={label}><button type="button" className={'px edr' + (note ? ' done' : '')} onClick={() => onPick(w)}>
        <strong className="pf">{label}</strong><span className="edq">{has ? t!.q : 'Empty'}</span>{note && <span className="edn">{note}</span>}{has && <Icon name={kind.icon} />}
      </button></li>
    );
  };
  return (
    <Dialog label="Edit questions" panel="dlg" onClose={onClose}>
      <div className="dh"><div className="dt"><h2 className="pf">Edit questions</h2><p>Only you can see this. Changes count at once.</p></div><CloseButton onClick={onClose} /></div>
      <div className="dbody edl">
        {edit.cols.map((col, c) => (
          <section key={c}><h3 className="pf">{play.cols[c]?.name}</h3>
            <ul>
              {col.ex && written(col.ex) && row({ at: 'ex', board, c, r: 0 }, col.ex, 'Example')}
              {col.tiles.map((t, r) => row({ at: 'tile', board, c, r }, t, String(t.p), play.cols[c]?.tiles[r]?.state === 'used' ? 'Played' : ''))}
            </ul>
          </section>
        ))}
        <section><h3 className="pf">Final question</h3><ul>{row({ at: 'fin', board, c: 0, r: 0 }, edit.last, 'Final')}</ul></section>
      </div>
    </Dialog>
  );
}

export function EditQuestion({ g, edit, where: w, onClose }: { g: G; edit: Edit; where: Where; onClose: () => void }) {
  const { play, view } = g, col = edit.cols[w.c];
  /** As it was when the window opened. */
  const [old] = useState<Tile>(() => (w.at === 'fin' ? edit.last ?? newFinal() : w.at === 'ex' ? col?.ex ?? newExample() : col!.tiles[w.r]!));
  const [t, setT] = useState(old), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const now = openWhere(play), open = !!now && now.at === w.at && (w.at === 'fin' || (now.c === w.c && (w.at === 'ex' || now.r === w.r)));

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const sent = { ...t };
      for (const key of ['m', 'am'] as const) {
        const m = t[key];
        if (!m?.u.startsWith('data:')) continue;
        const res = await uploadMedia(view.code, m.k, await (await fetch(m.u)).blob());
        if (!res.ok) return setError(res.error);
        sent[key] = { ...m, u: res.data.url };
      }
      const res = await changeQuestion(view.code, { ...w, tile: sent });
      if (!res.ok) return setError(res.error);
      // The quiz on this device gets the change too. It keeps its own copy of pictures and sounds that stayed the same.
      await patchQuiz(view.content.id, (quiz) => {
        const mine = tileAt(quiz, w), next = { ...t };
        for (const key of ['m', 'am'] as const) if (t[key] && t[key].u === old[key]?.u) { if (mine?.[key]) next[key] = mine[key]; else delete next[key]; }
        return withTile(quiz, w, next);
      }).catch(() => {});
      onClose();
    } catch {
      setError('That did not work. Try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <TileEditor tile={t} where={w.at === 'fin' ? 'final' : w.at === 'ex' ? 'example' : 'tile'} teams={g.teams}
      title={w.at === 'fin' ? 'Final question' : play.cols[w.c]?.name ?? ''}
      position={open ? 'Players are on this question right now' : w.at === 'fin' ? 'Comes after the last board' : w.at === 'ex' ? 'Example question, no points' : `Board ${w.board + 1}, row ${w.r + 1}`}
      onChange={(fn) => setT(fn)} onClose={onClose} live={{ open, dirty: t !== old, busy, error, onSave: () => void save() }} />
  );
}
