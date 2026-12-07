-- #731 (spec #715, ADR 0031): Meeting Attachments. A meeting carries several
-- library documents, each with a fixed role and a position, in place of the one
-- `meetings.document_id` minutes link.
-- - A document attaches to a meeting at most once (the primary key), and a
--   meeting has at most one Minutes attachment (the partial unique index). A
--   document may attach to several meetings.
-- - Deleting the meeting or the document removes its attachments (CASCADE on
--   both keys); removing an attachment leaves the document.
-- - Every existing `document_id` becomes the meeting's Minutes attachment.
-- `meetings.document_id` stays, unread by the #731 Worker, so the Worker before
-- it, which still selects and writes the column, keeps working once this is
-- applied. A later migration drops it, as 0049 dropped `announcements.date`
-- after 0048.
-- Apply BEFORE merging the code that uses it, as with 0042 and 0050: a meeting's
-- page and the admin meeting editor read and write `meeting_documents`, so each
-- fails against a database that lacks it. A meeting the Worker before #731
-- links to minutes after this is applied gets no attachment row; production
-- held no meetings when this was written.
CREATE TABLE meeting_documents (
  meeting_id TEXT NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  position INTEGER NOT NULL,
  PRIMARY KEY (meeting_id, document_id),
  CONSTRAINT meeting_documents_role_check CHECK (role IN ('agenda', 'minutes', 'treasurers_report', 'supporting')),
  CONSTRAINT meeting_documents_position_check CHECK (typeof(position) = 'integer' AND position >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX meeting_documents_one_minutes_unq ON meeting_documents (meeting_id) WHERE role = 'minutes';
--> statement-breakpoint
CREATE UNIQUE INDEX meeting_documents_meeting_position_unq ON meeting_documents (meeting_id, position);
--> statement-breakpoint
CREATE INDEX meeting_documents_document_idx ON meeting_documents (document_id);
--> statement-breakpoint
INSERT INTO meeting_documents (meeting_id, document_id, role, position)
  SELECT id, document_id, 'minutes', 0 FROM meetings WHERE document_id IS NOT NULL;
