CREATE TABLE `tournament_photos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`owner` text NOT NULL,
	`year` integer NOT NULL,
	`photo_url` text NOT NULL,
	`caption` text,
	`created_at` integer NOT NULL
);
