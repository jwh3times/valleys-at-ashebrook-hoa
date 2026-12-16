import { describe, it, expect } from 'vitest';
import { splitAnswer } from './assistant-answer';

describe('splitAnswer', () => {
  it('splits an answer into its documents and general-knowledge parts', () => {
    const text = [
      'From the documents:',
      'Fences may be 6 feet at most. [Source 1]',
      '',
      'General knowledge:',
      'Most associations ask for a permit first.',
    ].join('\n');
    expect(splitAnswer(text, false)).toEqual([
      { kind: 'documents', text: 'Fences may be 6 feet at most. [Source 1]' },
      { kind: 'general', text: 'Most associations ask for a permit first.' },
    ]);
  });

  it('takes the text after a heading on the same line', () => {
    expect(
      splitAnswer(
        'From the documents: the pool opens at 10. [Source 1]',
        false,
      ),
    ).toEqual([
      { kind: 'documents', text: 'the pool opens at 10. [Source 1]' },
    ]);
  });

  it('reads headings written in Markdown, in any case, with a parenthetical', () => {
    const text = [
      '**From the documents:**',
      'One. [Source 1]',
      '## general knowledge (not from the documents)',
      'Two.',
      '- From the documents: Three. [Source 2]',
      '*General knowledge:*',
      'Four.',
      '> **From the documents**: Five. [Source 3]',
      '1. General knowledge:',
      'Six.',
    ].join('\n');
    expect(splitAnswer(text, false)).toEqual([
      { kind: 'documents', text: 'One. [Source 1]' },
      { kind: 'general', text: 'Two.' },
      { kind: 'documents', text: 'Three. [Source 2]' },
      { kind: 'general', text: 'Four.' },
      { kind: 'documents', text: 'Five. [Source 3]' },
      { kind: 'general', text: 'Six.' },
    ]);
  });

  it('does not split on the words inside a sentence', () => {
    const text = [
      'From the documents:',
      'General knowledge says little here [Source 1], and nothing from the documents: contradicts it.',
      'From the documents, the fee is due monthly.',
    ].join('\n');
    expect(splitAnswer(text, false)).toEqual([
      { kind: 'documents', text: text.split('\n').slice(1).join('\n') },
    ]);
  });

  it('keeps text before the first heading as an unlabelled part', () => {
    expect(
      splitAnswer('Short answer.\nGeneral knowledge:\nMore.', false),
    ).toEqual([
      { kind: null, text: 'Short answer.' },
      { kind: 'general', text: 'More.' },
    ]);
  });

  it('leaves a documents part that cites no source unlabelled', () => {
    expect(
      splitAnswer('From the documents:\nUsually a contractor mows.', false),
    ).toEqual([{ kind: null, text: 'Usually a contractor mows.' }]);
  });

  it('never labels an answer "From the documents" when no documents matched', () => {
    const text =
      'From the documents:\nNothing. [Source 1]\n\nGeneral knowledge:\nUsually a contractor.';
    expect(splitAnswer(text, true)).toEqual([
      {
        kind: 'general',
        text: 'Nothing. [Source 1]\n\nUsually a contractor.',
      },
    ]);
  });

  it('labels an unheaded answer general knowledge when no documents matched', () => {
    expect(splitAnswer('Usually a contractor.', true)).toEqual([
      { kind: 'general', text: 'Usually a contractor.' },
    ]);
  });

  it('merges two parts in a row of the same kind', () => {
    expect(
      splitAnswer('General knowledge:\nOne.\nGeneral knowledge:\nTwo.', false),
    ).toEqual([{ kind: 'general', text: 'One.\n\nTwo.' }]);
  });

  it('drops a heading with nothing under it yet, as while an answer streams in', () => {
    expect(splitAnswer('From the documents:\n', false)).toEqual([]);
    expect(splitAnswer('', false)).toEqual([]);
  });

  it('splits a long answer of long lines quickly, as it does on every streamed token', () => {
    const line = `General knowledge${' '.repeat(5000)}x`;
    const text = Array.from({ length: 50 }, () => line).join('\n');
    const start = performance.now();
    const parts = splitAnswer(text, false);
    expect(performance.now() - start).toBeLessThan(200);
    expect(parts).toHaveLength(1);
    expect(parts[0].kind).toBeNull();
  });
});
