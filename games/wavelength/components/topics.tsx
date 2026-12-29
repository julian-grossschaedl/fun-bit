'use client';
// Where the host writes their own topics, in the "Topics" tab of the settings.
import { useEffect, useMemo } from 'react';
import { lang, t, tn } from '@/core/i18n/lang';
import type { RoomView } from '@/core/room/view';
import { Icon } from '@/core/ui/pixels';
import type { OwnText } from '@/core/ui/use-own-text';
import { MAX_TOPICS_TEXT, parseTopics, TOPICS } from '../topics';
import './wave.css';

export function TopicsPanel({ own, view }: { own: OwnText; view: RoomView }) {
  const { text, edit, publish } = own, { topics, problems } = useMemo(() => parseTopics(text), [text]), empty = !text.trim();
  // Do not wait for the last letters when the settings are closed.
  useEffect(() => () => void publish(), [publish]);
  /** Adds the topics of the game that are not in the text yet. */
  const addOurs = () => {
    const have = new Set(topics.map((x) => x.en)), more = TOPICS.filter((x) => !have.has(x.en)).map((x) => x[lang()]);
    edit([text.trimEnd(), ...more].filter(Boolean).join('\n'));
  };
  return (
    <div className="wtp">
      <div className="sl"><h3 className="pf">{t('Your topics')}</h3><p>{t('One per line. They come in random order.')}</p></div>
      <span className="px inp"><textarea aria-label={t('Your topics')} rows={8} maxLength={MAX_TOPICS_TEXT} value={text} placeholder={t('Teacher at our school\nPlace in our town\nThing in my room')} onChange={(e) => edit(e.target.value)} /></span>
      <div className="brow">
        <button type="button" className="px btn small plain" onClick={addOurs}><span><Icon name="plus" /></span><span>{t('Add the built-in topics')}</span></button>
        <strong role="status">{empty && view.content.id === 'own-topics' ? t('This party uses {n} topics from another device.', { n: view.content.questions }) : empty ? t('Empty: you play with the {n} built-in topics.', { n: TOPICS.length }) : tn(topics.length, '{n} topic ready', '{n} topics ready')}</strong>
      </div>
      {problems.length > 0 && <ul className="wtx" aria-label={t('Problems')}>{problems.slice(0, 20).map((p) => <li key={p}>{t(p)}</li>)}{problems.length > 20 && <li>{t('And {n} more.', { n: problems.length - 20 })}</li>}</ul>}
    </div>
  );
}
