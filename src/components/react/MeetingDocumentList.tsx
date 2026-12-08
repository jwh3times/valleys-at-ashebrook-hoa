import { documentFileType } from '../../lib/document-types';
import {
  MEETING_ATTACHMENT_ROLE_LABELS,
  type MeetingAttachment,
} from '../../lib/types';

// A meeting's attachments on `/meetings/[id]` (#731): each row names its role
// (Agenda, Minutes, Treasurer's report, Supporting document) over the
// document's title and its file type, from the one mapping the library uses
// (#733). A file the browser can show opens in a new tab; any other
// downloads, and the row says which. The reads already left out every
// document the caller can't open, so each row here is a link that works.
// Rendered on the server only, with no client directive.

export default function MeetingDocumentList({
  documents,
  empty,
}: {
  documents: MeetingAttachment[];
  /** What to say when there is nothing to list. */
  empty: string;
}) {
  if (documents.length === 0) return <p className="muted">{empty}</p>;
  return (
    <ul className="detail-page__docs">
      {documents.map((doc) => {
        const type = documentFileType(doc.contentType ?? '');
        return (
          <li key={doc.documentId}>
            <a
              className="detail-page__doc"
              href={`/api/files/${doc.documentId}`}
              {...(type.canOpen
                ? { target: '_blank', rel: 'noopener noreferrer' }
                : { download: true })}
            >
              <span className="detail-page__doc-text">
                <span className="detail-page__doc-title">
                  {MEETING_ATTACHMENT_ROLE_LABELS[doc.role]}
                </span>
                <span className="detail-page__doc-meta">
                  {doc.title} · {type.label}
                </span>
              </span>
              <span className="detail-page__doc-action">
                {type.canOpen ? 'Open' : 'Download'}
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
