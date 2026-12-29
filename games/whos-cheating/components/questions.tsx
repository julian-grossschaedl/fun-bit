'use client';
// Where the host writes or pastes the questions, in the "Quiz" tab of the settings.
import { useEffect, useMemo, useRef } from 'react';
import type { RoomView } from '@/core/room/view';
import { Icon } from '@/core/ui/pixels';
import { EXAMPLES } from '../questions/examples';
import { MAX_TEXT, parseQuestions } from '../questions/parse';
import type { Questions } from './use-questions';

export function QuestionsPanel({ questions, view }: { questions: Questions; view: RoomView }) {
  const { text, edit, publish, say } = questions, file = useRef<HTMLInputElement>(null);
  const { questions: good, problems } = useMemo(() => parseQuestions(text), [text]), empty = !text.trim();
  // Do not wait for the last letters when the settings are closed.
  useEffect(() => () => void publish(), [publish]);
  const open = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_TEXT) return say('That file is too big. The limit is 200 KB.');
    edit(await f.text());
  };
  const elsewhere = empty && view.content.id === 'own';
  return (
    <div className="ckq">
      <div className="sl"><h3 className="pf">Your questions</h3><p>One per line: <b>Question | Answer</b>. They come in random order.</p></div>
      <span className="px inp"><textarea aria-label="Your questions" spellCheck={false} rows={9} maxLength={MAX_TEXT} value={text} placeholder={'How many hearts does an octopus have? | 3\nWhat is the capital of Australia? | Canberra'} onChange={(e) => edit(e.target.value)} /></span>
      <div className="brow">
        <button type="button" className="px btn small sky" onClick={() => file.current?.click()}><span><Icon name="folder" /></span><span>Open file</span></button>
        <button type="button" className="px btn small plain" onClick={() => edit(empty ? EXAMPLES : text.trimEnd() + '\n' + EXAMPLES)}><span><Icon name="plus" /></span><span>Add examples</span></button>
        <input ref={file} type="file" hidden accept=".txt,.csv,.json" onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ''; }} />
        <strong role="status">{elsewhere ? `This party uses ${view.content.questions} questions from another device.` : empty ? 'Empty: you play with 24 example questions.' : `${good.length} question${good.length === 1 ? '' : 's'} ready`}</strong>
      </div>
      {problems.length > 0 && <ul className="ckp" aria-label="Problems">{problems.slice(0, 20).map((p) => <li key={p}>{p}</li>)}{problems.length > 20 && <li>And {problems.length - 20} more.</li>}</ul>}
    </div>
  );
}
