import type { ServerSdk } from "@dev-agents/sdk-server";

/**
 * This file is auto-generated. DO NOT modify directly.
 * Any changes will be overwritten when the code is regenerated.
 */

export const SERVER_INFO = {
   serverName: "nhl",
   serverVersion: "1.0.0",
   description: "NHL data & live updates",
} as const;

/**
 * The type of the input parameter for nhl_daily_schedule tool.
 */
export type nhl_daily_scheduleParams = {
  // Date in YYYY-MM-DD format (e.g., '2025-10-08'). If not provided, defaults to today.
  date?: string
}

/**
 * The type of the output of the nhl_daily_schedule tool.
 */
export type nhl_daily_scheduleOutput = {
  data?: any,
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get NHL games scheduled for a specific date. Returns games with status (scheduled/inprogress/closed), scores, times, venues, and broadcast info. Best for checking today's games or live scores. Very short 10-second cache for real-time updates. All datetime fields are in UTC.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function nhl_daily_schedule(
  sdk: ServerSdk,
  params: nhl_daily_scheduleParams
): Promise<nhl_daily_scheduleOutput> {
  return await sdk.callTool("nhl/1.0.0/nhl_daily_schedule", params) as nhl_daily_scheduleOutput;
}

/**
 * The type of the input parameter for nhl_season_schedule tool.
 */
export type nhl_season_scheduleParams = {
  // Optional: Team alias to filter results. If not provided, returns full schedule. Common aliases: ANA (Ducks), ARI (Coyotes), BOS (Bruins), BUF (Sabres), CGY (Flames), CAR (Hurricanes), CHI (Blackhawks), COL (Avalanche), CBJ (Blue Jackets), DAL (Stars), DET (Red Wings), EDM (Oilers), FLA (Panthers), LAK (Kings), MIN (Wild), MTL (Canadiens), NSH (Predators), NJD (Devils), NYI (Islanders), NYR (Rangers), OTT (Senators), PHI (Flyers), PIT (Penguins), SJS (Sharks), SEA (Kraken), STL (Blues), TBL (Lightning), TOR (Maple Leafs), VAN (Canucks), VGK (Golden Knights), WSH (Capitals), WPG (Jets).
  team_alias?: string,
  // Season type: PRE (Preseason), REG (Regular Season), PST (Postseason/Playoffs). Defaults to REG.
  season_type?: ('PRE' | 'REG' | 'PST'),
  // The season year (e.g., 2025, 2024). If not provided, defaults to current year.
  season_year?: number
}

/**
 * The type of the output of the nhl_season_schedule tool.
 */
export type nhl_season_scheduleOutput = {
  data?: any,
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get full NHL season schedule. Returns games with dates, times, teams, venues, scores, and game status. IMPORTANT: STRONGLY recommended to use the team_alias parameter to filter by team - this significantly reduces response size and improves performance. 10-second cache for real-time updates. All datetime fields are in UTC.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function nhl_season_schedule(
  sdk: ServerSdk,
  params: nhl_season_scheduleParams
): Promise<nhl_season_scheduleOutput> {
  return await sdk.callTool("nhl/1.0.0/nhl_season_schedule", params) as nhl_season_scheduleOutput;
}

/**
 * The type of the input parameter for nhl_game_boxscore tool.
 */
export type nhl_game_boxscoreParams = {
  // The unique game ID from Sportradar (obtained from the schedule). Format is typically a UUID.
  game_id: string
}

/**
 * The type of the output of the nhl_game_boxscore tool.
 */
export type nhl_game_boxscoreOutput = {
  data?: any,
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get detailed game boxscore with player stats, team scores by period, leaders, and current game state. Returns comprehensive statistics including goals, assists, shots, saves, penalties, and more. Real-time updates for live games (10-second cache). All datetime fields are in UTC.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function nhl_game_boxscore(
  sdk: ServerSdk,
  params: nhl_game_boxscoreParams
): Promise<nhl_game_boxscoreOutput> {
  return await sdk.callTool("nhl/1.0.0/nhl_game_boxscore", params) as nhl_game_boxscoreOutput;
}

/**
 * The type of the input parameter for nhl_season_standings tool.
 */
export type nhl_season_standingsParams = {
  // Season type: PRE (Preseason), REG (Regular Season), PST (Postseason). Defaults to REG.
  season_type?: ('PRE' | 'REG' | 'PST'),
  // The season year (e.g., 2025, 2024). If not provided, defaults to current year.
  season_year?: number
}

/**
 * The type of the output of the nhl_season_standings tool.
 */
export type nhl_season_standingsOutput = {
  data?: any,
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get NHL season standings organized by conference and division. Returns wins, losses, overtime losses, points, goals for/against, streaks, and various records (home/road, conference, division, last 10 games). Updated every 2 minutes after game completion.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function nhl_season_standings(
  sdk: ServerSdk,
  params: nhl_season_standingsParams
): Promise<nhl_season_standingsOutput> {
  return await sdk.callTool("nhl/1.0.0/nhl_season_standings", params) as nhl_season_standingsOutput;
}

/**
 * The type of the input parameter for nhl_team_profile tool.
 */
export type nhl_team_profileParams = {
  // The unique team ID from Sportradar (obtained from the schedule or standings). Format is typically a UUID.
  team_id: string
}

/**
 * The type of the output of the nhl_team_profile tool.
 */
export type nhl_team_profileOutput = {
  data?: any,
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get comprehensive NHL team profile including franchise information, active roster, coaches, venue details, and team metadata. Returns detailed player information (name, position, jersey number, nationality), team colors, and venue information.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function nhl_team_profile(
  sdk: ServerSdk,
  params: nhl_team_profileParams
): Promise<nhl_team_profileOutput> {
  return await sdk.callTool("nhl/1.0.0/nhl_team_profile", params) as nhl_team_profileOutput;
}


