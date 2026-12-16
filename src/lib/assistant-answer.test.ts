import { describe, it, expect } from 'vitest';
import {
  DOCUMENTS_HEADING,
  GENERAL_HEADING,
  splitAnswer,
} from './assistant-answer';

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
      {
        label: DOCUMENTS_HEADING,
        text: 'Fences may be 6 feet at most. [Source 1]',
      },
      {
        label: GENERAL_HEADING,
        text: 'Most associations ask for a permit first.',
      },
    ]);
  });

  it('takes the text after a heading on the same line', () => {
    expect(
      splitAnswer(
        'From the documents: the pool opens at 10. [Source 1]',
        false,
      ),
    ).toEqual([
      { label: DOCUMENTS_HEADING, text: 'the pool opens at 10. [Source 1]' },
    ]);
  });

  it('reads headings written in Markdown, in any case, with a parenthetical', () => {
    const text = [
      '**From the documents:**',
      'One.',
      '## general knowledge (not from the documents)',
      'Two.',
    ].join('\n');
    expect(splitAnswer(text, false)).toEqual([
      { label: DOCUMENTS_HEADING, text: 'One.' },
      { label: GENERAL_HEADING, text: 'Two.' },
    ]);
  });

  it('does not split on the words inside a sentence', () => {
    const text =
      'From the documents:\nGeneral knowledge says little here, and nothing from the documents: contradicts it.';
    expect(splitAnswer(text, false)).toEqual([
      {
        label: DOCUMENTS_HEADING,
        text: 'General knowledge says little here, and nothing from the documents: contradicts it.',
      },
    ]);
  });

  it('keeps text before the first heading as an unlabelled part', () => {
    expect(
      splitAnswer('Short answer.\nGeneral knowledge:\nMore.', false),
    ).toEqual([
      { label: null, text: 'Short answer.' },
      { label: GENERAL_HEADING, text: 'More.' },
    ]);
  });

  it('never labels an answer "From the documents" when no documents matched', () => {
    const text =
      'From the documents:\nNothing.\n\nGeneral knowledge:\nUsually a contractor.';
    expect(splitAnswer(text, true)).toEqual([
      { label: GENERAL_HEADING, text: 'Nothing.\n\nUsually a contractor.' },
    ]);
  });

  it('labels an unheaded answer general knowledge when no documents matched', () => {
    expect(splitAnswer('Usually a contractor.', true)).toEqual([
      { label: GENERAL_HEADING, text: 'Usually a contractor.' },
    ]);
  });

  it('merges two parts in a row with the same label', () => {
    expect(
      splitAnswer('General knowledge:\nOne.\nGeneral knowledge:\nTwo.', false),
    ).toEqual([{ label: GENERAL_HEADING, text: 'One.\n\nTwo.' }]);
  });

  it('drops a heading with nothing under it yet, as while an answer streams in', () => {
    expect(splitAnswer('From the documents:\n', false)).toEqual([]);
    expect(splitAnswer('', false)).toEqual([]);
  });
});
