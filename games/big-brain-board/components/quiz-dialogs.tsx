'use client';
// "Load a quiz" and everything about .json files.
import { useState } from 'react';
import type { Settings } from '@/core/game-contract';
import { copyText } from '@/core/ui/copy';
import { CloseButton, Dialog } from '@/core/ui/dialogs';
import { Icon } from '@/core/ui/pixels';
import { fromFile, infoOf, mapMedia, toFile, type Quiz, type Media } from '../quiz-file/quiz';
import type { Quizzes } from './use-quizzes';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const infoText = (q: Quiz) => { const i = infoOf(q); return `${plural(i.boards, 'board')}, ${plural(i.questions, 'question')}`; };

export type SavedFile = { name: string; text: string };

/** Packs quizzes into one text and starts the download. Example art becomes part of the file too. */
export async function makeFile(quizzes: Quiz[], name: string, settings?: Settings): Promise<SavedFile> {
  const art = new Map<string, string>();
  for (const q of quizzes) mapMedia(q, (m) => { if (m.u.startsWith('/')) art.set(m.u, ''); return m; });
  for (const url of art.keys()) {
    const blob = await (await fetch(url)).blob();
    art.set(url, await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.readAsDataURL(blob); }));
  }
  const pack = (m: Media): Media => ({ ...m, u: art.get(m.u) || m.u });
  const text = toFile(quizzes.map((q) => mapMedia(q, pack)), settings);
  const file = { name: (name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'Fun Bit quiz') + '.json', text };
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return file;
}

export function SavedFileDialog({ file, onClose }: { file: SavedFile; onClose: () => void }) {
  const [copied, setCopied] = useState(false), small = file.text.length <= 300_000;
  return (
    <Dialog label="Save to a file" panel="dlg fixd" onClose={onClose}>
      <div className="dh"><div className="dt"><h2 className="pf">Save to a file</h2></div><CloseButton onClick={onClose} /></div>
      <div className="dbody">
        <p className="fnote" role="status">{small ? 'If no download starts, copy the text below and keep it in a text file.' : 'Your download starts now. Keep this file somewhere safe.'}</p>
        <p className="fname pf">{file.name}</p>
        <p>It is a plain text file with every question, answer, picture, sound and video. Open it here again with &quot;Open a file&quot;.</p>
        {small && <><label className="sr" htmlFor="file-text">File text</label><span className="px inp"><textarea id="file-text" className="ftx" rows={6} readOnly value={file.text} /></span></>}
      </div>
      <div className="df">
        {small && <button type="button" className="px btn plain" onClick={async () => { await copyText(file.text); setCopied(true); }}><span>{copied ? 'Copied!' : 'Copy the text'}</span></button>}
        <button type="button" className="px btn" onClick={onClose}><span>Done</span></button>
      </div>
    </Dialog>
  );
}

function OpenFileDialog({ onText, onClose }: { onText: (text: string) => Promise<{ good: string } | { bad: string }>; onClose: () => void }) {
  const [paste, setPaste] = useState(''), [bad, setBad] = useState(''), [good, setGood] = useState('');
  const use = async (text: string) => { const r = await onText(text); setBad('bad' in r ? r.bad : ''); if ('good' in r) setGood(r.good); };
  return (
    <Dialog label={good ? 'File opened' : 'Open a file'} panel="dlg fixd" onClose={onClose}>
      <div className="dh"><div className="dt"><h2 className="pf">{good ? 'File opened' : 'Open a file'}</h2></div><CloseButton onClick={onClose} /></div>
      <div className="dbody">
        {good && <p className="fnote" role="status">{good}</p>}
        {bad && <p className="fnote bad" role="alert">{bad}</p>}
        {!good && (
          <>
            <p>Pick a file you saved from Fun Bit before.</p>
            <label className="px btn mint fpick">
              <input type="file" className="sr" accept=".json,.txt,application/json,text/plain" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) await use(await f.text()); }} />
              <span><Icon name="folder" /></span><span>Choose a file</span>
            </label>
            <div className="field"><label htmlFor="file-paste"><span>Or paste the text here</span></label><span className="px inp"><textarea id="file-paste" className="ftx" rows={4} value={paste} onChange={(e) => { setPaste(e.target.value); setBad(''); }} /></span></div>
          </>
        )}
      </div>
      <div className="df">
        {!good && <button type="button" className="px btn plain" disabled={!paste.trim()} onClick={() => use(paste)}><span>Open the text</span></button>}
        <button type="button" className="px btn" onClick={onClose}><span>Done</span></button>
      </div>
    </Dialog>
  );
}

