// The document upload allowlist: the one source for the store that enforces
// it, the search-twin builder that must convert every type on it, and the
// upload form's file picker (#290 slice 1). Client-safe, so the admin
// component can import it.
//
// The stored content type is chosen here from the extension, never from the
// client, because browsers report .md/.csv unreliably. text/html and
// image/svg+xml are deliberately absent — they are the stored-XSS vectors when
// served inline.
export const DOCUMENT_TYPES: Readonly<Record<string, string>> = {
  pdf: 'application/pdf',
  txt: 'text/plain',
  md: 'text/markdown',
  csv: 'text/csv',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

export const DOCUMENT_EXTENSIONS: readonly string[] =
  Object.keys(DOCUMENT_TYPES);

/** The badge's colour family: red for PDF, teal for data, blue for writing. */
export type FileTypeTone = 'pdf' | 'data' | 'text';

/** What a list shows of a document's file type (#733, spec #715). */
export interface DocumentFileType {
  /** The short label in the row's badge: PDF, DOC, XLS, CSV, TXT or MD. */
  badge: string;
  /** The preview's Format: PDF, Word document, Spreadsheet or Text. */
  label: string;
  tone: FileTypeTone;
  /**
   * Whether the browser shows it in place, so the preview offers Open as well
   * as Download. `/api/files` serves exactly these types inline.
   */
  canOpen: boolean;
}

const FILE_TYPES: Readonly<Record<string, DocumentFileType>> = {
  [DOCUMENT_TYPES.pdf]: {
    badge: 'PDF',
    label: 'PDF',
    tone: 'pdf',
    canOpen: true,
  },
  [DOCUMENT_TYPES.doc]: {
    badge: 'DOC',
    label: 'Word document',
    tone: 'text',
    canOpen: false,
  },
  [DOCUMENT_TYPES.docx]: {
    badge: 'DOC',
    label: 'Word document',
    tone: 'text',
    canOpen: false,
  },
  [DOCUMENT_TYPES.xls]: {
    badge: 'XLS',
    label: 'Spreadsheet',
    tone: 'data',
    canOpen: false,
  },
  [DOCUMENT_TYPES.xlsx]: {
    badge: 'XLS',
    label: 'Spreadsheet',
    tone: 'data',
    canOpen: false,
  },
  [DOCUMENT_TYPES.csv]: {
    badge: 'CSV',
    label: 'Spreadsheet',
    tone: 'data',
    canOpen: false,
  },
  [DOCUMENT_TYPES.txt]: {
    badge: 'TXT',
    label: 'Text',
    tone: 'text',
    canOpen: true,
  },
  [DOCUMENT_TYPES.md]: {
    badge: 'MD',
    label: 'Text',
    tone: 'text',
    canOpen: true,
  },
};

const UNKNOWN_FILE_TYPE: DocumentFileType = {
  badge: 'FILE',
  label: 'File',
  tone: 'text',
  canOpen: false,
};

/**
 * The one file-type mapping for every surface that lists a document (#733):
 * from the stored content type, which the store chose from the extension. A
 * type the allowlist no longer holds is a plain file to download.
 */
export function documentFileType(contentType: string): DocumentFileType {
  return FILE_TYPES[contentType] ?? UNKNOWN_FILE_TYPE;
}

/** The stored types `/api/files` serves inline: those the browser can open. */
export function opensInBrowser(contentType: string): boolean {
  return documentFileType(contentType).canOpen;
}

/**
 * The content type `/api/files` sends for a stored type. Text says it is
 * UTF-8, or a browser may read it as Windows-1252; text the browser shows in
 * place goes as plain text, because some browsers download text/markdown
 * rather than show it, which would make Open do what Download does (#733).
 */
export function servedContentType(contentType: string): string {
  if (!contentType.startsWith('text/')) return contentType;
  const type = opensInBrowser(contentType) ? 'text/plain' : contentType;
  return `${type}; charset=utf-8`;
}
