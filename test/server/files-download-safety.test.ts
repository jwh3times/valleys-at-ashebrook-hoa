import { env, applyD1Migrations } from 'cloudflare:test';
import { describe, it, expect, beforeAll } from 'vitest';
import { GET } from '../../src/pages/api/files/[id]';
import { getDb } from '../../src/server/db/client';
import { documents } from '../../src/server/db/schema';
import { DOCUMENT_TYPES } from '../../src/lib/document-types';

beforeAll(async () => {
  await applyD1Migrations(env.DATABASE, env.MIGRATIONS!);
});

async function seed(id: string, contentType: string, filename: string) {
  const now = new Date();
  const r2Key = `documents/${id}/file`;
  await env.DOCS.put(r2Key, 'bytes');
  await getDb(env).insert(documents).values({
    id,
    title: id,
    category: 'Other',
    visibility: 'public', // public: skips auth so the test stays focused on headers
    r2Key,
    filename,
    sizeBytes: 5,
    contentType,
    uploadedAt: now,
    updatedAt: now,
  });
}

function get(id: string) {
  return GET({
    params: { id },
    request: new Request(`http://localhost/api/files/${id}`),
  } as never);
}

describe('file download safety', () => {
  it('serves non-PDF as an attachment with nosniff', async () => {
    await seed('dl-html', 'text/html', 'page.html');
    const res = await get('dl-html');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('content-disposition')).toMatch(/^attachment/);
  });

  // Every other type on the allowlist, named here so that widening the
  // inline set is a change this test sees.
  it('serves Word and spreadsheet files as attachments', async () => {
    for (const [id, type, name] of [
      ['dl-doc', DOCUMENT_TYPES.doc, 'letter.doc'],
      ['dl-docx', DOCUMENT_TYPES.docx, 'letter.docx'],
      ['dl-xls', DOCUMENT_TYPES.xls, 'budget.xls'],
      ['dl-xlsx', DOCUMENT_TYPES.xlsx, 'budget.xlsx'],
      ['dl-csv', DOCUMENT_TYPES.csv, 'ledger.csv'],
    ]) {
      await seed(id, type, name);
      const res = await get(id);
      expect(res.headers.get('content-disposition')).toMatch(/^attachment/);
    }
  });

  // The library offers Open for PDF and text (#733), so the browser must be
  // allowed to show them in place. nosniff keeps text as text.
  it('serves plain text and Markdown inline with nosniff, so Open shows them', async () => {
    for (const [id, type, name] of [
      ['dl-txt', DOCUMENT_TYPES.txt, 'notes.txt'],
      ['dl-md', DOCUMENT_TYPES.md, 'guide.md'],
    ]) {
      await seed(id, type, name);
      const res = await get(id);
      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
      expect(res.headers.get('content-disposition')).toMatch(/^inline/);
    }
  });

  // Without a charset a browser may read UTF-8 as Windows-1252, and some
  // download text/markdown rather than show it, so Open would do what
  // Download does. Shown in place, text is plain UTF-8 text.
  it('serves text shown in place as plain UTF-8 text', async () => {
    for (const [id, type, name] of [
      ['cs-txt', DOCUMENT_TYPES.txt, 'notes.txt'],
      ['cs-md', DOCUMENT_TYPES.md, 'guide.md'],
    ]) {
      await seed(id, type, name);
      const res = await get(id);
      expect([name, res.headers.get('content-type')]).toEqual([
        name,
        'text/plain; charset=utf-8',
      ]);
    }
    await seed('cs-csv', DOCUMENT_TYPES.csv, 'ledger.csv');
    expect((await get('cs-csv')).headers.get('content-type')).toBe(
      'text/csv; charset=utf-8',
    );
    await seed('cs-pdf', DOCUMENT_TYPES.pdf, 'doc.pdf');
    expect((await get('cs-pdf')).headers.get('content-type')).toBe(
      'application/pdf',
    );
  });

  it('serves PDF inline with nosniff', async () => {
    await seed('dl-pdf', 'application/pdf', 'doc.pdf');
    const res = await get('dl-pdf');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('content-disposition')).toMatch(/^inline/);
  });

  it('strips control characters from the filename header', async () => {
    await seed('dl-ctrl', 'application/pdf', 'a\r\nb"c.pdf');
    const res = await get('dl-ctrl');
    const cd = res.headers.get('content-disposition')!;
    // The header necessarily wraps the filename in a quoted-string (RFC 6266),
    // so assert there's no injected CR/LF and no *stray* quote beyond that
    // structural pair — i.e. the sanitized name itself is quote-free.
    expect(cd).not.toMatch(/[\r\n]/);
    expect(cd).toBe('inline; filename="abc.pdf"');
  });
});
