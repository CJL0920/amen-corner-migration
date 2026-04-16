import type { ServerSdk } from "@dev-agents/sdk-server";

/**
 * This file is auto-generated. DO NOT modify directly.
 * Any changes will be overwritten when the code is regenerated.
 */

export const SERVER_INFO = {
   serverName: "imageunderstanding",
   serverVersion: "1.0.0",
   description: "Performs a wide range of image processing and computer vision tasks including but not limited to image captioning, classification, and visual question answering",
} as const;

/**
 * The type of the input parameter for understandImage tool.
 */
export type understandImageParams = {
  // The question or instruction for analyzing the image. Be specific about what aspects you want to understand (e.g., objects, text, scene description, colors, etc.).
  prompt: string,
  // The URL of the image to analyze and understand
  imageUrl: string
}

/**
 * The type of the output of the understandImage tool.
 */
export type understandImageOutput = {
  error?: {
    type: string,
    message: string
  },
  // Whether the image analysis completed successfully.
  success: boolean,
  // The analysis result in markdown format. May include headers, lists, and other markdown formatting.
  analysis?: string
}

/**
 * Analyze and understand an image using AI. Provide an image URL and a text prompt describing what you want to know about the image (e.g., 'What objects are in this image?', 'Describe this scene', 'What text is visible?'). Returns the analysis as markdown.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function understandImage(
  sdk: ServerSdk,
  params: understandImageParams
): Promise<understandImageOutput> {
  return await sdk.callTool("imageunderstanding/1.0.0/understandImage", params) as understandImageOutput;
}


