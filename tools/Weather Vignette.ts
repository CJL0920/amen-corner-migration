import type { ServerSdk } from "@dev-agents/sdk-server";

/**
 * This file is auto-generated. DO NOT modify directly.
 * Any changes will be overwritten when the code is regenerated.
 */

export const SERVER_INFO = {
   serverName: "Weather Vignette",
   serverVersion: "1.0.3",
   description: "weathervignette - An AI video generation service that creates artistic weather vignettes\n\n  What it does:\n\n  The weathervignette MCP server generates short artistic videos (vignettes) that blend:\n  1. Location-specific landmarks - Recognizable features of the specified city\n  2. Current weather conditions - Visual representation of weather (sun, rain, clouds, snow, etc.)\n  3. Artistic style - One of 5 styles: painterly, photorealistic, abstract, watercolor, or minimalist",
} as const;

/**
 * The type of the input parameter for get_weather_video tool.
 */
export type get_weather_videoParams = {
  // City name (e.g., 'San Francisco')
  city: string,
  // Art style for the video: painterly (impressionist painting), photorealistic (professional photography), abstract (Matisse-inspired), watercolor (soft painting), or minimalist (clean modern design)
  style: ('painterly' | 'photorealistic' | 'abstract' | 'watercolor' | 'minimalist'),
  // State or region (e.g., 'CA', 'California')
  region: string,
  // Country name or 2-letter code (e.g., 'US', 'United States')
  country: string,
  // Weather condition in lowercase (e.g., 'sunny', 'cloudy', 'rainy'). Must be a valid WeatherAPI condition.
  conditions: string
}

/**
 * The type of the output of the get_weather_video tool.
 */
export type get_weather_videoOutput = {
  // Status of the video generation
  status: ('completed' | 'processing'),
  // Human-readable message about the status
  message: string,
  // URL of the first frame image
  imageUrl?: string,
  // Ticket ID for tracking video generation (only present when status is processing)
  ticketId?: string,
  // URL of the completed video (only present when status is completed)
  videoUrl?: string
}

/**
 * Get or create a weather video for a specific location, weather condition, and artistic style. Returns a ticket for tracking video generation progress.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function get_weather_video(
  sdk: ServerSdk,
  params: get_weather_videoParams
): Promise<get_weather_videoOutput> {
  return await sdk.callTool("Weather Vignette/1.0.3/get_weather_video", params) as get_weather_videoOutput;
}

/**
 * The type of the input parameter for check_video_status tool.
 */
export type check_video_statusParams = {
  // The ticket ID returned from get_weather_video
  ticketId: string
}

/**
 * The type of the output of the check_video_status tool.
 */
export type check_video_statusOutput = {
  // Error message (only present when status is failed)
  error?: string,
  // Current status of the video generation
  status: ('completed' | 'processing' | 'failed'),
  // Human-readable message about the status
  message: string,
  // URL of the first frame image
  imageUrl?: string,
  // URL of the completed video (only present when status is completed)
  videoUrl?: string
}

/**
 * Check the status of an in-progress video generation using the ticket ID.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function check_video_status(
  sdk: ServerSdk,
  params: check_video_statusParams
): Promise<check_video_statusOutput> {
  return await sdk.callTool("Weather Vignette/1.0.3/check_video_status", params) as check_video_statusOutput;
}


