import type { ServerSdk } from "@dev-agents/sdk-server";

/**
 * This file is auto-generated. DO NOT modify directly.
 * Any changes will be overwritten when the code is regenerated.
 */

export const SERVER_INFO = {
   serverName: "marketdata",
   serverVersion: "1.1.0",
   description: "Market data, for US Stocks, including news",
} as const;

/**
 * The type of the input parameter for get_aggs tool.
 */
export type get_aggsParams = {
  // The end date in YYYY-MM-DD format or Unix timestamp
  to: string,
  // The start date in YYYY-MM-DD format or Unix timestamp
  from: string,
  // Sort the results by timestamp (default: asc)
  sort?: ('asc' | 'desc'),
  // Limits the number of base aggregates queried (max 50000)
  limit?: number,
  // The ticker symbol to get aggregates for (e.g., AAPL, MSFT, BTC-USD)
  ticker: string,
  // Whether or not the results are adjusted for splits (default: true)
  adjusted?: boolean,
  // The size of the time window
  timespan: ('minute' | 'hour' | 'day' | 'week' | 'month' | 'quarter' | 'year'),
  // The size of the timespan multiplier (e.g., 1 for 1 day, 5 for 5 minutes)
  multiplier: number
}

/**
 * The type of the output of the get_aggs tool.
 */
export type get_aggsOutput = {
  error?: string,
  ticker?: string,
  results?: Array<{
    c?: number,
    h?: number,
    l?: number,
    n?: number,
    o?: number,
    t?: number,
    v?: number,
    av?: number,
    dv?: string,
    vw?: number,
    dav?: string
  }>,
  success: boolean,
  adjusted?: boolean,
  fetchedAt: string,
  queryCount?: number,
  resultsCount?: number
}

/**
 * Get aggregate bars (OHLC) for a stock ticker over a given date range in custom time window sizes. Use this to get historical price data. Results are cached server-side for 5 minutes — avoid requesting overlapping or adjacent date ranges in separate calls; use a single request covering the full range instead.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function get_aggs(
  sdk: ServerSdk,
  params: get_aggsParams
): Promise<get_aggsOutput> {
  return await sdk.callTool("marketdata/1.1.0/get_aggs", params) as get_aggsOutput;
}

/**
 * The type of the input parameter for get_previous_close_agg tool.
 */
export type get_previous_close_aggParams = {
  // The ticker symbol (e.g., AAPL, MSFT)
  ticker: string,
  // Whether results are adjusted for splits (default: true)
  adjusted?: boolean
}

/**
 * The type of the output of the get_previous_close_agg tool.
 */
