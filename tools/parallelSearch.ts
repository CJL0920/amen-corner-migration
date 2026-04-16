import type { ServerSdk } from "@dev-agents/sdk-server";

/**
 * This file is auto-generated. DO NOT modify directly.
 * Any changes will be overwritten when the code is regenerated.
 */

export const SERVER_INFO = {
   serverName: "parallelSearch",
   serverVersion: "1.4.0",
   description: "LLM-optimized search for agents & Sidekick",
} as const;

/**
 * The type of the input parameter for search tool.
 */
export type searchParams = {
  // Search mode: 'one-shot' for comprehensive results (default), 'agentic' for token-efficient multi-step workflows
  mode?: ('one-shot' | 'agentic'),
  // Natural-language description of what you're searching for. Include context, preferred sources, and freshness requirements.
  objective: string,
  // Maximum number of results to return (1-20, default: 10)
  max_results?: number,
  // Optional keyword search queries to guide the search.
  search_queries?: Array<string>,
  // Exclude results from these domains
  exclude_domains?: Array<string>,
  // Restrict results to these domains (e.g., ['example.com', '.gov', '.edu'])
  include_domains?: Array<string>,
  // Optional upper bound on total characters across all results.
  max_chars_total?: number,
  // Optional upper bound on characters per result.
  max_chars_per_result?: number
}

/**
 * The type of the output of the search tool.
 */
export type searchOutput = {
  // Error information if search failed
  error?: ({
    type: string,
    message: string
  } | null),
  // Usage metrics for the search
  usage?: (Array<{
    name: string,
    count: number
  }> | null),
  // Array of search results ordered by relevance
  results?: (Array<{
    url: string,
    title?: (string | null),
    excerpts?: (Array<string> | null),
    publish_date?: (string | null)
  }> | null),
  success: boolean,
  // Any warnings from the search
  warnings?: (Array<{
    type: string,
    message: string
  }> | null),
  // ISO timestamp of when search completed
  fetchedAt: string,
  // Parallel search ID
  search_id?: (string | null),
  // Whether results were truncated to fit token limit
  truncated?: boolean,
  // Number of results removed due to token limit truncation
  results_removed?: number
}

/**
 * AI-powered web search using Parallel's Search API.  **KEY FEATURES**: - LLM-optimized excerpts ranked by reasoning utility, not engagement - Single-hop resolution of complex multi-topic queries - Token-efficient results for agentic workflows - Source policy controls for domain filtering  **MODES**: - one-shot: Comprehensive results with longer excerpts for direct answers (default) - agentic: Concise, token-efficient results for multi-step workflows  **PARAMETERS**: - objective: Natural language description of what you're searching for (required) - search_queries: Optional keyword queries to guide the search - mode: "one-shot" or "agentic" (default: "one-shot") - max_results: Number of results to return (1-20, default: 10) - source_policy: Optional domain filtering (include_domains, exclude_domains)
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function search(
  sdk: ServerSdk,
  params: searchParams
): Promise<searchOutput> {
  return await sdk.callTool("parallelSearch/1.4.0/search", params) as searchOutput;
}

/**
 * The type of the input parameter for extract tool.
 */
export type extractParams = {
  // URLs to extract content from (1-10 URLs)
  urls: Array<string>,
  // Include excerpts relevant to the objective (default: true)
  excerpts?: boolean,
  // Specific objective to focus excerpts (e.g., 'What is the founding date?' not 'Tell me about this company')
  objective?: string,
  // Include full page content (default: false)
  full_content?: boolean
}

/**
 * The type of the output of the extract tool.
 */
export type extractOutput = {
  // Error information if extraction failed
  error?: ({
    type: string,
    message: string
  } | null),
  // Extraction errors for failed URLs
  errors?: (Array<{
    url: string,
    content?: (string | null),
    error_type: string,
    http_status_code?: (number | null)
  }> | null),
  // Successful extraction results
  results?: (Array<{
    url: string,
    title?: (string | null),
    excerpts?: (Array<string> | null),
    full_content?: (string | null),
    publish_date?: (string | null)
  }> | null),
  success: boolean,
  // Any warnings from the extraction
  warnings?: (Array<{
    type: string,
    message: string
  }> | null),
  // ISO timestamp of when extraction completed
  fetchedAt: string,
  // Whether results were truncated to fit token limit
  truncated?: boolean,
  // Parallel extract ID
  extract_id?: (string | null),
  // Number of results removed due to token limit truncation
  results_removed?: number
}

/**
 * Extract content from specific web URLs using Parallel's Extract API.  **BEST PRACTICES**: - Always provide a specific, focused objective to get relevant excerpts - Broad objectives return too much content; be precise about what you need - Example good objective: "What is the company's revenue for Q3 2024?" - Example bad objective: "What is interesting about this page?"  **USE CASES**: - Extract specific facts or data points from known URLs - Get targeted excerpts answering a specific question - Retrieve full page content when you need everything  **PARAMETERS**: - urls: Array of URLs to extract content from (required) - objective: Search objective to focus excerpts (highly recommended for useful results) - excerpts: Include relevant excerpts (default: true) - full_content: Include full page content (default: false)
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function extract(
  sdk: ServerSdk,
  params: extractParams
): Promise<extractOutput> {
  return await sdk.callTool("parallelSearch/1.4.0/extract", params) as extractOutput;
}


