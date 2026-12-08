import { describe, expect, it } from 'vitest';
import { DOCUMENT_TYPES, documentFileType } from '../../src/lib/document-types';

// The one file-type mapping every surface that lists a document uses (#733,
// spec #715): the stored content type, never the file name, decides the badge,
// the label and whether the file can be opened in the browser.
describe('documentFileType', () => {
  it.each([
    ['pdf', 'PDF', 'PDF', true],
    ['doc', 'DOC', 'Word document', false],
    ['docx', 'DOC', 'Word document', false],
    ['xls', 'XLS', 'Spreadsheet', false],
    ['xlsx', 'XLS', 'Spreadsheet', false],
    ['csv', 'CSV', 'Spreadsheet', false],
    ['txt', 'TXT', 'Text', true],
    ['md', 'MD', 'Text', true],
  ])(
    'labels a stored .%s as %s, "%s", open in the browser: %s',
    (extension, badge, label, canOpen) => {
      const type = documentFileType(DOCUMENT_TYPES[extension]);
      expect(type.badge).toBe(badge);
      expect(type.label).toBe(label);
      expect(type.canOpen).toBe(canOpen);
    },
  );

  it('covers every type the upload allowlist stores', () => {
    for (const contentType of Object.values(DOCUMENT_TYPES)) {
      expect(documentFileType(contentType).badge).not.toBe('FILE');
    }
  });

  it('calls an unknown stored type a file to download, never a PDF or a map', () => {
    const type = documentFileType('image/png');
    expect(type).toMatchObject({
      badge: 'FILE',
      label: 'File',
      canOpen: false,
    });
  });
});
