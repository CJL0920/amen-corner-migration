import type { ServerSdk } from "@dev-agents/sdk-server";

/**
 * This file is auto-generated. DO NOT modify directly.
 * Any changes will be overwritten when the code is regenerated.
 */

export const SERVER_INFO = {
   serverName: "wolfram",
   serverVersion: "1.0.0",
   description: "Wolfram|Alpha computational queries, mathematical calculations, scientific data lookups, and factual knowledge retrieval",
} as const;

/**
 * The type of the input parameter for wolframAlphaQuery tool.
 */
export type wolframAlphaQueryParams = {
  input: string
}

/**
 * The type of the output of the wolframAlphaQuery tool.
 */
export type wolframAlphaQueryOutput = {
  error?: {
    type: string,
    message: string
  },
  query?: string,
  result?: string,
  success: boolean,
  fetchedAt: string
}

/**
 * Query Wolfram Alpha with natural language and return the LLM API response.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function wolframAlphaQuery(
  sdk: ServerSdk,
  params: wolframAlphaQueryParams
): Promise<wolframAlphaQueryOutput> {
  return await sdk.callTool("wolfram/1.0.0/wolframAlphaQuery", params) as wolframAlphaQueryOutput;
}


