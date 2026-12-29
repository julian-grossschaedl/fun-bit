// The server speaks English. The few names it makes up itself are translated here, once for all screens.
import { t, type Lang } from '@/core/i18n/lang';
import { teamLabel } from '@/core/ui/team-name';
import { bigBrainBoard } from '../../info';
import type { PlayView } from '../../view/view';

/** Only names that were not written by a person: "Category 3", never "Animals". */
const auto = (name: string) => (/^(Category \d+|Final question|A surprise)$/.test(name) ? t(name) : name);

export function translated(play: PlayView, lang: Lang): PlayView {
  if (lang === 'en') return play;
  return {
    ...play,
    sides: play.sides.map((s) => (s.team === null ? s : { ...s, name: teamLabel(bigBrainBoard, s.name) })),
    cols: play.cols.map((c) => ({ ...c, name: auto(c.name) })),
    q: play.q && { ...play.q, cat: auto(play.q.cat) },
    bet: play.bet && { ...play.bet, topic: auto(play.bet.topic) },
  };
}
