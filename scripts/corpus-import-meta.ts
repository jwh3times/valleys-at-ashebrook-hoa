import path from 'node:path';
import {
  safeObjectName,
  contentTypeFor,
  type DocumentEntry,
} from './import-documents.ts';
import { parseD1Output } from './wrangler-d1.ts';

export interface ManifestEntry {
  relativePath: string;
  title: string;
  category: string;
  visibility: string;
  ragRelPath: string | null;
}

export function ragKeyFor(id: string): string {
  return `rag/${id}.md`;
}

/** Build a D1/R2 DocumentEntry for a manifest row + assigned uuid. sizeBytes is
 * filled by the importer after stat; default 0 keeps this pure/testable. */
export function toDocumentEntry(
  m: ManifestEntry,
  id: string,
  sizeBytes = 0,
): DocumentEntry {
  const filename = path.basename(m.relativePath);
  return {
    id,
    relativePath: m.relativePath,
    filename,
    title: m.title,
    category: m.category,
    visibility: m.visibility,
    r2Key: `documents/${id}/${safeObjectName(filename)}`,
    sizeBytes,
    contentType: contentTypeFor(filename),
  };
}

export const DOCUMENT_COUNT_QUERY = 'SELECT COUNT(*) AS n FROM documents';

/**
 * Refuse `--commit` without `--wipe` while `documents` has rows (#732, #702).
 * The import writes `INSERT OR REPLACE` under stable ids, so a plain re-run
 * would silently overwrite every board edit: titles, categories, tiers,
 * Document Dates and descriptions. A loaded library is replaced only on
 * purpose, with `--wipe`, which discards all of that (SETUP.md section 7).
 * Fails closed: a count it cannot read is a refusal, never a zero.
 */
export function requireWipeOverRows(
  run: (args: string[]) => string,
  wipe: boolean,
): string | null {
  if (wipe) return null;
  let output: string;
  try {
    output = run([
      'd1',
      'execute',
      'ashebrook-hoa',
      '--remote',
      '--json',
      '--command',
      DOCUMENT_COUNT_QUERY,
    ]);
  } catch (error) {
    const line = String(error instanceof Error ? error.message : error).split(
      '\n',
    )[0];
    return `Refusing --commit: could not count the documents already loaded: ${line}`;
  }
  const parsed = parseD1Output(output);
  const rows =
    parsed.kind === 'statements' && parsed.statements.length === 1
      ? ((parsed.statements[0].results ?? []) as { n?: unknown }[])
      : [];
  const count = rows[0]?.n;
  if (typeof count !== 'number' || !Number.isInteger(count))
    return `Refusing --commit: could not count the documents already loaded (${parsed.kind === 'statements' ? 'no count in the answer' : `${parsed.kind}: ${parsed.detail}`}).`;
  if (count === 0) return null;
  return `Refusing --commit: the library already holds ${count} documents. A plain --commit would overwrite every board edit under the same ids. Replace the library only on purpose, with --commit --wipe, which discards everything the board has written (titles, tiers, Document Dates, descriptions): see SETUP.md section 7.`;
}
