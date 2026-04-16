# Data Plan for The Quest for the Vest

## External Data Requirements

1. **Weather for Augusta, GA** - Current conditions and short-term forecast
   - Visual: Weather condition icons from the weather API
2. **Masters Tournament News & Highlights** - Current news articles about the Masters
   - Visual: Article images/thumbnails from news results
3. **Masters Tournament Field** - List of golfers in the 2026 Masters field
   - Visual: Golfer headshot images (from ESPN/web search)
4. **Live Leaderboard Scores** - Real-time golfer scores during the tournament (April 9-12, 2026)
   - Visual: None needed (text/number display)
5. **TV/Streaming Schedule** - How to watch the Masters
   - Visual: None needed
6. **World Golf Rankings** - Link/data for current rankings
   - Visual: None needed
7. **Patron Photos** - Uploaded by admin (Carter)
   - Visual: User-uploaded images via file storage
8. **Vest/Trophy Photos** - Uploaded by admin
   - Visual: User-uploaded images via file storage
9. **Golfer Photos** - For draft picks display
   - Visual: Headshot images from ESPN or web search

## User Profile
**Does this agent collect user profile data?** No - all patron data is managed by Carter (admin). No Sidekick user profile sync needed.

## Data Sources

### 1. Weather for Augusta, GA
**Tool**: `weather/getCurrentWeather` and `weather/getWeatherForecast`
**Test Command**: `dreamer call-tool -s weather -n getCurrentWeather '{"location": "Augusta, Georgia"}'`
**Sample Output**: Returns temperature_f, condition, humidity, wind_mph, uv, localTime. Forecast returns daily highs/lows, rain chance, condition icons.
**Processing Strategy**: Direct property access. Display current conditions and 3-day forecast.
**Latency**: <1s - acceptable for direct display.

### 2. Masters Tournament News
**Tool**: `news/headlines` and `news/searchNews`
**Test Command**: `dreamer call-tool -s news -n headlines '{"topic": "Masters golf tournament"}'`
**Sample Output**: Returns title, url, description, imageUrl, pubDate per article.
**Processing Strategy**: Direct display of headlines with images and links. Cache results.
**Latency**: headlines took 35.3s, searchNews took 2.0s. MUST CACHE for UI display.

### 3. Masters Tournament Field
**Tool**: `perplexity/sonarSearch`
**Test Command**: `dreamer call-tool -s perplexity -n sonarSearch '{"query": "2026 Masters golf tournament field players list Augusta National"}'`
**Sample Output**: Returns markdown text with player names, countries, and source URLs.
**Processing Strategy**: Use `sdk.callLLM` (FAST) to extract structured player list from Perplexity results. Cache in database.
**Latency**: 5.5s - MUST CACHE.

### 4. Live Leaderboard Scores
**Tool**: `webcrawl/renderUrlGrabContent` crawling ESPN scoreboard API
**Source URL**: `https://site.api.espn.com/apis/site/v2/sports/golf/pga/scoreboard` (contains tournament calendar with IDs)
**Note**: Masters 2026 event ID is `401811941`. The leaderboard API returns 404 now because the tournament hasn't started (April 9-12). During the tournament, ESPN's leaderboard endpoint should return live data.
**Processing Strategy**: Background function on cron to fetch scores during tournament week. Parse JSON, extract player names and scores. Use `sdk.callLLM` (FAST) to extract structured leaderboard from crawled content if JSON endpoint fails.
**Fallback**: Admin can manually enter/update scores via admin dashboard.

### 5. TV/Streaming Schedule
**Tool**: `googlesearch/googleSearch`
**Test Command**: `dreamer call-tool -s googlesearch -n googleSearch '{"query": "Masters golf tournament 2026 TV schedule streaming how to watch"}'`
**Sample Output**: Returns structured schedule - Amazon Prime (R1/R2 early), ESPN/ESPN+ (R1/R2 late), Paramount+/CBS (R3/R4). April 9-12, 2026.
**Processing Strategy**: Fetch once via background function, extract with `sdk.callLLM` (FAST), store in DB. Admin can also manually update.
**Latency**: 12.0s - Cache in DB after first fetch.

### 6. Golfer Photos
**Tool**: `googlesearch/googleSearch` to find image URLs, or `perplexity/sonarSearch`
**Processing Strategy**: When admin adds a golfer to a draft pick, search for their headshot image URL and store it. Use `sdk.callLLM` to extract a clean image URL from search results.

### 7. File Uploads (Patron Photos, Vest, Trophy)
**Tool**: `filestorage/uploadFile` (public files for display)
**Processing Strategy**: Admin uploads images through the UI. Store as public files for permanent URLs.

## Sidekick Task Evaluation
**Are there workflow steps that should be combined into a sidekick task?**

### News & Highlights Gathering
**Steps involved**: Search for Masters news, deduplicate similar stories, summarize highlights
**Why sidekick task**: Requires judgment about relevance, deduplication of similar articles, and editorial synthesis
**Visual/media requirements**: Extract article images and thumbnails
**Instructions summary**: Search multiple sources for Masters golf news, filter for relevance, deduplicate, return structured list with titles, summaries, images, URLs

### Steps kept as direct implementation
**Steps**: Weather fetching, score updates, CRUD operations, file uploads
**Why direct**: Single tool calls, deterministic transformations, or user-initiated operations

## Caching Requirements

### news/headlines
**Latency observed**: 35.3s
**Displayed in UI**: Yes - News & Highlights section
**Caching strategy**: Cache in `news_cache` table with 30-min TTL. Background function refreshes.

### perplexity/sonarSearch (Masters field)
**Latency observed**: 5.5s
**Displayed in UI**: Yes - Masters Field section
**Caching strategy**: Cache in `masters_field` table. Refresh daily via background function during pre-tournament period.

### googlesearch/googleSearch (TV schedule)
**Latency observed**: 12.0s
**Displayed in UI**: Yes - TV/Streaming section
**Caching strategy**: Cache in `settings` table. Fetch once, admin can update manually.

## Visual Asset Persistence

| Source | Persist? | Reason |
|--------|----------|--------|
| Patron photos (user upload) | Yes | Core display feature |
| Vest/trophy photos (user upload) | Yes | Core display feature |
| Golfer headshots | No | Use ESPN/external URLs directly, they're stable CDN URLs |
| News article images | No | URLs from news sources are stable enough |

## Controlling Costs
- **Weather**: Fetch on-demand when user views the weather section. Cache for 15 minutes.
- **News**: Fetch via background function every 30 minutes during tournament week, daily otherwise. Use `sdk.callLLM` (FAST) only for deduplication/summarization.
- **Masters field**: Fetch once daily pre-tournament. Store in DB. No repeated API calls.
- **Scores**: During tournament (April 9-12), fetch every 5 minutes via cron. Outside tournament, no fetching.
- **TV schedule**: Fetch once, store in DB. No repeated calls.
- **Golfer photos**: Fetch once per golfer when added to draft. Store URL in DB.
- All admin-managed data (patrons, draft picks, rules, history) uses only free DB queries.

## Implementation Sequence
1. Database schema (`src/schema.ts`)
2. Server functions - admin CRUD (patrons, rules, history, settings)
3. Server functions - draft system (draft order randomizer, pick entry)
4. Server functions - scoring (manual score entry, auto-fetch during tournament)
5. Server functions - external data (weather, news, field, TV schedule)
6. Frontend UI - Masters-themed layout with all sections
7. Test each server function after implementing with `dreamer push` + `dreamer call-server`
