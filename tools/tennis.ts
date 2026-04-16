import type { ServerSdk } from "@dev-agents/sdk-server";

/**
 * This file is auto-generated. DO NOT modify directly.
 * Any changes will be overwritten when the code is regenerated.
 */

export const SERVER_INFO = {
   serverName: "tennis",
   serverVersion: "1.0.0",
   description: "ATP & WTA Competitions, with details, and Rankings",
} as const;

/**
 * The type of the input parameter for tennis_competitions tool.
 */
export type tennis_competitionsParams = {
  // Optional: Filter competitions by name (case-insensitive partial match). Example: 'australian' to find Australian Open, 'wimbledon' for Wimbledon, 'us open' for US Open.
  name?: string,
  // Optional: Filter by tournament level. Values: 'grand_slam' (Australian Open, French Open, Wimbledon, US Open), 'atp_1000'/'wta_1000' (Masters/Premier Mandatory), 'atp_500'/'wta_500', 'atp_250'/'wta_250', 'atp_challenger', 'wta_125', 'itf_men'/'itf_women', 'atp_finals'/'wta_finals' (year-end championships).
  level?: ('grand_slam' | 'atp_1000' | 'atp_500' | 'atp_250' | 'wta_1000' | 'wta_500' | 'wta_250' | 'atp_challenger' | 'wta_125' | 'itf_men' | 'itf_women' | 'atp_finals' | 'wta_finals' | 'atp_championships' | 'wta_championships')
}

/**
 * The type of the output of the tennis_competitions tool.
 */
