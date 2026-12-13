-- #744 (spec #715): FAQ Entries, the board-managed questions on the home page.
-- - Every entry is public, so there is no tier column.
-- - The answer is plain text, split into paragraphs on blank lines when shown,
--   never rendered as HTML or Markdown.
-- - Each entry carries up to two links: a label and a target, both or neither.
--   A target is a site-relative path (one leading slash, never `//`) or an
--   `https://` URL, with no backslash or whitespace, so it cannot name another
--   origin by a trick or a script by its scheme.
-- - `shown_when` is one condition, never a combination: `live_voting_on` holds
--   when officialMode and liveVotingEnabled are both literal true.
-- - `position` is the board's order, top first. It has no unique index: a
--   reorder rewrites every position in one statement, and the home page breaks
--   a tie by id.
-- The six seeded entries are the approved wording on #676 §11.
-- Apply BEFORE merging the code that uses it, as with 0050 to 0053: the home
-- page reads `faq_entries` on every render, so it fails against a database
-- that lacks the table. The Worker before #744 does not name it, so applying
-- it early is harmless.
CREATE TABLE faq_entries (
  id TEXT PRIMARY KEY NOT NULL,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  link1_label TEXT,
  link1_target TEXT,
  link2_label TEXT,
  link2_target TEXT,
  shown_when TEXT NOT NULL,
  position INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CONSTRAINT faq_entries_question_check CHECK (length(trim(question)) >= 1 AND length(question) <= 160),
  CONSTRAINT faq_entries_answer_check CHECK (length(trim(answer)) >= 1 AND length(answer) <= 1500),
  CONSTRAINT faq_entries_link1_pair_check CHECK ((link1_label IS NULL) = (link1_target IS NULL)),
  CONSTRAINT faq_entries_link2_pair_check CHECK ((link2_label IS NULL) = (link2_target IS NULL)),
  CONSTRAINT faq_entries_link1_label_check CHECK (link1_label IS NULL OR (length(trim(link1_label)) >= 1 AND length(link1_label) <= 60)),
  CONSTRAINT faq_entries_link2_label_check CHECK (link2_label IS NULL OR (length(trim(link2_label)) >= 1 AND length(link2_label) <= 60)),
  CONSTRAINT faq_entries_link1_target_check CHECK (link1_target IS NULL OR (
    length(link1_target) <= 500
    AND instr(link1_target, '\') = 0
    AND link1_target NOT GLOB ('*[' || char(9, 10, 13, 32) || ']*')
    AND ((link1_target GLOB '/*' AND link1_target NOT GLOB '//*') OR link1_target GLOB 'https://?*')
  )),
  CONSTRAINT faq_entries_link2_target_check CHECK (link2_target IS NULL OR (
    length(link2_target) <= 500
    AND instr(link2_target, '\') = 0
    AND link2_target NOT GLOB ('*[' || char(9, 10, 13, 32) || ']*')
    AND ((link2_target GLOB '/*' AND link2_target NOT GLOB '//*') OR link2_target GLOB 'https://?*')
  )),
  CONSTRAINT faq_entries_shown_when_check CHECK (shown_when IN ('always', 'resident_mode', 'official_mode', 'live_voting_off', 'live_voting_on')),
  CONSTRAINT faq_entries_position_check CHECK (typeof(position) = 'integer' AND position >= 0)
);
--> statement-breakpoint
CREATE INDEX faq_entries_position_idx ON faq_entries (position);
--> statement-breakpoint
INSERT INTO faq_entries (id, question, answer, link1_label, link1_target, link2_label, link2_target, shown_when, position, created_at, updated_at) VALUES
  ('faq-homeowner-account', 'How do I get a homeowner account?', 'Choose Create account and sign up with your email. Then verify your property: enter its address and your name as it appears on the deed, and we send a one-time code to a phone or email the association already has on file. Only an owner on record can verify.', NULL, NULL, NULL, NULL, 'always', 0, 1797206400000, 1797206400000),
  ('faq-covenants-and-rules', 'Where are the covenants and neighborhood rules?', 'In the document library. The declaration, bylaws and amendments are under Governing Documents, and the architectural guidelines and other rules are under Policies.', 'Governing Documents', '/documents?category=Governing+Documents', 'Policies', '/documents?category=Policies', 'always', 1, 1797206400000, 1797206400000),
  ('faq-exterior-changes', 'I want to build a fence or paint my house. What do I do?', 'Get architectural approval before any exterior change. The request form is under Forms, and the architectural guidelines under Policies say what needs approval.', 'Forms', '/documents?category=Forms', 'Policies', '/documents?category=Policies', 'always', 2, 1797206400000, 1797206400000),
  ('faq-board-meetings', 'How can I attend a board meeting?', 'Upcoming meetings are on the calendar and the Meetings page. A meeting’s page has its agenda and, for an online meeting, its Google Meet link. Subscribe to the calendar to get them in your own.', NULL, NULL, NULL, NULL, 'always', 3, 1797206400000, 1797206400000),
  ('faq-vote-online-off', 'Can I vote online?', 'Not on this site yet. The board runs elections and member votes, and their results are recorded on the Elections page.', NULL, NULL, NULL, NULL, 'live_voting_off', 4, 1797206400000, 1797206400000),
  ('faq-vote-online-on', 'Can I vote online?', 'Yes. When the board opens an election or a motion for online voting, verified owners get a ballot for each of their lots on the Vote page. The Elections page links to it while voting is open.', NULL, NULL, NULL, NULL, 'live_voting_on', 5, 1797206400000, 1797206400000);
