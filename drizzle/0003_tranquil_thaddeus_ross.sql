CREATE TABLE `bets` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`owner` text NOT NULL,
	`year` integer NOT NULL,
	`proposer_name` text NOT NULL,
	`target_name` text NOT NULL,
	`description` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`winner_name` text,
	`settled_by` text,
	`created_at` integer NOT NULL,
	`resolved_at` integer
);