export function LoadDialog({ quizzes, settings, onSettings, onPick, onClose }: {
  quizzes: Quizzes;
  /** Current game settings, saved together with "Save all to a file". */
  settings: Settings;
  onSettings: (s: Settings) => void;
  /** Runs after a quiz was opened. */
  onPick: (q: Quiz) => void;
  onClose: () => void;
}) {
  const [sure, setSure] = useState(''), [out, setOut] = useState<SavedFile | null>(null), [opening, setOpening] = useState(false);
  const { work, saved } = quizzes;
  const pick = (q: Quiz) => { quizzes.open(q); onPick(q); };
  const save = async (list: Quiz[], name: string, all?: Settings) => {
    try { setOut(await makeFile(list, name, all)); } catch { quizzes.say('The file could not be made. Try again.'); }
  };
  if (out) return <SavedFileDialog file={out} onClose={() => setOut(null)} />;
  if (opening) {
    return <OpenFileDialog onClose={() => setOpening(false)} onText={async (text) => {
      const file = fromFile(text), first = file?.quizzes[0];
      if (!file || !first) return { bad: 'That does not look like a Fun Bit file. Nothing was changed.' };
      await quizzes.add(file.quizzes);
      pick(first);
      onSettings(file.settings);
      const n = file.quizzes.length, name = `"${first.name || 'Untitled quiz'}" is open now.`;
      return { good: (n > 1 ? `${n} quizzes added. ` : '') + name + (file.lostMedia ? ` ${plural(file.lostMedia, 'file')} could not be used and stayed out.` : '') };
    }} />;
  }
  return (
    <Dialog label="Load a quiz" panel="dlg" onClose={onClose}>
      <div className="dh"><div className="dt"><h2 className="pf">Load a quiz</h2><p>Quizzes you have saved.</p></div><CloseButton onClick={onClose} /></div>
      <div className="dbody">
        {work?.dirty && <div className="px warn"><span>&quot;{work.quiz.name.trim() || 'Untitled quiz'}&quot; has changes you have not saved. Loading another quiz replaces them.</span><button type="button" className="px btn small mint" onClick={quizzes.save}><span>Save first</span></button></div>}
        <div className="fbar">
          <button type="button" className="px btn small mint" onClick={() => setOpening(true)}><span><Icon name="folder" /></span><span>Open a file</span></button>
          <button type="button" className="px btn small plain" disabled={!saved.length} onClick={() => { const { host: _, ...rest } = settings; void save(saved, 'Fun Bit quizzes', rest); }}><span><Icon name="save" /></span><span>Save all to a file</span></button>
        </div>
        <ul className="saved">
          {saved.map((q) => {
            const cols = Math.min(q.boards[0]!.cols, 5), really = sure === q.id;
            return (
              <li className="px sv" key={q.id}>
                <span className="qmini" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>{Array.from({ length: cols * 3 }, (_, i) => <i key={i} className={'t' + (i % cols)} />)}</span>
                <span className="qn"><strong className="pf">{q.name}</strong><span>{infoText(q)}{infoOf(q).teamBoards.length > 0 && ', needs teams'}</span></span>
                <button type="button" className={'px btn small ' + (really ? 'red' : 'plain sq')} aria-label={(really ? 'Really delete ' : 'Delete ') + q.name} onClick={() => { if (really) void quizzes.remove(q.id); setSure(really ? '' : q.id); }}><span>{really ? 'Delete?' : <Icon name="trash" />}</span></button>
                <button type="button" className="px btn small plain sq" aria-label={`Save ${q.name} to a file`} onClick={() => save([q], q.name)}><span><Icon name="save" /></span></button>
                <button type="button" className="px btn small sky" aria-label={'Load ' + q.name} onClick={() => { pick(q); onClose(); }}><span>Load</span></button>
              </li>
            );
          })}
        </ul>
        {!saved.length && <p className="none">Nothing saved yet. Make a quiz and press Save.</p>}
      </div>
    </Dialog>
  );
}
