import type { ServerSdk } from "@dev-agents/sdk-server";

/**
 * This file is auto-generated. DO NOT modify directly.
 * Any changes will be overwritten when the code is regenerated.
 */

export const SERVER_INFO = {
   serverName: "nanobananapro",
   serverVersion: "1.0.0",
   description: "Generate compelling visuals/infographics and more via Sidekick or your agents",
} as const;

/**
 * The type of the input parameter for generateImageNBPro tool.
 */
export type generateImageNBProParams = {
  // The prompt to generate an image from using NanoBanana Pro. For realistic images, use photography terms. Mention camera angles, lens types, lighting, and fine details to guide the model toward a photorealistic result. To create stickers, icons, or assets, be explicit about the style and request a transparent background.
  prompt: string,
  // The aspect ratio of the generated image. Options: 1:1 (square), 2:3, 3:2, 3:4, 4:3, 4:5, 5:4, 9:16 (portrait), 16:9 (landscape), 21:9 (ultra-wide). Defaults to 1:1 if not specified.
  aspectRatio?: ('1:1' | '2:3' | '3:2' | '3:4' | '4:3' | '4:5' | '5:4' | '9:16' | '16:9' | '21:9')
}

/**
 * The type of the output of the generateImageNBPro tool.
 */
export type generateImageNBProOutput = {
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  imageUrl?: string
}

/**
 * Generate an image using the NanoBanana Pro model based on a descriptive prompt. This model offers advanced image generation capabilities with support for various aspect ratios and styles.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function generateImageNBPro(
  sdk: ServerSdk,
  params: generateImageNBProParams
): Promise<generateImageNBProOutput> {
  return await sdk.callTool("nanobananapro/1.0.0/generateImageNBPro", params) as generateImageNBProOutput;
}

/**
 * The type of the input parameter for imagePlusTextToImageNBPro tool.
 */
export type imagePlusTextToImageNBProParams = {
  // The text prompt describing how to transform or modify the input image(s). Be specific about the desired changes, style, or modifications.
  prompt: string,
  // The URL(s) of the input image(s) to use as a base for generation. Can be a single URL string or an array of URL strings for multiple images.
  imageUrl: (string | Array<string>),
  // The aspect ratio of the generated image. Options: 1:1 (square), 2:3, 3:2, 3:4, 4:3, 4:5, 5:4, 9:16 (portrait), 16:9 (landscape), 21:9 (ultra-wide). Defaults to matching the input image aspect ratio if not specified.
  aspectRatio?: ('1:1' | '2:3' | '3:2' | '3:4' | '4:3' | '4:5' | '5:4' | '9:16' | '16:9' | '21:9')
}

/**
 * The type of the output of the imagePlusTextToImageNBPro tool.
 */
export type imagePlusTextToImageNBProOutput = {
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  imageUrl?: string
}

/**
 * Generate a new image using NanoBanana Pro based on one or more input images and a text prompt. This performs image-to-image generation, modifying or transforming the input image(s) according to the text instructions.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function imagePlusTextToImageNBPro(
  sdk: ServerSdk,
  params: imagePlusTextToImageNBProParams
): Promise<imagePlusTextToImageNBProOutput> {
  return await sdk.callTool("nanobananapro/1.0.0/imagePlusTextToImageNBPro", params) as imagePlusTextToImageNBProOutput;
}


