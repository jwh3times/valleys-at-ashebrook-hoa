-- #804: drop `meetings.document_id`. Meeting Attachments (`meeting_documents`,
-- 0051, #731) replaced the one minutes link, and 0051 kept the column, unread,
-- only so it could be applied before the #731 Worker deployed. That Worker is
-- live, so nothing names the column any more.
--
-- A table-level foreign key names it, so SQLite refuses `DROP COLUMN` and the
-- table is rebuilt. NOT the `__new` copy, drop and rename of 0024 to 0029:
-- `DROP TABLE` deletes the table's rows first, which fires the children's
-- ON DELETE actions, and deferring foreign keys defers violations, not actions.
-- Here that would delete every motion, vote, attendance row, proxy and
-- attachment, null every election's meeting, and leave `foreign_key_check`
-- clean. So the old rows take ids no child holds before the table is dropped
-- (every child key is ON UPDATE NO ACTION, so the children keep theirs), and the
-- new table gets the original ids back, which settles the deferred violations.
--
-- There is deliberately no closing `PRAGMA defer_foreign_keys = false`. It
-- discards violations still pending instead of checking them, so a mistake
-- above it would commit; left on, the commit refuses it. It resets itself at
-- the end of the transaction.
--
-- No view or trigger names `meetings`. Every other column, default, CHECK,
-- foreign key and index is as 0053 left it.
-- SAFE IN EITHER ORDER with the deploy: no Worker since #731 names the column.
PRAGMA defer_foreign_keys = true;--> statement-breakpoint
CREATE TABLE `__held_meetings` AS
SELECT `id`, `body`, `kind`, `date`, `start_time`, `location`, `title`, `summary_md`, `quorum_required`, `status`, `visibility`, `approved_at`, `approved_by`, `created_by`, `created_at`, `updated_at`, `approved_by_motion_id`, `agenda`, `calendar_entry_id` FROM `meetings`;--> statement-breakpoint
UPDATE `meetings` SET `id` = '__dropped_' || `id`;--> statement-breakpoint
DROP TABLE `meetings`;--> statement-breakpoint
CREATE TABLE `meetings` (
	`id` text PRIMARY KEY NOT NULL,
	`body` text NOT NULL,
	`kind` text NOT NULL,
	`date` text NOT NULL,
	`start_time` text,
	`location` text,
	`title` text NOT NULL,
	`summary_md` text,
	`quorum_required` integer,
	`status` text DEFAULT 'draft' NOT NULL,
	`visibility` text DEFAULT 'board' NOT NULL,
	`approved_at` integer,
	`approved_by` text,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`approved_by_motion_id` text REFERENCES `motions`(`id`) ON UPDATE no action ON DELETE set null,
	`agenda` TEXT,
	`calendar_entry_id` TEXT CHECK (`calendar_entry_id` IS NULL OR length(`calendar_entry_id`) BETWEEN 1 AND 1024)
);--> statement-breakpoint
INSERT INTO `meetings` (`id`, `body`, `kind`, `date`, `start_time`, `location`, `title`, `summary_md`, `quorum_required`, `status`, `visibility`, `approved_at`, `approved_by`, `created_by`, `created_at`, `updated_at`, `approved_by_motion_id`, `agenda`, `calendar_entry_id`)
SELECT `id`, `body`, `kind`, `date`, `start_time`, `location`, `title`, `summary_md`, `quorum_required`, `status`, `visibility`, `approved_at`, `approved_by`, `created_by`, `created_at`, `updated_at`, `approved_by_motion_id`, `agenda`, `calendar_entry_id` FROM `__held_meetings`;--> statement-breakpoint
DROP TABLE `__held_meetings`;--> statement-breakpoint
CREATE INDEX `meetings_status_date_idx` ON `meetings` (`status`,`date`);--> statement-breakpoint
CREATE INDEX `meetings_body_idx` ON `meetings` (`body`);
