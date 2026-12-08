import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { buildInsertSql, type DocumentEntry } from './import-documents.ts';
import {
  toDocumentEntry,
  ragKeyFor,
  requireWipeOverRows,
  type ManifestEntry,
} from './corpus-import-meta.ts';
import { resolvePrivatePath } from './private-root.ts';
import { requireWriteFreeze } from './wrangler-d1.ts';

const HOA = resolvePrivatePath(['HOA_files']);
const CORPUS = resolvePrivatePath(['rag_corpus']);
const MANIFEST = resolvePrivatePath(['rag_corpus', 'import-manifest.json']);
const ID_MAP = resolvePrivatePath(['rag_corpus', 'import-ids.json']); // relativePath -> uuid (stable re-runs)
const UPLOADED = resolvePrivatePath(['rag_corpus', 'import-uploaded.json']); // resume: keys already put
const SQL = resolvePrivatePath(['corpus-import.sql']);

const nodeRequire = createRequire(import.meta.url);
const wranglerBin = path.join(
  path.dirname(nodeRequire.resolve('wrangler/package.json')),
  'bin',
  'wrangler.js',
);
const runWrangler = (args: string[]) =>
  execFileSync(process.execPath, [wranglerBin, ...args], { stdio: 'inherit' });
const runWranglerJson = (args: string[]): string =>
  execFileSync(process.execPath, [wranglerBin, ...args], { encoding: 'utf8' });
const tryDeleteR2 = (key: string) => {
  try {
    runWrangler([
      'r2',
      'object',
      'delete',
      `ashebrook-hoa-docs/${key}`,
      '--remote',
    ]);
  } catch (e) {
    console.warn(
      `[wipe] delete skipped/failed for ${key} (continuing): ${(e as Error).message}`,
    );
  }
};

function loadJson<T>(p: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

async function main() {
  const commit = process.argv.includes('--commit');
  const wipe = process.argv.includes('--wipe');

  const manifest = loadJson<ManifestEntry[]>(MANIFEST, []);
  if (manifest.length === 0) {
    console.error(
      `No manifest at ${MANIFEST}. Run build-import-manifest.py first.`,
    );
    process.exit(1);
  }

  const ids = new Map<string, string>(
    Object.entries(loadJson<Record<string, string>>(ID_MAP, {})),
  );
  const entries: DocumentEntry[] = [];
  for (const m of manifest) {
    const full = path.join(HOA, m.relativePath);
    if (!fs.existsSync(full)) {
      console.error(`Missing source: ${full}`);
      process.exit(1);
    }
    const id = ids.get(m.relativePath) ?? crypto.randomUUID();
    ids.set(m.relativePath, id);
    entries.push(toDocumentEntry(m, id, fs.statSync(full).size));
  }
  fs.writeFileSync(ID_MAP, JSON.stringify(Object.fromEntries(ids), null, 2));
  fs.writeFileSync(SQL, buildInsertSql(entries));

  const indexed = manifest.filter((m) => m.ragRelPath).length;
  const tiers = manifest.reduce<Record<string, number>>((a, m) => {
    a[m.visibility] = (a[m.visibility] ?? 0) + 1;
    return a;
  }, {});
  console.log(
    `Manifest: ${entries.length} human files, ${indexed} rag twins. SQL -> ${SQL}.`,
  );
  console.log(
    `Tiers: public ${tiers.public ?? 0} / homeowner ${tiers.homeowner ?? 0} / board ${tiers.board ?? 0}.`,
  );
  if (!commit) {
    console.log(
      `\nReview the per-document tiers in ${MANIFEST} (especially homeowner/board), then re-run with \`-- --commit\`. Over a library that already has documents, \`--commit\` refuses without \`--wipe\`, and \`--wipe\` discards everything the board has written (SETUP.md section 7).`,
    );
    return;
  }

  // A plain --commit over a loaded library would overwrite every board edit
  // under the same ids, so it is a first load or a deliberate --wipe (#732).
  const wipeRefusal = requireWipeOverRows(runWranglerJson, wipe);
  if (wipeRefusal) {
    console.error(wipeRefusal);
    process.exit(1);
  }

  // R2 is written first and the rows only at the end, and --wipe empties the
  // table for the whole run: only under the write freeze (#442).
  const refusal = requireWriteFreeze(runWranglerJson);
  if (refusal) {
    console.error(refusal);
    process.exit(1);
  }

  // --- destructive wipe of the current library (only with --wipe) ---
  if (wipe) {
    console.log('\n[wipe] reading current documents from remote D1…');
    const out = runWranglerJson([
      'd1',
      'execute',
      'ashebrook-hoa',
      '--remote',
      '--json',
      '--command',
      'SELECT id, r2_key FROM documents',
    ]);
    const rows: { id: string; r2_key: string }[] =
      JSON.parse(out)[0]?.results ?? [];
    // Rows first, as in the app's own delete (#442): if D1 refuses (a recorded
    // change cites a document as evidence), nothing has been removed from R2.
    console.log(
      `[wipe] deleting all ${rows.length} rows, then their R2 objects (+ rag twins)…`,
    );
    runWrangler([
      'd1',
      'execute',
      'ashebrook-hoa',
      '--remote',
      '--command',
      'DELETE FROM documents',
    ]);
    for (const r of rows) {
      tryDeleteR2(r.r2_key);
      tryDeleteR2(ragKeyFor(r.id));
    }
    fs.writeFileSync(UPLOADED, '[]');
  }

  // --- upload human files + rag twins (resumable) ---
  const uploaded = new Set<string>(loadJson<string[]>(UPLOADED, []));
  const put = (key: string, file: string, type: string) => {
    if (uploaded.has(key)) return;
    runWrangler([
      'r2',
      'object',
      'put',
      `ashebrook-hoa-docs/${key}`,
      '--file',
      file,
      '--remote',
      '--content-type',
      type,
    ]);
    uploaded.add(key);
    fs.writeFileSync(UPLOADED, JSON.stringify([...uploaded], null, 2));
  };
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i],
      m = manifest[i];
    console.log(`[${i + 1}/${entries.length}] ${e.filename}`);
    put(e.r2Key, path.resolve(HOA, e.relativePath), e.contentType);
    if (m.ragRelPath)
      put(ragKeyFor(e.id), path.resolve(CORPUS, m.ragRelPath), 'text/markdown');
  }

  console.log('\nRunning D1 insert…');
  runWrangler(['d1', 'execute', 'ashebrook-hoa', '--remote', '--file', SQL]);
  console.log(
    `\nDone. ${entries.length} documents imported (${indexed} indexed).`,
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1])
  void main();
