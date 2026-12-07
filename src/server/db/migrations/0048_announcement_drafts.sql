-- #729 (spec #715): an Announcement is a Draft, Scheduled or Published,
-- derived from one nullable Publish Day, `publish_on` (an Association Day): none
-- is Draft, a later day is Scheduled, today or earlier is Published. No state is
-- stored. The Publish Day replaces the hand-typed `date`, so every existing row
-- keeps its date as its Publish Day and stays published.
--
-- A draft needs only a title: `body`, `visibility` and `category` become
-- nullable, and `visibility` and `category` lose their defaults, so a blank
-- tier never falls back to `public` and nothing lands in General by default.
-- `announcements_complete_unless_draft` holds every non-draft to the full set.
-- `category` keeps 0047's CHECK for every non-null value; `ANNOUNCEMENT_CATEGORY_KEYS`
-- in src/lib/types.ts lists the same keys in the same order.
--
-- `date` stays, nullable and unread, so applying this EARLY is harmless: the
-- Worker before #729 still selects and orders by `date` and finds it. A post it
-- writes in between gets no Publish Day, so it waits as a draft rather than
-- going out unseen. The reverse is not safe: the #729 Worker reads
-- `publish_on`, so it fails until this runs. A follow-up migration drops `date`
-- once the #729 Worker is live.
--
-- SQLite cannot loosen NOT NULL or add a CHECK in place, so this is the
-- `__new` copy-and-rename rebuild. No foreign-key PRAGMA: `announcements` has no
-- foreign key and nothing references it. No view reads it, so the RENAME
-- reparse hazard of 0024/0025 does not apply.
--
-- Apply BEFORE merging the code that reads `publish_on`, per spec #715.
CREATE TABLE `__new_announcements` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`body` text,
	`date` text,
	`publish_on` text,
	`pinned` integer DEFAULT false NOT NULL,
	`visibility` text,
	`category` text,
	CONSTRAINT "announcements_publish_on_shape" CHECK("publish_on" IS NULL OR "publish_on" GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
	CONSTRAINT "announcements_category_check" CHECK("category" IS NULL OR "category" IN ('meetings', 'forms', 'community', 'general')),
	CONSTRAINT "announcements_complete_unless_draft" CHECK("publish_on" IS NULL OR ("body" IS NOT NULL AND "visibility" IS NOT NULL AND "category" IS NOT NULL))
);--> statement-breakpoint
INSERT INTO `__new_announcements` (`id`, `title`, `body`, `date`, `publish_on`, `pinned`, `visibility`, `category`)
SELECT `id`, `title`, `body`, `date`, `date`, `pinned`, `visibility`, `category` FROM `announcements`;--> statement-breakpoint
DROP TABLE `announcements`;--> statement-breakpoint
ALTER TABLE `__new_announcements` RENAME TO `announcements`;--> statement-breakpoint
CREATE INDEX `announcements_visibility_publish_on_idx` ON `announcements` (`visibility`,`publish_on`);
