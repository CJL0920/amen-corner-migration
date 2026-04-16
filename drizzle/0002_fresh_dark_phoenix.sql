CREATE TABLE `comments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`owner` text NOT NULL,
	`patron_name` text NOT NULL,
	`message` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `hole_scores` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`owner` text NOT NULL,
	`year` integer NOT NULL,
	`golfer_name` text NOT NULL,
	`round_number` integer NOT NULL,
	`hole_number` integer NOT NULL,
	`score` integer NOT NULL,
	`par` integer NOT NULL,
	`created_at` integer NOT NULL
);
