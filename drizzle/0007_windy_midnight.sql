PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_drafts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`owner` text NOT NULL,
	`year` integer NOT NULL,
	`draft_date` text,
	`draft_time` text,
	`draft_order` text,
	`is_complete` integer DEFAULT false NOT NULL,
	`golfers_per_patron` integer DEFAULT 6 NOT NULL,
	`cuts_enabled` integer DEFAULT true NOT NULL,
	`cut_count` integer DEFAULT 2 NOT NULL,
	`cut_after_round` integer DEFAULT 2 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_drafts`("id", "owner", "year", "draft_date", "draft_time", "draft_order", "is_complete", "golfers_per_patron", "cuts_enabled", "cut_count", "cut_after_round", "created_at") SELECT "id", "owner", "year", "draft_date", "draft_time", "draft_order", "is_complete", "golfers_per_patron", "cuts_enabled", "cut_count", "cut_after_round", "created_at" FROM `drafts`;--> statement-breakpoint
DROP TABLE `drafts`;--> statement-breakpoint
ALTER TABLE `__new_drafts` RENAME TO `drafts`;--> statement-breakpoint
PRAGMA foreign_keys=ON;