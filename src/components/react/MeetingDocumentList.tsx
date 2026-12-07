import {
  MEETING_ATTACHMENT_ROLE_LABELS,
  type MeetingAttachment,
} from '../../lib/types';

// A meeting's attachments on `/meetings/[id]` (#731): each row names its role
// (Agenda, Minutes, Treasurer's report, Supporting document) over the
// document's title, and opens the file. The reads already left out every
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
      {documents.map((doc) => (
        <li key={doc.documentId}>
          <a
            className="detail-page__doc"
            href={`/api/files/${doc.documentId}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="detail-page__doc-text">
              <span className="detail-page__doc-title">
                {MEETING_ATTACHMENT_ROLE_LABELS[doc.role]}
              </span>
              <span className="detail-page__doc-meta">{doc.title}</span>
            </span>
            <span className="detail-page__doc-action">Open</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
