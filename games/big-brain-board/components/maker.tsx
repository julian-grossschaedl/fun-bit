'use client';
// The board maker. Everything stays on this device until the host goes back to the lobby.
import { lang, t as tr } from '@/core/i18n/lang';
import { useState } from 'react';
import type { Settings } from '@/core/game-contract';
import { useDrag } from '@/core/ui/drag';
import { Icon } from '@/core/ui/pixels';
import type { IconName } from '@/core/ui/icon-data';
import { fit, hintsOf, infoOf, kindOf, LIMITS, newBoard, newExample, newFinal, problemOf, swapTiles, tilesOf, written, type Board, type Quiz, type Tile } from '../quiz-file/quiz';
import { LoadDialog, makeFile, SavedFileDialog, type SavedFile } from './quiz-dialogs';
import { KINDS, TileEditor, withKind } from './tile-editor';
import type { Quizzes } from './use-quizzes';

type Cell = { at: 'final' } | { at: 'example'; c: number } | { at: 'tile'; c: number; r: number };
const KIND_TEXT = Object.fromEntries(KINDS.map(([k, label, icon]) => [k, { label, icon }])) as Record<string, { label: string; icon: IconName }>;
const MEDIA_ICON = { pic: 'picture', snd: 'note', vid: 'film' } as const;