export type get_previous_close_aggOutput = {
  error?: string,
  ticker?: string,
  results?: {
    T?: string,
    c?: number,
    h?: number,
    l?: number,
    n?: number,
    o?: number,
    t?: number,
    v?: number,
    av?: number,
    dv?: string,
    vw?: number,
    dav?: string,
    otc?: boolean
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get the previous day's open, high, low, and close (OHLC) for a ticker. Prefer this over get_snapshot_ticker when you only need yesterday's closing price — it is cheaper and cached for 1 hour.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function get_previous_close_agg(
  sdk: ServerSdk,
  params: get_previous_close_aggParams
): Promise<get_previous_close_aggOutput> {
  return await sdk.callTool("marketdata/1.1.0/get_previous_close_agg", params) as get_previous_close_aggOutput;
}

/**
 * The type of the input parameter for get_market_status tool.
 */
export type get_market_statusParams = {

}

/**
 * The type of the output of the get_market_status tool.
 */
export type get_market_statusOutput = {
  error?: string,
  // Overall market status: 'open', 'closed', or 'extended-hours'
  market?: string,
  success: boolean,
  exchanges?: any,
  fetchedAt: string,
  currencies?: any,
  // Current server time in ISO 8601 format
  serverTime?: string
}

/**
 * Get the current trading status of the exchanges and overall financial markets. Returns whether markets are open or closed.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function get_market_status(
  sdk: ServerSdk,
  params: get_market_statusParams
): Promise<get_market_statusOutput> {
  return await sdk.callTool("marketdata/1.1.0/get_market_status", params) as get_market_statusOutput;
}

/**
 * The type of the input parameter for get_market_holidays tool.
 */
export type get_market_holidaysParams = {

}

/**
 * The type of the output of the get_market_holidays tool.
 */
export type get_market_holidaysOutput = {
  error?: string,
  success: boolean,
  holidays?: Array<{
    date?: string,
    name?: string,
    open?: string,
    close?: string,
    status?: string
  }>,
  fetchedAt: string
}

/**
 * Get upcoming market holidays and their dates.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function get_market_holidays(
  sdk: ServerSdk,
  params: get_market_holidaysParams
): Promise<get_market_holidaysOutput> {
  return await sdk.callTool("marketdata/1.1.0/get_market_holidays", params) as get_market_holidaysOutput;
}

/**
 * The type of the input parameter for get_ticker_details tool.
 */
export type get_ticker_detailsParams = {
  // The ticker symbol (e.g., AAPL, MSFT, TSLA)
  ticker: string
}

/**
 * The type of the output of the get_ticker_details tool.
 */
export type get_ticker_detailsOutput = {
  error?: string,
  results?: {
    cik?: string,
    name?: string,
    type?: string,
    active?: boolean,
    locale?: string,
    market?: string,
    ticker?: string,
    address?: any,
    branding?: any,
    sic_code?: string,
    list_date?: string,
    round_lot?: number,
    market_cap?: number,
    description?: string,
    ticker_root?: string,
    delisted_utc?: string,
    homepage_url?: string,
    phone_number?: string,
    currency_name?: string,
    ticker_suffix?: string,
    composite_figi?: string,
    sic_description?: string,
    total_employees?: number,
    primary_exchange?: string,
    share_class_figi?: string,
    weighted_shares_outstanding?: number,
    share_class_shares_outstanding?: number
  },
  success: boolean,
  fetchedAt: string
}

/**
 * Get detailed information about a ticker including company name, market cap, description, and other reference data.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function get_ticker_details(
  sdk: ServerSdk,
  params: get_ticker_detailsParams
): Promise<get_ticker_detailsOutput> {
  return await sdk.callTool("marketdata/1.1.0/get_ticker_details", params) as get_ticker_detailsOutput;
}

/**
 * The type of the input parameter for get_snapshot_ticker tool.
 */
export type get_snapshot_tickerParams = {
  // The ticker symbol to get snapshot for (e.g., AAPL, MSFT, BTC-USD, X:BTCUSD)
  ticker: string
}

/**
 * The type of the output of the get_snapshot_ticker tool.
 */
export type get_snapshot_tickerOutput = {
  day?: {
    c?: number,
    h?: number,
    l?: number,
    n?: number,
    o?: number,
    t?: number,
    v?: number,
    av?: number,
    dv?: string,
    vw?: number,
    dav?: string
  },
  error?: string,
  minute?: {
    c?: number,
    h?: number,
    l?: number,
    n?: number,
    o?: number,
    t?: number,
    v?: number,
    av?: number,
    dv?: string,
    vw?: number,
    dav?: string
  },
  // The ticker symbol
  ticker?: string,
  prevDay?: {
    c?: number,
    h?: number,
    l?: number,
    n?: number,
    o?: number,
    t?: number,
    v?: number,
    av?: number,
    dv?: string,
    vw?: number,
    dav?: string
  },
  success: boolean,
  // Unix timestamp of last update in nanoseconds
  updated?: number,
  fetchedAt: string,
  // Today's absolute price change
  todaysChange?: number,
  // Today's percent price change (e.g., 1.5 means +1.5%)
  todaysChangePerc?: number
}

/**
 * Get a snapshot for a single ticker including today's price change, the current day's aggregate bar, the previous trading day's bar, and the most recent completed minute bar. Note: data is 15 minutes delayed and results are cached server-side for 5 minutes — calling again for the same ticker within that window returns identical data. Do not re-fetch tickers you already retrieved in this conversation. If snapshot data was already provided in your prompt context, do not re-fetch it. For multiple tickers, prefer get_snapshot_ticker_list (batch) which is much more efficient. For yesterday's close only, prefer get_previous_close_agg.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function get_snapshot_ticker(
  sdk: ServerSdk,
  params: get_snapshot_tickerParams
): Promise<get_snapshot_tickerOutput> {
  return await sdk.callTool("marketdata/1.1.0/get_snapshot_ticker", params) as get_snapshot_tickerOutput;
}

/**
 * The type of the input parameter for get_snapshot_ticker_list tool.
 */
export type get_snapshot_ticker_listParams = {
  // Array of ticker symbols (e.g., ['AAPL', 'MSFT', 'GOOGL']). Max 50.
  tickers: Array<string>
}

/**
 * The type of the output of the get_snapshot_ticker_list tool.
 */
export type get_snapshot_ticker_listOutput = {
  error?: string,
  errors?: {

  },
  success: boolean,
  fetchedAt: string,
  // Array of snapshot data for each requested ticker
  snapshots: Array<{
    day?: {
      c?: number,
      h?: number,
      l?: number,
      n?: number,
      o?: number,
      t?: number,
      v?: number,
      av?: number,
      dv?: string,
      vw?: number,
      dav?: string
    },
    minute?: {
      c?: number,
      h?: number,
      l?: number,
      n?: number,
      o?: number,
      t?: number,
      v?: number,
      av?: number,
      dv?: string,
      vw?: number,
      dav?: string
    },
    ticker?: string,
    prevDay?: {
      c?: number,
      h?: number,
      l?: number,
      n?: number,
      o?: number,
      t?: number,
      v?: number,
      av?: number,
      dv?: string,
      vw?: number,
      dav?: string
    },
    updated?: number,
    todaysChange?: number,
    todaysChangePerc?: number
  }>
}

/**
 * Get snapshots for multiple tickers in a single call. STRONGLY PREFERRED over calling get_snapshot_ticker in a loop — use this whenever you need data for 2 or more tickers. Each ticker's result includes today's price change, daily bar, previous day's bar, and most recent minute bar. Data is 15 minutes delayed and cached server-side for 5 minutes per ticker. Max 50 tickers per call.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function get_snapshot_ticker_list(
  sdk: ServerSdk,
  params: get_snapshot_ticker_listParams
): Promise<get_snapshot_ticker_listOutput> {
  return await sdk.callTool("marketdata/1.1.0/get_snapshot_ticker_list", params) as get_snapshot_ticker_listOutput;
}

/**
 * The type of the input parameter for get_snapshot_direction tool.
 */
export type get_snapshot_directionParams = {
  // Get top gainers or losers
  direction: ('gainers' | 'losers'),
  // Include OTC securities in results (default: false)
  include_otc?: boolean
}

/**
 * The type of the output of the get_snapshot_direction tool.
 */
export type get_snapshot_directionOutput = {
  error?: string,
  success: boolean,
  // Array of ticker snapshots with price data, change percentages, and volume information
  tickers?: Array<{
    day?: {
      c?: number,
      h?: number,
      l?: number,
      n?: number,
      o?: number,
      t?: number,
      v?: number,
      av?: number,
      dv?: string,
      vw?: number,
      dav?: string
    },
    minute?: {
      c?: number,
      h?: number,
      l?: number,
      n?: number,
      o?: number,
      t?: number,
      v?: number,
      av?: number,
      dv?: string,
      vw?: number,
      dav?: string
    },
    ticker?: string,
    prevDay?: {
      c?: number,
      h?: number,
      l?: number,
      n?: number,
      o?: number,
      t?: number,
      v?: number,
      av?: number,
      dv?: string,
      vw?: number,
      dav?: string
    },
    updated?: number,
    todaysChange?: number,
    todaysChangePerc?: number
  }>,
  fetchedAt: string
}

/**
 * Get the top gainers or losers in the stock market. Useful for finding trending stocks.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function get_snapshot_direction(
  sdk: ServerSdk,
  params: get_snapshot_directionParams
): Promise<get_snapshot_directionOutput> {
  return await sdk.callTool("marketdata/1.1.0/get_snapshot_direction", params) as get_snapshot_directionOutput;
}

/**
 * The type of the input parameter for list_ticker_news tool.
 */
export type list_ticker_newsParams = {
  // Limit the number of results (default: 10, max: 1000)
  limit?: number,
  // Order of results by published date (default: desc)
  order?: ('asc' | 'desc'),
  // Ticker symbol to get news for (e.g., AAPL). Leave empty for general market news
  ticker?: string
}

/**
 * The type of the output of the list_ticker_news tool.
 */
export type list_ticker_newsOutput = {
  count?: number,
  error?: string,
  results?: Array<{
    id?: string,
    title?: string,
    author?: string,
    amp_url?: string,
    tickers?: Array<string>,
    insights?: Array<{
      ticker?: string,
      sentiment?: string,
      sentiment_reasoning?: string
    }>,
    keywords?: Array<string>,
    image_url?: string,
    publisher?: any,
    article_url?: string,
    description?: string,
    published_utc?: string
  }>,
  success: boolean,
  fetchedAt: string
}

/**
 * Get recent news articles related to a stock ticker or general market news. Returns article title, description, publisher, and URL. Omitting the ticker parameter returns general market news — call once for broad context rather than per-ticker. Results are cached for 10 minutes.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function list_ticker_news(
  sdk: ServerSdk,
  params: list_ticker_newsParams
): Promise<list_ticker_newsOutput> {
  return await sdk.callTool("marketdata/1.1.0/list_ticker_news", params) as list_ticker_newsOutput;
}

/**
 * The type of the input parameter for list_tickers tool.
 */
export type list_tickersParams = {
  // Filter by ticker type (e.g., CS for Common Stock, ETF, etc.)
  type?: string,
  // Limit results (default: 100, max: 1000)
  limit?: number,
  // Filter for only active tickers (default: true)
  active?: boolean,
  // Filter by market type
  market?: ('stocks' | 'crypto' | 'fx' | 'otc' | 'indices'),
  // Search for tickers by company name or symbol (e.g., 'Apple', 'Microsoft', 'AAPL')
  search?: string
}

/**
 * The type of the output of the list_tickers tool.
 */
export type list_tickersOutput = {
  count?: number,
  error?: string,
  results?: Array<{
    cik?: string,
    name?: string,
    type?: string,
    active?: boolean,
    locale?: string,
    market?: string,
    ticker?: string,
    currency_name?: string,
    composite_figi?: string,
    last_updated_utc?: string,
    primary_exchange?: string,
    share_class_figi?: string
  }>,
  success: boolean,
  fetchedAt: string
}

/**
 * Search and query for stock ticker symbols. Use this to find ticker symbols by company name or to discover available tickers.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function list_tickers(
  sdk: ServerSdk,
  params: list_tickersParams
): Promise<list_tickersOutput> {
  return await sdk.callTool("marketdata/1.1.0/list_tickers", params) as list_tickersOutput;
}


