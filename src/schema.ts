import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Patrons - the players in the fantasy tournament
export const patrons = sqliteTable("patrons", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  name: text("name").notNull(),
  email: text("email"),
  photoUrl: text("photo_url"),
  teamName: text("team_name"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  title: text("title"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (table) => [
  index("patrons_owner_idx").on(table.owner),
]);

// Draft configuration for each year
export const drafts = sqliteTable("drafts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  year: integer("year").notNull(),
  draftDate: text("draft_date"),
  draftTime: text("draft_time"),
  draftOrder: text("draft_order", { mode: "json" }).$type<string[]>(),
  isComplete: integer("is_complete", { mode: "boolean" }).notNull().default(false),
  golfersPerPatron: integer("golfers_per_patron").notNull().default(6),
  cutsEnabled: integer("cuts_enabled", { mode: "boolean" }).notNull().default(true),
  cutCount: integer("cut_count").notNull().default(2),
  cutAfterRound: integer("cut_after_round").notNull().default(2),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (table) => [
  index("drafts_owner_year_idx").on(table.owner, table.year),
]);

// Draft picks - individual selections
export const draftPicks = sqliteTable("draft_picks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  year: integer("year").notNull(),
  round: integer("round").notNull(),
  pickNumber: integer("pick_number").notNull(),
  patronName: text("patron_name").notNull(),
  golferName: text("golfer_name").notNull(),
  golferImageUrl: text("golfer_image_url"),
  isCut: integer("is_cut", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (table) => [
  index("draft_picks_owner_year_idx").on(table.owner, table.year),
]);

// Golfer scores during the tournament
export const golferScores = sqliteTable("golfer_scores", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  year: integer("year").notNull(),
  golferName: text("golfer_name").notNull(),
  totalScore: integer("total_score"),
  toPar: integer("to_par"),
  round1: integer("round_1"),
  round2: integer("round_2"),
  round3: integer("round_3"),
  round4: integer("round_4"),
  position: text("position"),
  status: text("status"),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
}, (table) => [
  index("golfer_scores_owner_year_idx").on(table.owner, table.year),
  index("golfer_scores_owner_year_name_idx").on(table.owner, table.year, table.golferName),
]);

// Tournament history - past winners
export const history = sqliteTable("history", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  year: integer("year").notNull(),
  awardType: text("award_type").notNull(),
  winnerName: text("winner_name").notNull(),
  details: text("details"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (table) => [
  index("history_owner_idx").on(table.owner),
]);

// Rules
export const rules = sqliteTable("rules", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  ruleNumber: integer("rule_number").notNull(),
  ruleText: text("rule_text").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

// Rulings (requests from patrons and Carter's responses)
export const rulings = sqliteTable("rulings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  patronName: text("patron_name").notNull(),
  request: text("request").notNull(),
  ruling: text("ruling"),
  status: text("status").notNull().default("pending"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

// Hall of Fame
export const hallOfFame = sqliteTable("hall_of_fame", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  patronName: text("patron_name").notNull(),
  award: text("award").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

// Settings (vest photo, trophy photo, text of tournament, etc.)
export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  settingKey: text("setting_key").notNull(),
  settingValue: text("setting_value").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
}, (table) => [
  index("settings_owner_key_idx").on(table.owner, table.settingKey),
]);

// Cached news articles
export const newsCache = sqliteTable("news_cache", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  articles: text("articles", { mode: "json" }).$type<Array<{
    title: string;
    url: string;
    description: string;
    imageUrl: string;
    source: string;
    pubDate: string;
  }>>().notNull(),
  fetchedAt: integer("fetched_at", { mode: "timestamp" }).notNull(),
});

// Cached weather data
export const weatherCache = sqliteTable("weather_cache", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  weatherData: text("weather_data", { mode: "json" }).$type<{
    current: {
      tempF: number;
      condition: string;
      humidity: number;
      windMph: number;
      feelsLikeF: number;
      uv: number;
      iconUrl: string;
    };
    forecast: Array<{
      date: string;
      maxTempF: number;
      minTempF: number;
      condition: string;
      chanceOfRain: number;
      iconUrl: string;
    }>;
  }>().notNull(),
  fetchedAt: integer("fetched_at", { mode: "timestamp" }).notNull(),
});

// Live chat comments
export const comments = sqliteTable("comments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  patronName: text("patron_name").notNull(),
  message: text("message").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (table) => [
  index("comments_owner_idx").on(table.owner),
]);

// Hole-by-hole scores
export const holeScores = sqliteTable("hole_scores", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  year: integer("year").notNull(),
  golferName: text("golfer_name").notNull(),
  roundNumber: integer("round_number").notNull(),
  holeNumber: integer("hole_number").notNull(),
  score: integer("score").notNull(),
  par: integer("par").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (table) => [
  index("hole_scores_owner_year_idx").on(table.owner, table.year),
]);

// Patron bets - friendly wagers between patrons
export const bets = sqliteTable("bets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  year: integer("year").notNull(),
  proposerName: text("proposer_name").notNull(),
  targetName: text("target_name").notNull(),
  description: text("description").notNull(),
  stakes: integer("stakes").notNull().default(1), // number of golf balls wagered
  ballType: text("ball_type").default("Any"), // type/brand of golf ball (e.g. "Pro V1", "TP5", "Any")
  status: text("status").notNull().default("pending"), // pending | accepted | declined | settled
  winnerName: text("winner_name"),
  settledBy: text("settled_by"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  resolvedAt: integer("resolved_at", { mode: "timestamp" }),
}, (table) => [
  index("bets_owner_year_idx").on(table.owner, table.year),
]);

// Tournament photos - uploaded gallery images
export const tournamentPhotos = sqliteTable("tournament_photos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  year: integer("year").notNull(),
  photoUrl: text("photo_url").notNull(),
  caption: text("caption"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (table) => [
  index("tournament_photos_owner_year_idx").on(table.owner, table.year),
]);

// Text of the Tournament winning text
export const textOfTournament = sqliteTable("text_of_tournament", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  year: integer("year").notNull(),
  winnerName: text("winner_name").notNull(),
  winningText: text("winning_text").notNull(),
  winningImageUrl: text("winning_image_url"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (table) => [
  index("text_of_tournament_owner_year_idx").on(table.owner, table.year),
]);

// Cached golfer historical Masters performance
export const golferHistoryCache = sqliteTable("golfer_history_cache", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  golferName: text("golfer_name").notNull(),
  historyData: text("history_data", { mode: "json" }).$type<{
    pastFinishes: Array<{ year: number; position: string; score: string; toPar: number }>;
    mastersAppearances: number;
    mastersCuts: number;
    bestFinish: string;
    avgScore: number | null;
    mastersWins: number;
  }>().notNull(),
  fetchedAt: integer("fetched_at", { mode: "timestamp" }).notNull(),
});

// Scoring challenges / disputes
export const challenges = sqliteTable("challenges", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  year: integer("year").notNull(),
  patronName: text("patron_name").notNull(),
  challengeType: text("challenge_type").notNull(), // scoring_discrepancy | rules_review | other
  description: text("description").notNull(),
  golferName: text("golfer_name"),
  status: text("status").notNull().default("pending"), // pending | under_review | resolved | dismissed
  resolution: text("resolution"),
  resolvedBy: text("resolved_by"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  resolvedAt: integer("resolved_at", { mode: "timestamp" }),
}, (table) => [
  index("challenges_owner_year_idx").on(table.owner, table.year),
]);

// Notification preferences per patron
export const notificationPreferences = sqliteTable("notification_preferences", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  patronName: text("patron_name").notNull(),
  leaderChanges: integer("leader_changes", { mode: "boolean" }).notNull().default(true),
  scoreUpdates: integer("score_updates", { mode: "boolean" }).notNull().default(true),
  cutsAnnounced: integer("cuts_announced", { mode: "boolean" }).notNull().default(true),
  withdrawals: integer("withdrawals", { mode: "boolean" }).notNull().default(true),
  allNotifications: integer("all_notifications", { mode: "boolean" }).notNull().default(true),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

