CREATE TABLE `tot_nominations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`owner` text NOT NULL,
	`year` integer NOT NULL,
	`nominator_name` text NOT NULL,
	`nominated_text` text NOT NULL,
	`context` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `tot_votes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`owner` text NOT NULL,
	`year` integer NOT NULL,
	`voter_name` text NOT NULL,
	`nomination_id` integer NOT NULL,
	`created_at` integer NOT NULL
);