export type tennis_competitionsOutput = {
  data?: any,
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get list of tennis competitions/tournaments. Returns tournaments organized by category (ATP, WTA, ITF, Grand Slams, etc.) with competition IDs. Use the competition_id with tennis_season_schedule to get match schedules. Filter by name or level to narrow results.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function tennis_competitions(
  sdk: ServerSdk,
  params: tennis_competitionsParams
): Promise<tennis_competitionsOutput> {
  return await sdk.callTool("tennis/1.0.0/tennis_competitions", params) as tennis_competitionsOutput;
}

/**
 * The type of the input parameter for tennis_season_schedule tool.
 */
export type tennis_season_scheduleParams = {
  // The year of the tournament. Example: 2025 for the 2025 Australian Open. The tool will find the matching season for this year.
  year: number,
  // The competition ID from Sportradar (obtained from tennis_competitions). Example: 'sr:competition:2567' for Australian Open Men Singles.
  competition_id: string
}

/**
 * The type of the output of the tennis_season_schedule tool.
 */
export type tennis_season_scheduleOutput = {
  data?: any,
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get the full schedule for a specific tennis season/tournament. Returns all matches in the season with dates, players, scores, and status. Automatically finds the season for the given year and competition. All datetime fields are in UTC.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function tennis_season_schedule(
  sdk: ServerSdk,
  params: tennis_season_scheduleParams
): Promise<tennis_season_scheduleOutput> {
  return await sdk.callTool("tennis/1.0.0/tennis_season_schedule", params) as tennis_season_scheduleOutput;
}

/**
 * The type of the input parameter for tennis_daily_schedule tool.
 */
export type tennis_daily_scheduleParams = {
  // Date in YYYY-MM-DD format (e.g., '2025-06-15'). If not provided, defaults to today.
  date?: string,
  // The season ID from Sportradar. Use tennis_season_schedule with competition_id and year instead for easier access. Example: 'sr:season:98745'.
  season_id: string
}

/**
 * The type of the output of the tennis_daily_schedule tool.
 */
export type tennis_daily_scheduleOutput = {
  data?: any,
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get tennis matches scheduled for a specific date within a season. Returns matches with status, scores, players, and tournament info. Requires a season_id to filter results to a specific tournament. All datetime fields are in UTC.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function tennis_daily_schedule(
  sdk: ServerSdk,
  params: tennis_daily_scheduleParams
): Promise<tennis_daily_scheduleOutput> {
  return await sdk.callTool("tennis/1.0.0/tennis_daily_schedule", params) as tennis_daily_scheduleOutput;
}

/**
 * The type of the input parameter for tennis_live_matches tool.
 */
export type tennis_live_matchesParams = {
  // Optional competition ID to filter live matches (obtained from tennis_competitions). Example: 'sr:competition:2567' for Australian Open Men Singles. If not provided, returns all live matches.
  competition_id?: string
}

/**
 * The type of the output of the tennis_live_matches tool.
 */
export type tennis_live_matchesOutput = {
  data?: any,
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get currently live tennis matches. Returns real-time scores, set scores, game scores, and match status. Use this for live score tracking. Very short cache (10 seconds) for real-time updates. Optionally filter by competition. All datetime fields are in UTC.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function tennis_live_matches(
  sdk: ServerSdk,
  params: tennis_live_matchesParams
): Promise<tennis_live_matchesOutput> {
  return await sdk.callTool("tennis/1.0.0/tennis_live_matches", params) as tennis_live_matchesOutput;
}

/**
 * The type of the input parameter for tennis_match_timeline tool.
 */
export type tennis_match_timelineParams = {
  // The sport event ID from Sportradar (obtained from schedule or live matches). Example: 'sr:sport_event:12345678'.
  sport_event_id: string
}

/**
 * The type of the output of the tennis_match_timeline tool.
 */
export type tennis_match_timelineOutput = {
  data?: any,
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get detailed point-by-point timeline for a specific tennis match. Returns every point, game, and set with timestamps. Use this for detailed match analysis or live tracking of a specific match. All datetime fields are in UTC.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function tennis_match_timeline(
  sdk: ServerSdk,
  params: tennis_match_timelineParams
): Promise<tennis_match_timelineOutput> {
  return await sdk.callTool("tennis/1.0.0/tennis_match_timeline", params) as tennis_match_timelineOutput;
}

/**
 * The type of the input parameter for tennis_tournament_bracket tool.
 */
export type tennis_tournament_bracketParams = {
  // The season ID from Sportradar. Use tennis_season_schedule with competition_id and year instead for easier access. Example: 'sr:season:98745'.
  season_id: string
}

/**
 * The type of the output of the tennis_tournament_bracket tool.
 */
export type tennis_tournament_bracketOutput = {
  data?: any,
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get the tournament bracket/draw for a specific tennis season. Returns the full bracket structure with all rounds, matches, and results. Use this to display tournament draws and track progression.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function tennis_tournament_bracket(
  sdk: ServerSdk,
  params: tennis_tournament_bracketParams
): Promise<tennis_tournament_bracketOutput> {
  return await sdk.callTool("tennis/1.0.0/tennis_tournament_bracket", params) as tennis_tournament_bracketOutput;
}

/**
 * The type of the input parameter for tennis_rankings tool.
 */
export type tennis_rankingsParams = {
  // The ranking type: 'atp' for men's rankings, 'wta' for women's rankings.
  ranking_type?: ('atp' | 'wta')
}

/**
 * The type of the output of the tennis_rankings tool.
 */
export type tennis_rankingsOutput = {
  data?: any,
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get current tennis player rankings. Returns ATP and WTA singles and doubles rankings with player names, ranking points, and movement. Use this for leaderboard displays.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function tennis_rankings(
  sdk: ServerSdk,
  params: tennis_rankingsParams
): Promise<tennis_rankingsOutput> {
  return await sdk.callTool("tennis/1.0.0/tennis_rankings", params) as tennis_rankingsOutput;
}

/**
 * The type of the input parameter for tennis_race_rankings tool.
 */
export type tennis_race_rankingsParams = {
  // The ranking type: 'atp' for men's race, 'wta' for women's race.
  ranking_type?: ('atp' | 'wta')
}

/**
 * The type of the output of the tennis_race_rankings tool.
 */
export type tennis_race_rankingsOutput = {
  data?: any,
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get tennis race rankings (year-to-date points). Returns ATP Race to Turin and WTA Race to Finals rankings. These rankings determine qualification for year-end championships.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function tennis_race_rankings(
  sdk: ServerSdk,
  params: tennis_race_rankingsParams
): Promise<tennis_race_rankingsOutput> {
  return await sdk.callTool("tennis/1.0.0/tennis_race_rankings", params) as tennis_race_rankingsOutput;
}

/**
 * The type of the input parameter for tennis_player_profile tool.
 */
export type tennis_player_profileParams = {
  // The competitor/player ID from Sportradar. Example: 'sr:competitor:14882' for Novak Djokovic.
  competitor_id: string
}

/**
 * The type of the output of the tennis_player_profile tool.
 */
export type tennis_player_profileOutput = {
  data?: any,
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get detailed profile for a tennis player. Returns biographical info, career statistics, recent results, and tournament history.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function tennis_player_profile(
  sdk: ServerSdk,
  params: tennis_player_profileParams
): Promise<tennis_player_profileOutput> {
  return await sdk.callTool("tennis/1.0.0/tennis_player_profile", params) as tennis_player_profileOutput;
}

/**
 * The type of the input parameter for tennis_current_schedule tool.
 */
export type tennis_current_scheduleParams = {
  // The competition ID from Sportradar (obtained from tennis_competitions). Example: 'sr:competition:2567' for Australian Open Men Singles.
  competition_id: string
}

/**
 * The type of the output of the tennis_current_schedule tool.
 */
export type tennis_current_scheduleOutput = {
  data?: any,
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get the schedule for a tennis competition's current season WITHOUT needing to specify a year. Automatically uses the current tennis season year. Returns all matches with dates, players, scores, and status. Top competitions: Australian Open Men Singles (sr:competition:2567), French Open Men Singles (sr:competition:2573), Wimbledon Men Singles (sr:competition:2581), US Open Men Singles (sr:competition:2577).
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function tennis_current_schedule(
  sdk: ServerSdk,
  params: tennis_current_scheduleParams
): Promise<tennis_current_scheduleOutput> {
  return await sdk.callTool("tennis/1.0.0/tennis_current_schedule", params) as tennis_current_scheduleOutput;
}


