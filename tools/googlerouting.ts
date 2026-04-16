import type { ServerSdk } from "@dev-agents/sdk-server";

/**
 * This file is auto-generated. DO NOT modify directly.
 * Any changes will be overwritten when the code is regenerated.
 */

export const SERVER_INFO = {
   serverName: "googlerouting",
   serverVersion: "1.0.0",
   description: "Get travel directions, including way points, with optional traffic awareness. Also includes transit planning tool.",
} as const;

/**
 * The type of the input parameter for computeRoute tool.
 */
export type computeRouteParams = {
  // Unit system for display (affects localized text only, distanceMeters is always metric)
  units?: ('METRIC' | 'IMPERIAL'),
  // Starting location. Accepts: address string (e.g., '1600 Amphitheatre Parkway, Mountain View, CA'), lat/lng (e.g., '37.4,-122.0'), or place ID (e.g., 'ChIJ...' or 'place_id:ChIJ...')
  origin: string,
  // Optional intermediate stops (up to 25). Each accepts: address, lat/lng, or place ID. Visited in order unless optimizeWaypointOrder is true.
  waypoints?: Array<string>,
  // Avoid toll roads
  avoidTolls?: boolean,
  // Mode of transportation. DRIVE for car, WALK for walking, BICYCLE for biking, TWO_WHEELER for motorcycle/scooter
  travelMode?: ('DRIVE' | 'WALK' | 'BICYCLE' | 'TWO_WHEELER'),
  // Ending location. Same formats as origin: address, lat/lng, or place ID
  destination: string,
  // Avoid ferries
  avoidFerries?: boolean,
  // Avoid highways
  avoidHighways?: boolean,
  // Departure time in ISO 8601 format (e.g., '2026-01-25T09:00:00Z'). If not specified, uses current time. Used for traffic calculations.
  departureTime?: string,
  // Traffic awareness. TRAFFIC_AWARE (default) balances accuracy and speed. TRAFFIC_AWARE_OPTIMAL provides best accuracy but higher latency. TRAFFIC_UNAWARE ignores traffic (faster, cheaper). Only applies to DRIVE and TWO_WHEELER modes.
  routingPreference?: ('TRAFFIC_UNAWARE' | 'TRAFFIC_AWARE' | 'TRAFFIC_AWARE_OPTIMAL'),
  // If true and waypoints are provided, Google will reorder them for the most efficient route. The optimized order is returned in optimizedWaypointOrder.
  optimizeWaypointOrder?: boolean
}

/**
 * The type of the output of the computeRoute tool.
 */
export type computeRouteOutput = {
  error?: {
    type: string,
    message: string
  },
  route?: {
    legs?: Array<{
      steps?: Array<{
        duration?: string,
        instruction?: string,
        distanceMeters?: number
      }>,
      duration?: string,
      distanceMeters?: number,
      staticDuration?: string
    }>,
    duration?: string,
    warnings?: Array<string>,
    description?: string,
    distanceMeters?: number,
    staticDuration?: string,
    encodedPolyline?: string
  },
  success: boolean,
  fetchedAt: string,
  fallbackInfo?: {
    reason?: string,
    routingMode?: string
  },
  // Optimized order of waypoints (only present if optimizeWaypointOrder was true)
  optimizedWaypointOrder?: Array<number>
}

/**
 * Get directions between two or more locations. Supports driving, walking, bicycling, and two-wheeler modes. Can include intermediate waypoints for multi-stop routes. Returns distance, duration, encoded polyline for map display, and turn-by-turn directions. Use getTransitRoute for public transit.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function computeRoute(
  sdk: ServerSdk,
  params: computeRouteParams
): Promise<computeRouteOutput> {
  return await sdk.callTool("googlerouting/1.0.0/computeRoute", params) as computeRouteOutput;
}

/**
 * The type of the input parameter for getTransitRoute tool.
 */
export type getTransitRouteParams = {
  units?: ('METRIC' | 'IMPERIAL'),
  // Starting location. Accepts: address, lat/lng, or place ID
  origin: string,
  // Desired arrival time in ISO 8601 format. Cannot be used with departureTime.
  arrivalTime?: string,
  // Destination. Accepts: address, lat/lng, or place ID
  destination: string,
  // Departure time in ISO 8601 format (e.g., '2026-01-25T09:00:00Z'). If neither departure nor arrival time is set, uses current time.
  departureTime?: string,
  // Preferred transit modes. If not specified, all modes are considered. Options: BUS, SUBWAY, TRAIN, LIGHT_RAIL, RAIL
  transitPreferences?: Array<('BUS' | 'SUBWAY' | 'TRAIN' | 'LIGHT_RAIL' | 'RAIL')>
}

/**
 * The type of the output of the getTransitRoute tool.
 */
export type getTransitRouteOutput = {
  error?: {
    type: string,
    message: string
  },
  route?: {
    legs?: Array<{
      steps?: Array<{
        duration?: string,
        travelMode?: string,
        instruction?: string,
        distanceMeters?: number,
        transitDetails?: {
          headsign?: string,
          lineName?: string,
          stopCount?: number,
          agencyName?: string,
          arrivalStop?: string,
          arrivalTime?: string,
          vehicleType?: string,
          departureStop?: string,
          departureTime?: string,
          lineShortName?: string
        }
      }>,
      duration?: string,
      distanceMeters?: number
    }>,
    duration?: string,
    warnings?: Array<string>,
    description?: string,
    distanceMeters?: number,
    encodedPolyline?: string
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get public transit directions including buses, subways, trains, and ferries. Returns detailed transit information including line names, departure times, and transfer instructions.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function getTransitRoute(
  sdk: ServerSdk,
  params: getTransitRouteParams
): Promise<getTransitRouteOutput> {
  return await sdk.callTool("googlerouting/1.0.0/getTransitRoute", params) as getTransitRouteOutput;
}


