'use client';
// Where the host writes or pastes the questions, in the "Quiz" tab of the settings.
import { lang, rich, t, tn } from '@/core/i18n/lang';
import { useEffect, useMemo, useRef } from 'react';
import type { RoomView } from '@/core/room/view';
import { Icon } from '@/core/ui/pixels';
import { EXAMPLES, EXAMPLES_DE } from '../questions/examples';
import { MAX_TEXT, parseQuestions } from '../questions/parse';
import type { OwnText } from '@/core/ui/use-own-text';

export function QuestionsPanel({ questions, view }: { questions: OwnText; view: RoomView }) {
  const { text, edit, publish, say } = questions, file = useRef<HTMLInputElement>(null);
  const { questions: good, problems } = useMemo(() => parseQuestions(text), [text]), empty = !text.trim(), examples = lang() === 'de' ? EXAMPLES_DE : EXAMPLES;
  // Do not wait for the last letters when the settings are closed.
  useEffect(() => () => void publish(), [publish]);
  const open = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_TEXT) return say(t('That file is too big. The limit is 200 KB.'));
    edit(await f.text());
  };
  const elsewhere = empty && view.content.id === 'own';
  return (
    <div className="ckq">
      <div className="sl"><h3 className="pf">{t('Your questions')}</h3><p>{rich('One per line: {format}. They come in random order.', { format: <b>{t('Question | Answer')}</b> })}</p></div>
      <span className="px inp"><textarea aria-label={t('Your questions')} spellCheck={false} rows={9} maxLength={MAX_TEXT} value={text} placeholder={t('How many hearts does an octopus have? | 3\nWhat is the capital of Australia? | Canberra')} onChange={(e) => edit(e.target.value)} /></span>
      <div className="brow">
        <button type="button" className="px btn small sky" onClick={() => file.current?.click()}><span><Icon name="folder" /></span><span>{t('Open file')}</span></button>
        <button type="button" className="px btn small plain" onClick={() => edit(empty ? examples : text.trimEnd() + '\n' + examples)}><span><Icon name="plus" /></span><span>{t('Add examples')}</span></button>
        <input ref={file} type="file" hidden accept=".txt,.csv,.json" onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ''; }} />
        <strong role="status">{elsewhere ? t('This party uses {n} questions from another device.', { n: view.content.questions }) : empty ? t('Empty: you play with 24 example questions.') : tn(good.length, '{n} question ready', '{n} questions ready')}</strong>
      </div>
      {problems.length > 0 && <ul className="ckp" aria-label={t('Problems')}>{problems.slice(0, 20).map((p) => <li key={p}>{t(p)}</li>)}{problems.length > 20 && <li>{t('And {n} more.', { n: problems.length - 20 })}</li>}</ul>}
    </div>
  );
}