export function Maker({ quizzes, quiz, dirty, teams, settings, onTeams, onSettings, onLobby, onUse }: {
  quizzes: Quizzes; quiz: Quiz; dirty: boolean; teams: boolean; settings: Settings;
  onTeams: () => void; onSettings: (s: Settings) => void; onLobby: () => void; onUse: () => void;
}) {
  const [tab, setTab] = useState(0), [cell, setCell] = useState<Cell | null>(null), [sure, setSure] = useState(false);
  const [loading, setLoading] = useState(false), [file, setFile] = useState<SavedFile | null>(null);
  const bi = Math.min(tab, quiz.boards.length - 1), board = quiz.boards[bi]!, cats = board.cats.slice(0, board.cols);
  const done = tilesOf(board).filter(written).length, total = board.cols * board.rows;
  const catName = (c: number) => board.cats[c]!.name || (tr('Category {n}', { n: c + 1 }));

  const editBoard = (fn: (b: Board) => Board) => { setSure(false); quizzes.edit((q) => ({ ...q, boards: q.boards.map((b, i) => (i === bi ? fit(fn(b)) : b)) })); };
  const editCat = (c: number, fn: (x: Board['cats'][number]) => Board['cats'][number]) => editBoard((b) => ({ ...b, cats: b.cats.map((x, i) => (i === c ? fn(x) : x)) }));
  // Places are called "column:row". Only the same column fits.
  const grab = useDrag<{ c: number; r: number }>('maker', (t, to) => to.startsWith(t.c + ':') && to !== `${t.c}:${t.r}`, (t, to) => editBoard((b) => swapTiles(b, t.c, t.r, Number(to.split(':')[1]))));
  const editTile = (at: Cell, fn: (t: Tile) => Tile) => {
    if (at.at === 'final') return quizzes.edit((q) => { const last = q.last ?? newFinal(); return { ...q, last: { topic: last.topic, ...fn(last) } }; });
    if (at.at === 'example') return editCat(at.c, (x) => ({ ...x, ex: fn(x.ex ?? newExample()) }));
    editCat(at.c, (x) => ({ ...x, cells: x.cells.map((t, i) => (i === at.r ? fn(t) : t)) }));
  };
  const size = (label: string, key: 'cols' | 'rows') => (
    <div className="step"><span className="stl">{tr(label)}</span>
      <button type="button" className="px btn small plain sq" aria-label={tr('Fewer ' + label.toLowerCase())} disabled={board[key] <= 1} onClick={() => editBoard((b) => ({ ...b, [key]: b[key] - 1 }))}><span><Icon name="minus" /></span></button>
      <output className="pf">{board[key]}</output>
      <button type="button" className="px btn small plain sq" aria-label={tr('More ' + label.toLowerCase())} disabled={board[key] >= LIMITS.size} onClick={() => editBoard((b) => ({ ...b, [key]: b[key] + 1 }))}><span><Icon name="plus" /></span></button>
    </div>
  );
  const dropBoard = () => {
    if (!sure) return setSure(true);
    quizzes.edit((q) => ({ ...q, boards: q.boards.filter((_, i) => i !== bi) }));
    setTab(Math.max(0, bi - 1));
    setSure(false);
  };
  const next = (at: Cell) => {
    if (at.at === 'final') return;
    const r = at.at === 'tile' ? at.r + 1 : 0;
    const to = r < board.rows ? { at: 'tile' as const, c: at.c, r } : { at: 'tile' as const, c: (at.c + 1) % board.cols, r: 0 };
    // An untouched tile starts with the same answer type, so several questions of one type are quick to write.
    if (at.at === 'tile') {
      const kind = kindOf(board.cats[at.c]!.cells[at.r]!), t = board.cats[to.c]!.cells[to.r]!;
      if (kindOf(t) === 'buzz' && kind !== 'buzz' && !written(t) && !t.a && !t.m && !t.am && !t.hints?.length) editTile(to, (x) => withKind(x, kind));
    }
    setCell(to);
  };
  const toFile = async () => {
    const name = quiz.name.trim() || tr('Untitled quiz');
    try { setFile(await makeFile([{ ...quiz, name }], name)); } catch { quizzes.say(tr('The file could not be made. Try again.')); }
  };

  return (
    <>
      <main className="maker">
        <header className="mh">
          <button type="button" className="px btn small plain" disabled={quizzes.busy} onClick={onLobby}><span><Icon name="back" /></span><span>{tr('Lobby')}</span></button>
          <label className="px inp qname"><span className="sr">{tr('Quiz name')}</span><input type="text" maxLength={LIMITS.quizName} placeholder={tr('Name your quiz')} value={quiz.name} onChange={(e) => { const name = e.target.value; quizzes.edit((q) => ({ ...q, name })); }} /></label>
          <span className={'state' + (dirty ? ' todo' : '')} role="status">{!dirty && <Icon name="check" />}<span>{dirty ? tr('Not saved') : tr('Saved')}</span></span>
          <div className="ma">
            <button type="button" className="px btn small sky" onClick={() => setLoading(true)}><span><Icon name="folder" /></span><span>{tr('Load')}</span></button>
            <button type="button" className="px btn small mint" onClick={quizzes.save}><span><Icon name="save" /></span><span>{tr('Save')}</span></button>
            <button type="button" className="px btn small plain" onClick={toFile}><span><Icon name="export" /></span><span>{tr('To file')}</span></button>
          </div>
        </header>
        <section className="px panel mp">
          <div className="mt">
            <div className="tabs" role="group" aria-label={tr('Boards')}>
              {quiz.boards.map((_, i) => <button key={i} type="button" className={'px btn small ' + (i === bi ? 'yellow' : 'plain')} aria-pressed={i === bi} onClick={() => { setTab(i); setSure(false); }}><span>{tr('Board {n}', { n: i + 1 })}</span></button>)}
              {quiz.boards.length < LIMITS.boards && <button type="button" className="px btn small plain" onClick={() => { quizzes.edit((q) => ({ ...q, boards: [...q.boards, newBoard()] })); setTab(quiz.boards.length); }}><span><Icon name="plus" /></span><span>{tr('Add board')}</span></button>}
              <button type="button" className={'px btn small ' + (written(quiz.last) ? 'mint' : 'plain')} onClick={() => setCell({ at: 'final' })}><span><Icon name="trophy" /></span><span>{written(quiz.last) ? tr('Final question') : tr('Add final question')}</span></button>
            </div>
            <div className="dims">
              {size('Columns', 'cols')}{size('Rows', 'rows')}
              {quiz.boards.length > 1 && <button type="button" className={'px btn small ' + (sure ? 'red' : 'plain sq')} aria-label={tr('Remove this board')} onClick={dropBoard}><span>{sure ? tr('Remove?') : <Icon name="trash" />}</span></button>}
            </div>
          </div>
          {!teams && infoOf(quiz).teamBoards.includes(bi + 1) && <div className="px warn elig" role="status"><span>{tr('Board {n} is not eligible for a solo game, because it has team questions.', { n: bi + 1 })}</span><button type="button" className="px btn small mint" onClick={onTeams}><span>{tr('Play in teams')}</span></button></div>}
          <div className="gridbox"><div className="qgrid">
            {cats.map((cat, c) => {
              const hasEx = written(cat.ex);
              return (
                <section className="qcol" key={c}>
                  <label className="px cat"><span className="sr">{tr('Category {n}', { n: c + 1 })}</span><input type="text" maxLength={LIMITS.catName} placeholder={tr('Category {n}', { n: c + 1 })} value={cat.name} onChange={(e) => { const name = e.target.value; editCat(c, (x) => ({ ...x, name })); }} /></label>
                  <button type="button" className={'px btn small exb ' + (hasEx ? 'sky' : 'plain')} aria-label={tr('Example question for {name}', { name: catName(c) })} onClick={() => setCell({ at: 'example', c })}><span>{hasEx ? <Icon name="check" /> : <Icon name="plus" s={1.5} />}</span><span>{hasEx ? tr('Example') : tr('Add example')}</span></button>
                  <div className="tiles">
                    {cat.cells.slice(0, board.rows).map((t, r) => {
                      const has = written(t), problem = problemOf(t), kind = KIND_TEXT[kindOf(t)]!;
                      return (
                        <button key={r} type="button" data-drop={`${c}:${r}`} onPointerDown={(e) => grab(e, { c, r })} className={`px tile drag t${c % 6}${has ? '' : ' blank'}`} title={problem ? tr(problem) : undefined} aria-label={tr('{name}, {p} points, {kind}', { name: catName(c), p: t.p, kind: has ? (lang() === 'en' ? kind.label.toLowerCase() : tr(kind.label)) : tr('empty') })} onClick={() => setCell({ at: 'tile', c, r })}>
                          <span className="p pf">{t.p}</span><span className="qs">{has ? t.q : tr('Empty')}</span>
                          {!has && <span className="add"><Icon name="plus" s={1.5} /></span>}
                          <span className="mk">{has && <>{problem && <span className="bad"><Icon name="alert" /></span>}<Icon name={kind.icon} />{hintsOf(t).length > 0 && <Icon name="bulb" />}{(t.m ?? t.am) && <Icon name={MEDIA_ICON[(t.m ?? t.am)!.k]} />}</>}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div></div>
          <div className="mf">
            <span>{tr('{done} of {total} tiles written.', { done, total })}{done < total && ' ' + tr('Empty tiles stay out of the game.')} {tr('Drag a tile onto another one in its column to swap the questions.')}</span>
            <span className="leg">{KINDS.map(([k, label, icon]) => <LegendItem key={k} icon={icon} label={tr(label)} />)}<LegendItem icon="bulb" label={tr('Hints')} /><LegendItem icon="alert" label={tr('Not finished')} /></span>
            <button type="button" className="px btn" disabled={quizzes.busy} onClick={onUse}><span>{quizzes.busy ? tr('One moment...') : tr('Use this quiz')}</span></button>
          </div>
        </section>
      </main>

      {cell && (
        <TileEditor key={JSON.stringify(cell)} where={cell.at} teams={teams} onClose={() => setCell(null)} onChange={(fn) => editTile(cell, fn)}
          tile={cell.at === 'final' ? quiz.last ?? newFinal() : cell.at === 'example' ? board.cats[cell.c]!.ex ?? newExample() : board.cats[cell.c]!.cells[cell.r]!}
          title={cell.at === 'final' ? tr('Final question') : catName(cell.c)}
          position={cell.at === 'final' ? tr('Comes after the last board') : cell.at === 'example' ? tr('Example question, no points') : (tr('Board {n}, column {c}, row {r}', { n: bi + 1, c: cell.c + 1, r: cell.r + 1 }))}
          onNext={cell.at === 'final' ? undefined : () => next(cell)}
          onRemove={cell.at === 'example' && board.cats[cell.c]!.ex ? () => { editCat(cell.c, ({ ex: _, ...x }) => x); setCell(null); } : undefined} />
      )}
      {loading && <LoadDialog quizzes={quizzes} settings={settings} onSettings={onSettings} onPick={() => { setTab(0); setSure(false); }} onClose={() => setLoading(false)} />}
      {file && <SavedFileDialog file={file} onClose={() => setFile(null)} />}
    </>
  );
}

const LegendItem = ({ icon, label }: { icon: IconName; label: string }) => <><Icon name={icon} /><span>{label}</span></>;
