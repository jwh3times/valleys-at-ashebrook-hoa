// The Document Assistant's answer, split into the labelled parts the Admin
// artboard draws (`AdminAssistant`, #754): "From the documents" and "General
// knowledge". The model is told to start each part with its heading on a line
// of its own (`src/server/ai/assistant.ts`); this reads those headings back out
// of the streamed text. Client-safe: no server imports.

export const DOCUMENTS_HEADING = 'From the documents';
export const GENERAL_HEADING = 'General knowledge';

export type AnswerPartLabel = typeof DOCUMENTS_HEADING | typeof GENERAL_HEADING;

export interface AnswerPart {
  /** `null` for text the model wrote before its first heading. */
  label: AnswerPartLabel | null;
  text: string;
}

// A heading line: optional Markdown heading marks or bold, the label, an
// optional parenthetical ("(not from the documents)"), then either the end of
// the line (the colon optional) or a colon and the part's first words. The
// words inside a sentence never match: a heading needs its colon or a line to
// itself.
const MARKS = String.raw`(?:\*\*|__)?`;
const LABEL = String.raw`(from the documents|general knowledge)(?:\s*\([^)]*\))?`;
const ALONE = new RegExp(
  String.raw`^\s*(?:#{1,6}\s*)?${MARKS}\s*${LABEL}\s*${MARKS}\s*:?\s*${MARKS}\s*$`,
  'i',
);
const LEADING = new RegExp(
  String.raw`^\s*(?:#{1,6}\s*)?${MARKS}\s*${LABEL}\s*${MARKS}\s*:\s*${MARKS}\s*(.+)$`,
  'i',
);

function labelOf(word: string): AnswerPartLabel {
  return word.toLowerCase() === DOCUMENTS_HEADING.toLowerCase()
    ? DOCUMENTS_HEADING
    : GENERAL_HEADING;
}

/**
 * The answer's parts in order, each with its heading's label, the heading
 * lines themselves removed. With no matching documents every part is general
 * knowledge, whatever the model wrote, so no answer ever claims the documents
 * when none were found. Parts with nothing in them yet (a heading that has only
 * just streamed in) are left out, and two parts in a row with the same label
 * are one.
 */
export function splitAnswer(text: string, noDocuments: boolean): AnswerPart[] {
  const raw: Array<{ label: AnswerPartLabel | null; lines: string[] }> = [
    { label: null, lines: [] },
  ];
  for (const line of text.split('\n')) {
    const alone = ALONE.exec(line);
    const leading = alone ? null : LEADING.exec(line);
    const heading = alone ?? leading;
    if (heading) {
      raw.push({
        label: labelOf(heading[1]),
        lines: leading ? [leading[2]] : [],
      });
    } else {
      raw[raw.length - 1].lines.push(line);
    }
  }

  const parts: AnswerPart[] = [];
  for (const r of raw) {
    const body = r.lines.join('\n').trim();
    if (!body) continue;
    const label = noDocuments ? GENERAL_HEADING : r.label;
    const last = parts[parts.length - 1];
    if (last && last.label === label) last.text = `${last.text}\n\n${body}`;
    else parts.push({ label, text: body });
  }
  return parts;
}
