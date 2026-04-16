import type { ServerSdk } from "@dev-agents/sdk-server";

/**
 * This file is auto-generated. DO NOT modify directly.
 * Any changes will be overwritten when the code is regenerated.
 */

export const SERVER_INFO = {
   serverName: "instacart",
   serverVersion: "1.0.0",
   description: "Manage your shopping list on Instacart",
} as const;

/**
 * The type of the input parameter for create_recipe tool.
 */
export type create_recipeParams = {
  // Title of the recipe (required)
  title: string,
  // Author of the recipe
  author?: string,
  // Number of servings the recipe makes
  servings?: number,
  // URL of the recipe image (500x500 pixels)
  image_url?: string,
  // List of ingredients (at least one required)
  ingredients: Array<{
    name: string,
    unit?: string,
    quantity?: number,
    displayText?: string
  }>,
  // Cooking time in minutes
  cooking_time?: number,
  // List of instructions for preparing the recipe
  instructions?: Array<string>
}

/**
 * The type of the output of the create_recipe tool.
 */
export type create_recipeOutput = any

/**
 * Create a recipe page on Instacart Marketplace  Note: Quantities specified are approximate and may be interpreted differently by Instacart. Users should review their Instacart cart to confirm quantities and make any necessary adjustments before checkout.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function create_recipe(
  sdk: ServerSdk,
  params: create_recipeParams
): Promise<create_recipeOutput> {
  return await sdk.callTool("instacart/1.0.0/create-recipe", params) as create_recipeOutput;
}

/**
 * The type of the input parameter for create_shopping_list tool.
 */
export type create_shopping_listParams = {
  // Title of the shopping list (required)
  title: string,
  // URL of the shopping list image (500x500 pixels)
  image_url?: string,
  // List of line items (at least one required)
  lineItems: Array<{
    name: string,
    unit?: string,
    quantity?: number,
    displayText?: string
  }>,
  // Number of days the shopping list expires in. If not provided, the shopping list will never expire.
  expires_in?: number,
  // List of instructions for preparing the shopping list
  instructions?: Array<string>,
  landingPageConfiguration?: {
    enablePantryItems?: boolean,
    partnerLinkbackUrl?: string
  }
}

/**
 * The type of the output of the create_shopping_list tool.
 */
export type create_shopping_listOutput = any

/**
 * Create a shopping list page on Instacart Marketplace  Note: Quantities specified are approximate and may be interpreted differently by Instacart. Users should review their Instacart cart to confirm quantities and make any necessary adjustments before checkout.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function create_shopping_list(
  sdk: ServerSdk,
  params: create_shopping_listParams
): Promise<create_shopping_listOutput> {
  return await sdk.callTool("instacart/1.0.0/create-shopping-list", params) as create_shopping_listOutput;
}


