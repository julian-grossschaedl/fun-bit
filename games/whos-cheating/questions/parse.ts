// Turns pasted text or a file into questions. Never throws: bad lines are reported and skipped.
// The formats are described in README.md.

export type Question = { q: string; a: string };
export type Parsed = { questions: Question[]; problems: string[] };

export const MAX_QUESTIONS = 500;
export const MAX_QUESTION = 160;
export const MAX_ANSWER = 60;
export const MAX_TEXT = 200_000;

const clean = (v: unknown): string =>
  typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim() : '';

/** Compares answers without case, accents, punctuation or a leading article.. */
export const normalize = (text: string): string =>
  text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ß/g, 'ss').trim()
    .replace(/^(the|a|an|der|die|das|ein|eine)\s+/, '').replace(/[^\p{L}\p{N}]/gu, '');

export function parseQuestions(input: string): Parsed {
  const text = input.slice(0, MAX_TEXT).replace(/^\uFEFF/, '');
  const questions: Question[] = [];
  const problems: string[] = [];
  const seen = new Set<string>();
  if (input.length > MAX_TEXT) problems.push('The text is too long, the end was cut off.');

  const add = (rawQ: unknown, rawA: unknown, where: string) => {
    const q = clean(rawQ), a = clean(rawA), key = q.toLowerCase();
    if (!q || !a) problems.push(`${where}: needs a question and an answer.`);
    else if (q.length > MAX_QUESTION) problems.push(`${where}: question is longer than ${MAX_QUESTION} letters.`);
    else if (a.length > MAX_ANSWER) problems.push(`${where}: answer is longer than ${MAX_ANSWER} letters.`);
    else if (seen.has(key)) problems.push(`${where}: this question is already in the list.`);
    else if (questions.length >= MAX_QUESTIONS) problems.push(`${where}: only ${MAX_QUESTIONS} questions fit.`);
    else { seen.add(key); questions.push({ q, a }); }
  };

  if (/^\s*[[{]/.test(text)) {
    let data: any;
    try { data = JSON.parse(text); } catch { return { questions, problems: ['This looks like JSON, but it is broken.'] }; }
    const list = Array.isArray(data) ? data : data?.questions;
    if (!Array.isArray(list)) return { questions, problems: ['The JSON needs a list of questions.'] };
    list.forEach((x: any, i: number) => Array.isArray(x)
      ? add(x[0], x[1], `Entry ${i + 1}`)
      : add(x?.question ?? x?.q, x?.answer ?? x?.a, `Entry ${i + 1}`));
    return { questions, problems };
  }

  let open: { q: string; line: number } | null = null; // a "Q:" line that still waits for its "A:" line
  const dropOpen = () => { if (open) add(open.q, '', `Line ${open.line}`); open = null; };
  text.split(/\r\n|\r|\n/).forEach((raw, i) => {
    const line = raw.trim(), where = `Line ${i + 1}`;
    if (!line || line.startsWith('#')) return;
    const isQ = /^(?:q|f|question|frage)\s*:\s*(.*)$/i.exec(line);
    if (isQ) { dropOpen(); open = { q: isQ[1] ?? '', line: i + 1 }; return; }
    const isA = /^(?:a|answer|antwort)\s*:\s*(.*)$/i.exec(line);
    if (isA && open) { add((open as { q: string }).q, isA[1], where); open = null; return; }
    dropOpen();
    for (const mark of ['|', '\t', ';']) {
      const at = raw.indexOf(mark);
      if (at >= 0) return add(raw.slice(0, at), raw.slice(at + 1), where);
    }
    const byMark = /^(.+\?)\s+(.+)$/.exec(line);
    add(byMark ? byMark[1] : line, byMark ? byMark[2] : '', where);
  });
  dropOpen();
  return { questions, problems };
}
