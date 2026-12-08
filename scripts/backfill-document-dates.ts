// The one-off, reviewed Document Date backfill (#732, #702). Not part of
// `corpus:import`, which stays a first load or a deliberate clean replace.
//
//   npm run docs:backfill-dates                    propose: write the review list
//   npm run docs:backfill-dates -- --apply         dry run: build the SQL, write nothing
//   npm run docs:backfill-dates -- --apply --commit   write the reviewed dates
//
// Add `--local` to read and write the local D1 instead of production, to
// rehearse. The production write (`--commit` without `--local`) is
// confirmation-gated like every remote D1 write. It touches no R2, so it needs
// no write freeze, and it fills only documents with no date, so it never
// overwrites a date the board has entered. No descriptions are backfilled.
//
// The review list (`private/document-date-backfill.csv`) holds titles and tiers
// of board documents, so it lives under the gitignored `private/` and is kept
// out of the companion like the other import artifacts. The owner reviews it
// on the operator machine, with a board admin's sign-off if the owner is not
// one, before `--apply --commit`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import {
  buildApplySql,
  filenameDate,
  parseReviewCsv,
  proposeDate,
  toReviewCsv,
  twinDate,
  type ReviewRow,
} from './document-date-backfill.ts';
import type { ManifestEntry } from './corpus-import-meta.ts';
import { resolvePrivatePath } from './private-root.ts';
import { parseD1Output } from './wrangler-d1.ts';

const CORPUS = resolvePrivatePath(['rag_corpus']);
const MANIFEST = resolvePrivatePath(['rag_corpus', 'import-manifest.json']);
const ID_MAP = resolvePrivatePath(['rag_corpus', 'import-ids.json']);
const REVIEW = resolvePrivatePath(['document-date-backfill.csv']);
const SQL = resolvePrivatePath(['document-date-backfill.sql']);

const nodeRequire = createRequire(import.meta.url);
const wranglerBin = path.join(
  path.dirname(nodeRequire.resolve('wrangler/package.json')),
  'bin',
  'wrangler.js',
);
const runWrangler = (args: string[], json: boolean): string =>
  execFileSync(process.execPath, [wranglerBin, ...args], {
    encoding: 'utf8',
    stdio: json ? ['ignore', 'pipe', 'inherit'] : 'inherit',
  }) ?? '';

function loadJson<T>(p: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

interface DocumentRow {
  id: string;
  title: string;
  category: string;
  visibility: string;
  filename: string;
}

function undatedDocuments(target: string): DocumentRow[] {
  const output = runWrangler(
    [
      'd1',
      'execute',
      'ashebrook-hoa',
      target,
      '--json',
      '--command',
      'SELECT id, title, category, visibility, filename FROM documents WHERE document_date IS NULL ORDER BY category, title',
    ],
    true,
  );
  const parsed = parseD1Output(output);
  if (parsed.kind !== 'statements' || parsed.statements.length !== 1)
    throw new Error(
      `Could not read the documents (${parsed.kind === 'statements' ? `${parsed.statements.length} results` : `${parsed.kind}: ${parsed.detail}`}).`,
    );
  return (parsed.statements[0].results ?? []) as DocumentRow[];
}

function propose(target: string, force: boolean) {
  if (fs.existsSync(REVIEW) && !force) {
    console.error(
      `${REVIEW} already exists, and may hold the owner's review. Apply it with \`-- --apply\`, or move it aside (or pass --force) to propose again.`,
    );
    process.exit(1);
  }
  // relativePath -> id, as corpus:import assigned them; inverted to find the
  // twin a document was imported with. A document uploaded since has no twin
  // here and is proposed from its file name alone.
  const ids = loadJson<Record<string, string>>(ID_MAP, {});
  const manifest = loadJson<ManifestEntry[]>(MANIFEST, []);
  const ragById = new Map<string, string>();
  for (const m of manifest) {
    const id = ids[m.relativePath];
    if (id && m.ragRelPath) ragById.set(id, m.ragRelPath);
  }

  const rows: ReviewRow[] = undatedDocuments(target).map((d) => {
    const rag = ragById.get(d.id);
    const twinFile = rag ? path.join(CORPUS, rag) : null;
    const twin =
      twinFile && fs.existsSync(twinFile)
        ? twinDate(fs.readFileSync(twinFile, 'utf8'))
        : null;
    const file = filenameDate(d.filename);
    return {
      id: d.id,
      title: d.title,
      category: d.category,
      tier: d.visibility,
      filename: d.filename,
      twinDate: twin ?? '',
      filenameDate: file ?? '',
      ...proposeDate(twin, file),
    };
  });
  fs.writeFileSync(REVIEW, toReviewCsv(rows));
  const proposed = rows.filter((r) => r.proposedDate).length;
  const disagreements = rows.filter((r) => r.disagreement).length;
  console.log(
    `${rows.length} undated documents: ${proposed} proposed, ${disagreements} disagreements and ${rows.length - proposed - disagreements} with no date start blank.`,
  );
  console.log(
    `\nReview list: ${REVIEW}\nEdit proposed_date (blank writes nothing), then run with \`-- --apply\` to check it and \`-- --apply --commit\` to write it.`,
  );
}

function apply(target: string, commit: boolean) {
  if (!fs.existsSync(REVIEW)) {
    console.error(`No review list at ${REVIEW}. Propose one first.`);
    process.exit(1);
  }
  const { sql, count } = buildApplySql(
    parseReviewCsv(fs.readFileSync(REVIEW, 'utf8')),
  );
  if (count === 0) {
    console.log('The review list has no dates to write.');
    return;
  }
  fs.writeFileSync(SQL, sql);
  console.log(
    `${count} reviewed dates, each written only where the document has none. SQL -> ${SQL}.`,
  );
  if (!commit) {
    console.log('\nDry run. Re-run with `-- --apply --commit` to write them.');
    return;
  }
  runWrangler(['d1', 'execute', 'ashebrook-hoa', target, '--file', SQL], false);
  console.log(
    `\nDone. Run the proposal again to list what is still undated (move the reviewed list aside first).`,
  );
}

function main() {
  const args = process.argv.slice(2);
  const target = args.includes('--local') ? '--local' : '--remote';
  try {
    if (args.includes('--apply')) apply(target, args.includes('--commit'));
    else propose(target, args.includes('--force'));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1])
  main();
