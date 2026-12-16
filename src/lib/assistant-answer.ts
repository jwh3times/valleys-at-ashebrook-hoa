// The Document Assistant's answer, split into the labelled parts the Admin
// artboard draws (`AdminAssistant`, #754): "From the documents" and "General
// knowledge". The model is told to start each part with its heading on a line
// of its own (`src/server/ai/assistant.ts`); this reads those headings back out
// of the streamed text. Client-safe: no server imports.

export const DOCUMENTS_HEADING = 'From the documents';
export const GENERAL_HEADING = 'General knowledge';

/** Where a part's text comes from; `null` for text under no heading. */
export type AnswerPartKind = 'documents' | 'general';

export const ANSWER_PART_LABELS: Record<AnswerPartKind, string> = {
  documents: DOCUMENTS_HEADING,
  general: GENERAL_HEADING,
};

export interface AnswerPart {
  kind: AnswerPartKind | null;
  text: string;
}

// One Markdown prefix a model may put before a heading: heading marks, a
// quote, or a list bullet or number.
const PREFIX = /^(?:#{1,6}|>|[-*+]|\d{1,3}[.)])\s*/;
// The heading itself, on a line already trimmed and stripped of its prefix:
// optional bold or italic marks, the label, an optional parenthetical ("(not
// from the documents)"), the colon, then either nothing or the part's first
// words. Every quantifier but the parenthetical's and the tail's is bounded, so
// no line, however long, makes it backtrack.
const HEADING =
  /^[*_]{0,2}(from the documents|general knowledge)(?: ?\([^)]*\))?[*_]{0,2} ?(:?)[*_]{0,2}(.*)$/i;
// A citation, as the prompt asks the documents part to carry for every point.
const CITATION = /\[Source \d+\]/;

/** The heading a line opens with, and any words after it on that line; null
 * for an ordinary line. The words inside a sentence are never a heading: a
 * heading has its line to itself, or a colon after it. */
function headingOf(
  line: string,
): { kind: AnswerPartKind; rest: string } | null {
  const match = HEADING.exec(line.trim().replace(PREFIX, ''));
  if (!match) return null;
  const [, label, colon, tail] = match;
  const rest = tail.trim();
  if (rest !== '' && colon === '') return null;
  return {
    kind:
      label.toLowerCase() === DOCUMENTS_HEADING.toLowerCase()
        ? 'documents'
        : 'general',
    rest,
  };
}

/**
 * The answer's parts in order, each with the kind its heading names, the
 * heading lines themselves removed. Two guards keep a label from claiming the
 * documents for text that may not come from them: with no matching documents
 * every part is general knowledge, whatever the model wrote, and a documents
 * part that cites no `[Source N]` goes unlabelled. Parts with nothing in them
 * yet (a heading that has only just streamed in) are left out, and two parts in
 * a row of the same kind are one.
 */
export function splitAnswer(text: string, noDocuments: boolean): AnswerPart[] {
  const pending: Array<{ kind: AnswerPartKind | null; lines: string[] }> = [
    { kind: null, lines: [] },
  ];
  for (const line of text.split('\n')) {
    const heading = headingOf(line);
    if (heading) {
      pending.push({
        kind: heading.kind,
        lines: heading.rest ? [heading.rest] : [],
      });
    } else {
      pending[pending.length - 1].lines.push(line);
    }
  }

  const parts: AnswerPart[] = [];
  for (const part of pending) {
    const body = part.lines.join('\n').trim();
    if (!body) continue;
    let kind = part.kind;
    if (noDocuments) kind = 'general';
    else if (kind === 'documents' && !CITATION.test(body)) kind = null;
    const last = parts[parts.length - 1];
    if (last && last.kind === kind) last.text = `${last.text}\n\n${body}`;
    else parts.push({ kind, text: body });
  }
  return parts;
}
