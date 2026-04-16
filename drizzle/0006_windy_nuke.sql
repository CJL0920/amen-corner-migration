ALTER TABLE `drafts` ADD `golfers_per_patron` integer DEFAULT 5 NOT NULL;--> statement-breakpoint
ALTER TABLE `drafts` ADD `cuts_enabled` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `drafts` ADD `cut_count` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `drafts` ADD `cut_after_round` integer DEFAULT 2 NOT NULL;