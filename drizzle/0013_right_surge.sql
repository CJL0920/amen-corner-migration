CREATE INDEX `bets_owner_year_idx` ON `bets` (`owner`,`year`);--> statement-breakpoint
CREATE INDEX `draft_picks_owner_year_idx` ON `draft_picks` (`owner`,`year`);--> statement-breakpoint
CREATE INDEX `drafts_owner_year_idx` ON `drafts` (`owner`,`year`);--> statement-breakpoint
CREATE INDEX `golfer_scores_owner_year_idx` ON `golfer_scores` (`owner`,`year`);--> statement-breakpoint
CREATE INDEX `golfer_scores_owner_year_name_idx` ON `golfer_scores` (`owner`,`year`,`golfer_name`);--> statement-breakpoint
CREATE INDEX `hole_scores_owner_year_idx` ON `hole_scores` (`owner`,`year`);