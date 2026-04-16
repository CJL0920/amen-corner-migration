import type { ServerSdk } from "@dev-agents/sdk-server";

/**
 * This file is auto-generated. DO NOT modify directly.
 * Any changes will be overwritten when the code is regenerated.
 */

export const SERVER_INFO = {
   serverName: "F1",
   serverVersion: "1.1.0",
   description: "Formula 1 data and live updates",
} as const;

/**
 * The type of the input parameter for f1_seasons tool.
 */
export type f1_seasonsParams = {

}

/**
 * The type of the output of the f1_seasons tool.
 */
export type f1_seasonsOutput = {
  data?: any,
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get list of Formula 1 seasons from 2007-present. Returns season IDs, descriptions, start/end dates. Use the season ID (stage_id) to get the schedule for a specific season. Most recent season: Formula 1 2025 (sr:stage:1189123).
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function f1_seasons(
  sdk: ServerSdk,
  params: f1_seasonsParams
): Promise<f1_seasonsOutput> {
  return await sdk.callTool("F1/1.1.0/f1_seasons", params) as f1_seasonsOutput;
}

/**
 * The type of the input parameter for f1_stage_schedule tool.
 */
export type f1_stage_scheduleParams = {
  // The stage ID (e.g., 'sr:stage:1189123' for F1 2025 season, or 'sr:stage:1189125' for Australian GP 2025). Get season IDs from f1_seasons tool.
  stage_id: string
}

/**
 * The type of the output of the f1_stage_schedule tool.
 */
export type f1_stage_scheduleOutput = {
  data?: any,
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get schedule for a Formula 1 season or event. Returns all Grand Prix events with practice sessions, qualifying, and race details including venue info, status, weather, and timestamps. Use this to see all races in a season or get detailed event information. Pass a season stage_id (from f1_seasons) to get the full season calendar, or an event stage_id to get details for a specific Grand Prix.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function f1_stage_schedule(
  sdk: ServerSdk,
  params: f1_stage_scheduleParams
): Promise<f1_stage_scheduleOutput> {
  return await sdk.callTool("F1/1.1.0/f1_stage_schedule", params) as f1_stage_scheduleOutput;
}

/**
 * The type of the input parameter for f1_stage_summary tool.
 */
export type f1_stage_summaryParams = {
  // The stage ID for a specific race, qualifying, or practice session (e.g., 'sr:stage:1189139' for Australian GP 2025 Race). Get stage IDs from f1_stage_schedule tool.
  stage_id: string
}

/**
 * The type of the output of the f1_stage_summary tool.
 */
export type f1_stage_summaryOutput = {
  data?: any,
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get detailed summary for a Formula 1 race, qualifying session, or practice. Returns comprehensive results including driver positions, lap times, team info, race status, weather conditions, and venue details. Use this to get race results, qualifying outcomes, or practice session data. Very short 1-second cache for live events.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function f1_stage_summary(
  sdk: ServerSdk,
  params: f1_stage_summaryParams
): Promise<f1_stage_summaryOutput> {
  return await sdk.callTool("F1/1.1.0/f1_stage_summary", params) as f1_stage_summaryOutput;
}

/**
 * The type of the input parameter for f1_current_schedule tool.
 */
export type f1_current_scheduleParams = {

}

/**
 * The type of the output of the f1_current_schedule tool.
 */
export type f1_current_scheduleOutput = {
  data?: any,
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get the schedule for the current Formula 1 season WITHOUT needing a stage_id. Automatically finds the current season. Returns all Grand Prix events with practice sessions, qualifying, and race details including venue info, status, weather, and timestamps. This is the easiest way to see the F1 calendar — no need to call f1_seasons first.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function f1_current_schedule(
  sdk: ServerSdk,
  params: f1_current_scheduleParams
): Promise<f1_current_scheduleOutput> {
  return await sdk.callTool("F1/1.1.0/f1_current_schedule", params) as f1_current_scheduleOutput;
}


