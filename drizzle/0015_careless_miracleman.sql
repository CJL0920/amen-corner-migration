CREATE INDEX `challenges_owner_year_idx` ON `challenges` (`owner`,`year`);--> statement-breakpoint
CREATE INDEX `comments_owner_idx` ON `comments` (`owner`);--> statement-breakpoint
CREATE INDEX `history_owner_idx` ON `history` (`owner`);--> statement-breakpoint
CREATE INDEX `patrons_owner_idx` ON `patrons` (`owner`);--> statement-breakpoint
CREATE INDEX `settings_owner_key_idx` ON `settings` (`owner`,`setting_key`);--> statement-breakpoint
CREATE INDEX `text_of_tournament_owner_year_idx` ON `text_of_tournament` (`owner`,`year`);--> statement-breakpoint
CREATE INDEX `tournament_photos_owner_year_idx` ON `tournament_photos` (`owner`,`year`);