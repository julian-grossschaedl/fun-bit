import { expect, it } from 'vitest';
import { EXAMPLES } from './examples';
import { normalize, parseQuestions } from './parse';

const one = [{ q: 'How many?', a: '3' }];
it('reads every format', () => {
  for (const text of ['How many? | 3', 'How many?\t3', 'How many?;3', 'How many? 3', 'Q: How many?\nA: 3', 'Frage: How many?\r\nAntwort: 3',
    '\uFEFFHow many? | 3', '[{"question":"How many?","answer":3}]', '[["How many?","3"]]', '{"questions":[{"q":"How many?","a":"3"}]}']) {
    expect(parseQuestions(text), text).toEqual({ questions: one, problems: [] });
  }
});
it('ignores comments, and | wins over ;', () => expect(parseQuestions('# hi\n\nA; B or C? | B').questions).toEqual([{ q: 'A; B or C?', a: 'B' }]));
it('skips bad lines and says which', () => {
  const p = parseQuestions(`No answer here\nHow many? | 3\nhow MANY? | 4\nQ: open\n${'x'.repeat(161)} | 1\nOk? | ${'y'.repeat(61)}`);
  expect(p.questions).toEqual(one);
  expect(p.problems).toHaveLength(5);
  expect(p.problems[0]).toMatch(/^Line 1:/);
});
it('survives nonsense', () => { for (const text of ['[1,', '{}', '[null, 5, {"q":{}}]', '']) expect(parseQuestions(text).questions).toEqual([]); });
it('has 24 clean examples', () => { const p = parseQuestions(EXAMPLES); expect([p.questions.length, p.problems.length]).toEqual([24, 0]); });
it('compares answers loosely', () => { expect(normalize(' The Café! ')).toBe(normalize('cafe')); expect(normalize('3')).not.toBe(normalize('4')); });
