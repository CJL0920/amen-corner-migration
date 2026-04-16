ALTER TABLE `bets` ADD `stakes` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `bets` ADD `ball_type` text DEFAULT 'Any';