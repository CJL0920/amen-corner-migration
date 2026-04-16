CREATE TABLE `challenges` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`owner` text NOT NULL,
	`year` integer NOT NULL,
	`patron_name` text NOT NULL,
	`challenge_type` text NOT NULL,
	`description` text NOT NULL,
	`golfer_name` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`resolution` text,
	`resolved_by` text,
	`created_at` integer NOT NULL,
	`resolved_at` integer
);
--> statement-breakpoint
CREATE TABLE `golfer_history_cache` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`owner` text NOT NULL,
	`golfer_name` text NOT NULL,
	`history_data` text NOT NULL,
	`fetched_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `notification_preferences` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`owner` text NOT NULL,
	`patron_name` text NOT NULL,
	`leader_changes` integer DEFAULT true NOT NULL,
	`score_updates` integer DEFAULT true NOT NULL,
	`cuts_announced` integer DEFAULT true NOT NULL,
	`withdrawals` integer DEFAULT true NOT NULL,
	`all_notifications` integer DEFAULT true NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `pin_placements` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`owner` text NOT NULL,
	`year` integer NOT NULL,
	`round_number` integer NOT NULL,
	`hole_number` integer NOT NULL,
	`position` text NOT NULL,
	`yardage` integer,
	`created_at` integer NOT NULL
);
