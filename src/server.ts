import { backgroundFunction, type ServerSdk, serverFunction } from "@dev-agents/sdk-server";
import { getUserTimeZone, Type } from "@dev-agents/sdk-shared";
import dayjs from "dayjs";
import timezone from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { and, asc, eq, like, lt } from "drizzle-orm";
import Handlebars from "handlebars";
import { getCurrentWeather, getWeatherForecast } from "@tools/weather";
import { searchNews, headlines } from "@tools/news";
import { exaWebSearch } from "@tools/exa";
import { sonarSearch, sonarProSearch } from "@tools/perplexity";
import { googleSearch } from "@tools/googlesearch";
import { renderUrlGrabContent, renderUrlGrabAllContent, crawlUrlRaw } from "@tools/webcrawl";
import { uploadFile as uploadFileStorage } from "@tools/filestorage";
import { create_agent_post } from "@tools/posts";
import extractFieldSource from "./prompts/extract-masters-field.handlebars";
import extractTvSource from "./prompts/extract-tv-schedule.handlebars";
import extractLeaderboardSource from "./prompts/extract-leaderboard.handlebars";
import extractGolferHistorySource from "./prompts/extract-golfer-history.handlebars";
import type * as schema from "./schema";
import { desc } from "drizzle-orm";
import {
  patrons, drafts, draftPicks, golferScores, history, rules,
  rulings, hallOfFame, settings, newsCache, weatherCache,
  textOfTournament, comments, holeScores, bets, tournamentPhotos,
  golferHistoryCache, challenges, notificationPreferences,
} from "./schema";

dayjs.extend(utc);
dayjs.extend(timezone);

const extractFieldTemplate = Handlebars.compile(extractFieldSource);
const extractTvTemplate = Handlebars.compile(extractTvSource);
const extractLeaderboardTemplate = Handlebars.compile(extractLeaderboardSource);
const extractGolferHistoryTemplate = Handlebars.compile(extractGolferHistorySource);

const CURRENT_YEAR = dayjs().tz(getUserTimeZone()).year();
const WEATHER_CACHE_TTL_MS = 15 * 60 * 1000;
const NEWS_CACHE_TTL_MS = 30 * 60 * 1000;

// Fix #8: Normalize golfer names to Title Case for consistent matching
function normalizeGolferName(name: string): string {
  return name.trim().replace(/\s+/g, " ").split(" ")
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

// Safely extract URL from file upload tool response
function extractUploadUrl(result: unknown): string | undefined {
  if (result && typeof result === "object" && "url" in result) {
    const url = (result as Record<string, unknown>).url;
    return typeof url === "string" ? url : undefined;
  }
  return undefined;
}

// Safely extract results array from search tool responses
function extractSearchResults(result: unknown): Array<Record<string, unknown>> {
  if (result && typeof result === "object" && "results" in result) {
    const results = (result as Record<string, unknown>).results;
    return Array.isArray(results) ? results : [];
  }
  return [];
}

// Safely extract result string from sonar search tool response
function extractSonarResult(result: unknown): string {
  if (result && typeof result === "object" && "result" in result) {
    const r = (result as Record<string, unknown>).result;
    return typeof r === "string" ? r : "";
  }
  return "";
}

// Safely extract forecast data from weather tool response
function extractForecastDays(result: unknown): Array<Record<string, unknown>> {
  if (result && typeof result === "object" && "forecast" in result) {
    const forecast = (result as Record<string, unknown>).forecast;
    if (forecast && typeof forecast === "object" && "forecastday" in forecast) {
      const days = (forecast as Record<string, unknown>).forecastday;
      return Array.isArray(days) ? days : [];
    }
  }
  return [];
}

// Sanitize user-provided text: trim, limit length, strip HTML/script tags
function sanitizeText(text: string, maxLength = 2000): string {
  return text
    .trim()
    .slice(0, maxLength)
    .replace(/<[^>]*>/g, "")      // strip HTML tags
    .replace(/javascript:/gi, ""); // strip JS protocol
}

// Helper to get the league owner (commissioner) email.
// All data is shared across users - the commissioner is the first person who set up the app.
// This ensures guests see the same data as the commissioner.
async function getLeagueOwner(sdk: ServerSdk): Promise<string> {
  const db = sdk.db<typeof schema>();
  // Find the original owner by lowest patron ID (first to initialize)
  const first = await db.select({ owner: patrons.owner }).from(patrons).orderBy(asc(patrons.id)).limit(1);
  if (first[0]) {
    console.log("getLeagueOwner: resolved to", first[0].owner);
    return first[0].owner;
  }
  // No data yet - current user becomes the commissioner
  const email = sdk.getUser().email;
  console.log("getLeagueOwner: no data yet, using current user", email);
  return email;
}

// Check if the current user is the commissioner OR assistant commissioner.
// The Assistant Commissioner has the same editing privileges as the Commissioner.
async function isCommissionerOrAssistant(sdk: ServerSdk): Promise<boolean> {
  const currentUser = sdk.getUser().email;
  const leagueOwner = await getLeagueOwner(sdk);
  // Commissioner check
  if (currentUser === leagueOwner) {
    return true;
  }
  // Assistant Commissioner check - match current user's email against the patron with Assistant Commissioner title
  const db = sdk.db<typeof schema>();
  const assistantPatron = await db
    .select({ email: patrons.email })
    .from(patrons)
    .where(and(eq(patrons.owner, leagueOwner), eq(patrons.title, "THE Assistant Commissioner")))
    .limit(1);
  if (assistantPatron[0]?.email && assistantPatron[0].email === currentUser) {
    console.log("isCommissionerOrAssistant: user", currentUser, "is the Assistant Commissioner");
    return true;
  }
  return false;
}

// Check if the current user is the commissioner or assistant commissioner (league owner or assistant)
async function requireCommissioner(sdk: ServerSdk): Promise<void> {
  const hasPrivilege = await isCommissionerOrAssistant(sdk);
  if (!hasPrivilege) {
    const currentUser = sdk.getUser().email;
    console.log("requireCommissioner: DENIED - current user", currentUser, "has no admin privileges");
    throw new Error("Only the Commissioner can perform this action");
  }
}

export const checkIsCommissioner = serverFunction({
  description: "Check if the current user is the commissioner or assistant commissioner",
  params: Type.Object({}),
  execute: async (sdk: ServerSdk) => {
    const currentUser = sdk.getUser().email;
    const isCommissioner = await isCommissionerOrAssistant(sdk);
    console.log("checkIsCommissioner:", currentUser, "isCommissioner:", isCommissioner);
    return { isCommissioner };
  },
});

// ========== PATRON MANAGEMENT ==========

export const getPatrons = serverFunction({
  description: "Get all patrons in the tournament",
  params: Type.Object({}),
  exported: true,
  execute: async (sdk: ServerSdk) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const result = await db.select().from(patrons).where(eq(patrons.owner, owner));
    console.log("getPatrons: found", result.length, "patrons");
    return { patrons: result };
  },
});

export const initializePatrons = serverFunction({
  description: "Initialize the default 11 patrons for the tournament",
  params: Type.Object({}),
  execute: async (sdk: ServerSdk) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    // Check if ANY owner has patrons (not just current user) to prevent duplicates for guests
    const anyExisting = await db.select().from(patrons).limit(1);
    if (anyExisting.length > 0) {
      console.log("initializePatrons: patrons already exist, skipping");
      return { success: true, message: "Patrons already initialized" };
    }
    const defaultPatrons = [
      { name: "Carter", title: "THE Commissioner" },
      { name: "Ryan", title: "THE Assistant Commissioner" },
      { name: "Sandra", title: null },
      { name: "Rob", title: null },
      { name: "Pete", title: null },
      { name: "Matt", title: null },
      { name: "Connor", title: null },
      { name: "Cade", title: null },
      { name: "Cassie", title: null },
      { name: "Thomas", title: null },
      { name: "Natalie", title: null },
    ];
    const now = dayjs().tz(getUserTimeZone()).toDate();
    for (const p of defaultPatrons) {
      await db.insert(patrons).values({
        owner,
        name: p.name,
        title: p.title,
        createdAt: now,
      });
    }
    console.log("initializePatrons: created", defaultPatrons.length, "patrons");
    return { success: true, message: "Patrons initialized" };
  },
});

export const updatePatron = serverFunction({
  description: "Update a patron's details (admin only)",
  params: Type.Object({
    patronId: Type.Number(),
    email: Type.Optional(Type.String()),
    teamName: Type.Optional(Type.String()),
    photoUrl: Type.Optional(Type.String()),
    isActive: Type.Optional(Type.Boolean()),
  }),
  execute: async (sdk: ServerSdk, { patronId, email, teamName, photoUrl, isActive }) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const updateData: Record<string, unknown> = {};
    if (email !== undefined) updateData.email = email;
    if (teamName !== undefined) updateData.teamName = teamName;
    if (photoUrl !== undefined) updateData.photoUrl = photoUrl;
    if (isActive !== undefined) updateData.isActive = isActive;
    await db.update(patrons).set(updateData).where(and(eq(patrons.id, patronId), eq(patrons.owner, owner)));
    console.log("updatePatron: updated patron", patronId);
    return { success: true };
  },
});

export const addPatron = serverFunction({
  description: "Add a new patron to the tournament",
  params: Type.Object({
    name: Type.String({ minLength: 1 }),
    email: Type.Optional(Type.String()),
    title: Type.Optional(Type.String()),
  }),
  execute: async (sdk: ServerSdk, { name, email, title }) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();
    await db.insert(patrons).values({
      owner,
      name,
      email: email || null,
      title: title || null,
      isActive: true,
      createdAt: now,
    });
    console.log("addPatron: added patron", name);
    return { success: true };
  },
});

export const deletePatron = serverFunction({
  description: "Delete a patron from the tournament",
  params: Type.Object({
    patronId: Type.Number(),
  }),
  execute: async (sdk: ServerSdk, { patronId }) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    await db.delete(patrons).where(and(eq(patrons.id, patronId), eq(patrons.owner, owner)));
    console.log("deletePatron: deleted patron", patronId);
    return { success: true };
  },
});

export const uploadPatronPhoto = serverFunction({
  description: "Upload a patron photo from a client-side upload URL",
  params: Type.Object({
    patronId: Type.Number(),
    fileUrl: Type.String(),
    fileName: Type.String(),
  }),
  execute: async (sdk: ServerSdk, { patronId, fileUrl, fileName }) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const result = await uploadFileStorage(sdk, {
      fileName: `patron-${patronId}-${fileName}`,
      sourceUrl: fileUrl,
      private: false,
    });
    const publicUrl = extractUploadUrl(result);
    if (publicUrl) {
      await db.update(patrons).set({ photoUrl: publicUrl }).where(and(eq(patrons.id, patronId), eq(patrons.owner, owner)));
    }
    console.log("uploadPatronPhoto: uploaded photo for patron", patronId, publicUrl);
    return { success: true, url: publicUrl };
  },
});

// ========== TOURNAMENT PHOTOS ==========

export const getTournamentPhotos = serverFunction({
  description: "Get all tournament photos, optionally filtered by year",
  params: Type.Object({ year: Type.Optional(Type.Number()) }),
  execute: async (sdk: ServerSdk, { year }) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const conditions = [eq(tournamentPhotos.owner, owner)];
    if (year) conditions.push(eq(tournamentPhotos.year, year));
    const photos = await db.select().from(tournamentPhotos).where(and(...conditions)).orderBy(desc(tournamentPhotos.createdAt));
    console.log("getTournamentPhotos: found", photos.length, "photos");
    return { photos };
  },
});

export const uploadTournamentPhoto = serverFunction({
  description: "Upload a tournament photo",
  params: Type.Object({
    fileUrl: Type.String(),
    fileName: Type.String(),
    year: Type.Optional(Type.Number()),
    caption: Type.Optional(Type.String()),
  }),
  execute: async (sdk: ServerSdk, { fileUrl, fileName, year, caption }) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const result = await uploadFileStorage(sdk, {
      fileName: `tournament-photo-${Date.now()}-${fileName}`,
      sourceUrl: fileUrl,
      private: false,
    });
    const publicUrl = extractUploadUrl(result);
    if (publicUrl) {
      const now = dayjs().tz(getUserTimeZone()).toDate();
      await db.insert(tournamentPhotos).values({
        owner,
        year: year ?? CURRENT_YEAR,
        photoUrl: publicUrl,
        caption: caption || null,
        createdAt: now,
      });
    }
    console.log("uploadTournamentPhoto: uploaded", publicUrl);
    return { success: true, url: publicUrl };
  },
});

export const deleteTournamentPhoto = serverFunction({
  description: "Delete a tournament photo",
  params: Type.Object({ photoId: Type.Number() }),
  execute: async (sdk: ServerSdk, { photoId }) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    await db.delete(tournamentPhotos).where(and(eq(tournamentPhotos.id, photoId), eq(tournamentPhotos.owner, owner)));
    console.log("deleteTournamentPhoto: deleted", photoId);
    return { success: true };
  },
});

// ========== SETTINGS (vest photo, trophy photo, etc.) ==========

export const getSetting = serverFunction({
  description: "Get a setting value by key",
  params: Type.Object({ key: Type.String() }),
  exported: true,
  execute: async (sdk: ServerSdk, { key }) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const result = await db.select().from(settings)
      .where(and(eq(settings.owner, owner), eq(settings.settingKey, key))).limit(1);
    return { value: result[0]?.settingValue ?? null };
  },
});

export const setSetting = serverFunction({
  description: "Set a setting value",
  params: Type.Object({
    key: Type.String(),
    value: Type.String(),
  }),
  execute: async (sdk: ServerSdk, { key, value }) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();
    const existing = await db.select().from(settings)
      .where(and(eq(settings.owner, owner), eq(settings.settingKey, key))).limit(1);
    if (existing[0]) {
      await db.update(settings)
        .set({ settingValue: value, updatedAt: now })
        .where(eq(settings.id, existing[0].id));
    } else {
      await db.insert(settings).values({ owner, settingKey: key, settingValue: value, updatedAt: now });
    }
    console.log("setSetting:", key, "=", value.substring(0, 50));
    return { success: true };
  },
});

export const getAppLinks = serverFunction({
  description: "Get all custom app link overrides",
  params: Type.Object({}),
  execute: async (sdk: ServerSdk) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const result = await db.select().from(settings)
      .where(and(eq(settings.owner, owner), like(settings.settingKey, "link_%")));
    const links: Record<string, string> = {};
    for (const row of result) {
      links[row.settingKey] = row.settingValue;
    }
    console.log("getAppLinks: found", Object.keys(links).length, "overrides");
    return { links };
  },
});

export const getGuideContent = serverFunction({
  description: "Get all guide section overrides",
  params: Type.Object({}),
  execute: async (sdk: ServerSdk) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const result = await db.select().from(settings)
      .where(and(eq(settings.owner, owner), like(settings.settingKey, "guide_%")));
    const content: Record<string, string> = {};
    for (const row of result) {
      content[row.settingKey.replace("guide_", "")] = row.settingValue;
    }
    console.log("getGuideContent: found", Object.keys(content).length, "overrides");
    return { content };
  },
});

export const uploadSettingPhoto = serverFunction({
  description: "Upload a photo (vest/trophy) and save as setting",
  params: Type.Object({
    settingKey: Type.String(),
    fileUrl: Type.String(),
    fileName: Type.String(),
  }),
  execute: async (sdk: ServerSdk, { settingKey, fileUrl, fileName }) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();
    const result = await uploadFileStorage(sdk, {
      fileName: `setting-${settingKey}-${fileName}`,
      sourceUrl: fileUrl,
      private: false,
    });
    const publicUrl = extractUploadUrl(result);
    if (publicUrl) {
      const existing = await db.select().from(settings)
        .where(and(eq(settings.owner, owner), eq(settings.settingKey, settingKey))).limit(1);
      if (existing[0]) {
        await db.update(settings).set({ settingValue: publicUrl, updatedAt: now }).where(eq(settings.id, existing[0].id));
      } else {
        await db.insert(settings).values({ owner, settingKey, settingValue: publicUrl, updatedAt: now });
      }
    }
    console.log("uploadSettingPhoto: uploaded", settingKey, publicUrl);
    return { success: true, url: publicUrl };
  },
});

// ========== DRAFT MANAGEMENT ==========

export const getDraft = serverFunction({
  description: "Get draft configuration for a given year",
  params: Type.Object({ year: Type.Optional(Type.Number()) }),
  exported: true,
  execute: async (sdk: ServerSdk, { year }) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const draftYear = year ?? CURRENT_YEAR;
    const result = await db.select().from(drafts)
      .where(and(eq(drafts.owner, owner), eq(drafts.year, draftYear))).limit(1);
    const picks = await db.select().from(draftPicks)
      .where(and(eq(draftPicks.owner, owner), eq(draftPicks.year, draftYear)));
    console.log("getDraft: year", draftYear, "picks:", picks.length);
    return { draft: result[0] ?? null, picks };
  },
});

export const saveDraft = serverFunction({
  description: "Create or update draft configuration",
  params: Type.Object({
    year: Type.Number(),
    draftDate: Type.Optional(Type.String()),
    draftTime: Type.Optional(Type.String()),
    draftOrder: Type.Optional(Type.Array(Type.String())),
    isComplete: Type.Optional(Type.Boolean()),
    golfersPerPatron: Type.Optional(Type.Number()),
    cutsEnabled: Type.Optional(Type.Boolean()),
    cutCount: Type.Optional(Type.Number()),
    cutAfterRound: Type.Optional(Type.Number()),
  }),
  execute: async (sdk: ServerSdk, { year, draftDate, draftTime, draftOrder, isComplete, golfersPerPatron, cutsEnabled, cutCount, cutAfterRound }) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();
    const existing = await db.select().from(drafts)
      .where(and(eq(drafts.owner, owner), eq(drafts.year, year))).limit(1);
    if (existing[0]) {
      const updateData: Record<string, unknown> = {};
      if (draftDate !== undefined) updateData.draftDate = draftDate;
      if (draftTime !== undefined) updateData.draftTime = draftTime;
      if (draftOrder !== undefined) updateData.draftOrder = draftOrder;
      if (isComplete !== undefined) updateData.isComplete = isComplete;
      if (golfersPerPatron !== undefined) updateData.golfersPerPatron = golfersPerPatron;
      if (cutsEnabled !== undefined) updateData.cutsEnabled = cutsEnabled;
      if (cutCount !== undefined) updateData.cutCount = cutCount;
      if (cutAfterRound !== undefined) updateData.cutAfterRound = cutAfterRound;
      await db.update(drafts).set(updateData).where(eq(drafts.id, existing[0].id));
    } else {
      await db.insert(drafts).values({
        owner, year, draftDate, draftTime, draftOrder, isComplete: isComplete ?? false,
        golfersPerPatron: golfersPerPatron ?? 6, cutsEnabled: cutsEnabled ?? true,
        cutCount: cutCount ?? 2, cutAfterRound: cutAfterRound ?? 2, createdAt: now,
      });
    }
    console.log("saveDraft: saved draft for", year, "params:", JSON.stringify({ draftDate, draftTime, draftOrder: draftOrder?.length, golfersPerPatron, cutsEnabled, cutCount, cutAfterRound }));
    return { success: true };
  },
});

export const addDraftPick = serverFunction({
  description: "Add a draft pick",
  params: Type.Object({
    year: Type.Number(),
    round: Type.Number(),
    pickNumber: Type.Number(),
    patronName: Type.String(),
    golferName: Type.String(),
    golferImageUrl: Type.Optional(Type.String()),
  }),
  execute: async (sdk: ServerSdk, { year, round, pickNumber, patronName, golferName: rawGolferName, golferImageUrl }) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();
    // Fix #8: Normalize golfer name for consistent matching
    const golferName = normalizeGolferName(rawGolferName);

    // Fix #1: Prevent duplicate golfer picks in the same year
    const existingPicks = await db.select().from(draftPicks)
      .where(and(eq(draftPicks.owner, owner), eq(draftPicks.year, year)));
    const alreadyDrafted = existingPicks.find(
      p => p.golferName.toLowerCase() === golferName.toLowerCase()
    );
    if (alreadyDrafted) {
      console.log("addDraftPick: BLOCKED - golfer", golferName, "already drafted by", alreadyDrafted.patronName);
      return { success: false, error: `${golferName} has already been drafted by ${alreadyDrafted.patronName}` };
    }

    // Fix #2: Prevent duplicate pick slot (same round + pickNumber in same year)
    const duplicateSlot = existingPicks.find(
      p => p.round === round && p.pickNumber === pickNumber
    );
    if (duplicateSlot) {
      console.log("addDraftPick: BLOCKED - round", round, "pick", pickNumber, "already used by", duplicateSlot.patronName);
      return { success: false, error: `Round ${round}, Pick ${pickNumber} has already been used` };
    }

    await db.insert(draftPicks).values({
      owner, year, round, pickNumber, patronName, golferName,
      golferImageUrl: golferImageUrl ?? null, isCut: false, createdAt: now,
    });
    console.log("addDraftPick: round", round, "pick", pickNumber, patronName, "->", golferName);
    return { success: true };
  },
});

export const removeDraftPick = serverFunction({
  description: "Remove a draft pick",
  params: Type.Object({ pickId: Type.Number() }),
  execute: async (sdk: ServerSdk, { pickId }) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    await db.delete(draftPicks).where(and(eq(draftPicks.id, pickId), eq(draftPicks.owner, owner)));
    console.log("removeDraftPick: removed pick", pickId);
    return { success: true };
  },
});

export const cutGolfer = serverFunction({
  description: "Mark a golfer as cut from a patron's team after the configured cut round",
  params: Type.Object({ pickId: Type.Number(), isCut: Type.Boolean() }),
  execute: async (sdk: ServerSdk, { pickId, isCut }) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const currentUserEmail = sdk.getUser().email;

    // Verify pick exists before operating on it
    const pick = await db.select().from(draftPicks)
      .where(and(eq(draftPicks.id, pickId), eq(draftPicks.owner, owner))).limit(1);
    if (!pick[0]) {
      console.log("cutGolfer: pick not found", pickId);
      return { success: false, error: "Pick not found" };
    }

    // Allow commissioners OR the patron whose golfer this is (matched by email)
    const isAdmin = await isCommissionerOrAssistant(sdk);
    if (!isAdmin) {
      const patron = await db.select().from(patrons)
        .where(and(eq(patrons.owner, owner), eq(patrons.name, pick[0].patronName))).limit(1);
      const patronEmail = patron[0]?.email?.toLowerCase();
      if (!patronEmail || patronEmail !== currentUserEmail.toLowerCase()) {
        console.log("cutGolfer: DENIED - user", currentUserEmail, "is not commissioner and does not match patron", pick[0].patronName);
        return { success: false, error: "You can only cut golfers from your own team" };
      }
      console.log("cutGolfer: patron", pick[0].patronName, "cutting their own golfer (email match:", currentUserEmail, ")");
    }

    // If cutting (not un-cutting), verify patron keeps at least 3 active golfers
    if (isCut) {
      const patronPicks = await db.select().from(draftPicks)
        .where(and(eq(draftPicks.owner, owner), eq(draftPicks.year, pick[0].year), eq(draftPicks.patronName, pick[0].patronName)));
      const activeCount = patronPicks.filter(p => !p.isCut && p.id !== pickId).length;
      if (activeCount < 3) {
        console.log("cutGolfer: BLOCKED - cutting would leave", pick[0].patronName, "with only", activeCount, "active golfers");
        return { success: false, error: `Cannot cut: ${pick[0].patronName} would have fewer than 3 active golfers remaining` };
      }
    }

    await db.update(draftPicks).set({ isCut }).where(eq(draftPicks.id, pickId));
    console.log("cutGolfer: pick", pickId, "isCut =", isCut);
    return { success: true };
  },
});

// ========== GOLFER SCORES ==========

export const getScores = serverFunction({
  description: "Get all golfer scores for a given year",
  params: Type.Object({ year: Type.Optional(Type.Number()) }),
  exported: true,
  execute: async (sdk: ServerSdk, { year }) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const scoreYear = year ?? CURRENT_YEAR;
    const result = await db.select().from(golferScores)
      .where(and(eq(golferScores.owner, owner), eq(golferScores.year, scoreYear)));
    console.log("getScores: found", result.length, "scores for year", scoreYear);
    return { scores: result };
  },
});

export const updateScore = serverFunction({
  description: "Manually update or add a golfer score",
  params: Type.Object({
    year: Type.Number(),
    golferName: Type.String(),
    totalScore: Type.Optional(Type.Number()),
    toPar: Type.Optional(Type.Number()),
    round1: Type.Optional(Type.Number()),
    round2: Type.Optional(Type.Number()),
    round3: Type.Optional(Type.Number()),
    round4: Type.Optional(Type.Number()),
    position: Type.Optional(Type.String()),
    status: Type.Optional(Type.String()),
  }),
  execute: async (sdk: ServerSdk, params) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();
    // Fix #8: Normalize golfer name for consistent matching
    params = { ...params, golferName: normalizeGolferName(params.golferName) };
    const existing = await db.select().from(golferScores)
      .where(and(eq(golferScores.owner, owner), eq(golferScores.year, params.year), eq(golferScores.golferName, params.golferName)))
      .limit(1);
    const updateData: Record<string, unknown> = { updatedAt: now };
    if (params.totalScore !== undefined) updateData.totalScore = params.totalScore;
    if (params.toPar !== undefined) updateData.toPar = params.toPar;
    if (params.round1 !== undefined) updateData.round1 = params.round1;
    if (params.round2 !== undefined) updateData.round2 = params.round2;
    if (params.round3 !== undefined) updateData.round3 = params.round3;
    if (params.round4 !== undefined) updateData.round4 = params.round4;
    if (params.position !== undefined) updateData.position = params.position;
    if (params.status !== undefined) updateData.status = params.status;
    if (existing[0]) {
      await db.update(golferScores).set(updateData).where(eq(golferScores.id, existing[0].id));
    } else {
      // Fix #4: Recheck before insert to prevent duplicate rows from double-clicks
      const recheck = await db.select().from(golferScores)
        .where(and(eq(golferScores.owner, owner), eq(golferScores.year, params.year), eq(golferScores.golferName, params.golferName)))
        .limit(1);
      if (recheck[0]) {
        await db.update(golferScores).set(updateData).where(eq(golferScores.id, recheck[0].id));
      } else {
        await db.insert(golferScores).values({
          owner, year: params.year, golferName: params.golferName,
          totalScore: params.totalScore ?? null, toPar: params.toPar ?? null,
          round1: params.round1 ?? null, round2: params.round2 ?? null,
          round3: params.round3 ?? null, round4: params.round4 ?? null,
          position: params.position ?? null, status: params.status ?? null,
          updatedAt: now,
        });
      }
    }
    console.log("updateScore:", params.golferName, "toPar:", params.toPar);
    return { success: true };
  },
});

// ========== TEAM COMPETITION ==========

export const getTeamStandings = serverFunction({
  description: "Get team competition standings with best 3 golfers per patron",
  params: Type.Object({ year: Type.Optional(Type.Number()) }),
  exported: true,
  execute: async (sdk: ServerSdk, { year }) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const teamYear = year ?? CURRENT_YEAR;
    const picks = await db.select().from(draftPicks)
      .where(and(eq(draftPicks.owner, owner), eq(draftPicks.year, teamYear)));
    const scores = await db.select().from(golferScores)
      .where(and(eq(golferScores.owner, owner), eq(golferScores.year, teamYear)));
    const allPatrons = await db.select().from(patrons).where(eq(patrons.owner, owner));
    const activePatrons = allPatrons.filter(p => p.isActive !== false);

    const scoreMap = new Map<string, typeof scores[number]>();
    for (const s of scores) {
      scoreMap.set(s.golferName.toLowerCase(), s);
    }

    const patronMap = new Map<string, typeof activePatrons[number]>();
    for (const p of activePatrons) {
      patronMap.set(p.name, p);
    }

    type GolferEntry = {
      golferName: string;
      toPar: number | null;
      totalScore: number | null;
      isCut: boolean;
      position: string | null;
    };

    const activePatronNames = new Set(activePatrons.map(p => p.name));
    const patronTeams = new Map<string, GolferEntry[]>();
    for (const pick of picks) {
      if (!activePatronNames.has(pick.patronName)) continue;
      if (!patronTeams.has(pick.patronName)) {
        patronTeams.set(pick.patronName, []);
      }
      const score = scoreMap.get(pick.golferName.toLowerCase());
      patronTeams.get(pick.patronName)!.push({
        golferName: pick.golferName,
        toPar: score?.toPar ?? null,
        totalScore: score?.totalScore ?? null,
        isCut: pick.isCut,
        position: score?.position ?? null,
      });
    }

    const standings: Array<{
      patronName: string;
      teamName: string | null;
      golfers: GolferEntry[];
      teamScore: number | null;
      bestThree: string[];
    }> = [];

    for (const [patronName, golfers] of patronTeams) {
      const patron = patronMap.get(patronName);
      const activeWithScores = golfers
        .filter(g => !g.isCut && g.toPar !== null)
        .sort((a, b) => (a.toPar ?? 999) - (b.toPar ?? 999));
      const bestThree = activeWithScores.slice(0, 3);
      const teamScore = bestThree.length === 3
        ? bestThree.reduce((sum, g) => sum + (g.toPar ?? 0), 0)
        : null;
      standings.push({
        patronName,
        teamName: patron?.teamName ?? null,
        golfers,
        teamScore,
        bestThree: bestThree.map(g => g.golferName),
      });
    }

    // Fix #10: Deterministic tie-breaking — best individual golfer, then alphabetical
    standings.sort((a, b) => {
      if (a.teamScore === null && b.teamScore === null) return a.patronName.localeCompare(b.patronName);
      if (a.teamScore === null) return 1;
      if (b.teamScore === null) return -1;
      if (a.teamScore !== b.teamScore) return a.teamScore - b.teamScore;
      // Tie-break: best individual golfer score (lowest toPar wins)
      const aBest = Math.min(...a.golfers.filter(g => !g.isCut && g.toPar !== null).map(g => g.toPar!));
      const bBest = Math.min(...b.golfers.filter(g => !g.isCut && g.toPar !== null).map(g => g.toPar!));
      if (aBest !== bBest) return aBest - bBest;
      return a.patronName.localeCompare(b.patronName);
    });
    console.log("getTeamStandings: computed", standings.length, "teams");
    return { standings };
  },
});

export const getChampionshipStandings = serverFunction({
  description: "Get championship standings - patron with best-positioned golfer wins",
  params: Type.Object({ year: Type.Optional(Type.Number()) }),
  exported: true,
  execute: async (sdk: ServerSdk, { year }) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const champYear = year ?? CURRENT_YEAR;
    const picks = await db.select().from(draftPicks)
      .where(and(eq(draftPicks.owner, owner), eq(draftPicks.year, champYear)));
    const scores = await db.select().from(golferScores)
      .where(and(eq(golferScores.owner, owner), eq(golferScores.year, champYear)));
    const allPatrons = await db.select().from(patrons).where(eq(patrons.owner, owner));
    const activePatronNames = new Set(allPatrons.filter(p => p.isActive !== false).map(p => p.name));
    const scoreMap = new Map<string, typeof scores[number]>();
    for (const s of scores) {
      scoreMap.set(s.golferName.toLowerCase(), s);
    }
    const standings: Array<{
      patronName: string;
      bestGolfer: string | null;
      bestGolferScore: number | null;
      bestGolferPosition: string | null;
    }> = [];
    const patronGolfers = new Map<string, Array<{ golferName: string; toPar: number | null; position: string | null }>>();
    for (const pick of picks) {
      if (!activePatronNames.has(pick.patronName)) continue;
      if (!patronGolfers.has(pick.patronName)) {
        patronGolfers.set(pick.patronName, []);
      }
      const score = scoreMap.get(pick.golferName.toLowerCase());
      patronGolfers.get(pick.patronName)!.push({
        golferName: pick.golferName,
        toPar: score?.toPar ?? null,
        position: score?.position ?? null,
      });
    }
    for (const [patronName, golfers] of patronGolfers) {
      const withScores = golfers.filter(g => g.toPar !== null).sort((a, b) => (a.toPar ?? 999) - (b.toPar ?? 999));
      const best = withScores[0];
      standings.push({
        patronName,
        bestGolfer: best?.golferName ?? null,
        bestGolferScore: best?.toPar ?? null,
        bestGolferPosition: best?.position ?? null,
      });
    }
    // Fix #11: Deterministic tie-breaking — alphabetical by patron name
    standings.sort((a, b) => {
      if (a.bestGolferScore === null && b.bestGolferScore === null) return a.patronName.localeCompare(b.patronName);
      if (a.bestGolferScore === null) return 1;
      if (b.bestGolferScore === null) return -1;
      if (a.bestGolferScore !== b.bestGolferScore) return a.bestGolferScore - b.bestGolferScore;
      return a.patronName.localeCompare(b.patronName);
    });
    console.log("getChampionshipStandings: computed", standings.length, "patrons");
    return { standings };
  },
});

// ========== HISTORY ==========

export const getHistory = serverFunction({
  description: "Get all tournament history",
  params: Type.Object({}),
  exported: true,
  execute: async (sdk: ServerSdk) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const historyItems = await db.select().from(history).where(eq(history.owner, owner));
    const hofItems = await db.select().from(hallOfFame).where(eq(hallOfFame.owner, owner));
    const totItems = await db.select().from(textOfTournament).where(eq(textOfTournament.owner, owner));
    console.log("getHistory:", historyItems.length, "history,", hofItems.length, "HOF,", totItems.length, "TOT");
    return { history: historyItems, hallOfFame: hofItems, textOfTournament: totItems };
  },
});

export const initializeHistory = serverFunction({
  description: "Initialize default tournament history",
  params: Type.Object({}),
  execute: async (sdk: ServerSdk) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    // Fix #9: Check if ANY owner has history, and double-check after to prevent race condition
    const anyExisting = await db.select().from(history).limit(1);
    if (anyExisting.length > 0) {
      console.log("initializeHistory: already exists");
      return { success: true };
    }
    // Second check right before insert to handle two simultaneous first-time visitors
    const recheck = await db.select().from(history).limit(1);
    if (recheck.length > 0) {
      console.log("initializeHistory: appeared between checks, skipping");
      return { success: true };
    }
    const now = dayjs().tz(getUserTimeZone()).toDate();
    const champions = [
      { year: 2017, winner: "Carter" }, { year: 2018, winner: "Ryan" },
      { year: 2019, winner: "Ryan" }, { year: 2020, winner: "Sandra" },
      { year: 2021, winner: "Ryan" }, { year: 2022, winner: "Cade" },
      { year: 2023, winner: "Rob" }, { year: 2024, winner: "Connor" },
      { year: 2025, winner: "Pete" },
    ];
    const teamChampions = [
      { year: 2019, winner: "Ryan" }, { year: 2020, winner: "Sandra" },
      { year: 2021, winner: "Ryan" }, { year: 2022, winner: "Cade" },
      { year: 2023, winner: "Ryan" }, { year: 2024, winner: "Connor" },
      { year: 2025, winner: "Ryan" },
    ];
    const textWinners = [
      { year: 2024, winner: "Matt" }, { year: 2025, winner: "Natalie" },
    ];
    for (const c of champions) {
      await db.insert(history).values({ owner, year: c.year, awardType: "champion", winnerName: c.winner, createdAt: now });
    }
    for (const t of teamChampions) {
      await db.insert(history).values({ owner, year: t.year, awardType: "team_champion", winnerName: t.winner, createdAt: now });
    }
    for (const t of textWinners) {
      await db.insert(history).values({ owner, year: t.year, awardType: "text_of_tournament", winnerName: t.winner, createdAt: now });
    }
    await db.insert(hallOfFame).values({ owner, patronName: "Rob", award: "Spirit Award", createdAt: now });
    console.log("initializeHistory: created all records");
    return { success: true };
  },
});

export const addHistoryRecord = serverFunction({
  description: "Add a history record",
  params: Type.Object({
    year: Type.Number(),
    awardType: Type.String(),
    winnerName: Type.String(),
    details: Type.Optional(Type.String()),
  }),
  execute: async (sdk: ServerSdk, { year, awardType, winnerName, details }) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();
    await db.insert(history).values({ owner, year, awardType, winnerName, details, createdAt: now });
    console.log("addHistoryRecord:", year, awardType, winnerName);
    return { success: true };
  },
});

// ========== RULES ==========

export const getRules = serverFunction({
  description: "Get all tournament rules",
  params: Type.Object({}),
  exported: true,
  execute: async (sdk: ServerSdk) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const result = await db.select().from(rules).where(eq(rules.owner, owner));
    console.log("getRules: found", result.length, "rules");
    return { rules: result };
  },
});

export const addRule = serverFunction({
  description: "Add a new rule",
  params: Type.Object({ ruleNumber: Type.Number(), ruleText: Type.String() }),
  execute: async (sdk: ServerSdk, { ruleNumber, ruleText }) => {
    const cleanRuleText = sanitizeText(ruleText, 2000);
    if (!cleanRuleText) return { success: false, error: "Rule text is required" };
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();
    await db.insert(rules).values({ owner, ruleNumber, ruleText: cleanRuleText, createdAt: now });
    console.log("addRule: rule #", ruleNumber);
    return { success: true };
  },
});

export const updateRule = serverFunction({
  description: "Update an existing rule's text or number",
  params: Type.Object({
    ruleId: Type.Number(),
    ruleNumber: Type.Optional(Type.Number()),
    ruleText: Type.Optional(Type.String()),
  }),
  execute: async (sdk: ServerSdk, { ruleId, ruleNumber, ruleText }) => {
    const cleanRuleText = ruleText !== undefined ? sanitizeText(ruleText, 2000) : undefined;
    if (ruleText !== undefined && !cleanRuleText) return { success: false, error: "Rule text is required" };
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const updateData: Record<string, unknown> = {};
    if (ruleNumber !== undefined) updateData.ruleNumber = ruleNumber;
    if (cleanRuleText !== undefined) updateData.ruleText = cleanRuleText;
    await db.update(rules).set(updateData).where(and(eq(rules.id, ruleId), eq(rules.owner, owner)));
    console.log("updateRule:", ruleId);
    return { success: true };
  },
});

export const deleteRule = serverFunction({
  description: "Delete a rule",
  params: Type.Object({ ruleId: Type.Number() }),
  execute: async (sdk: ServerSdk, { ruleId }) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    await db.delete(rules).where(and(eq(rules.id, ruleId), eq(rules.owner, owner)));
    console.log("deleteRule:", ruleId);
    return { success: true };
  },
});

export const renumberRules = serverFunction({
  description: "Renumber all rules sequentially starting from 1",
  params: Type.Object({}),
  execute: async (sdk: ServerSdk) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const allRules = await db.select().from(rules).where(eq(rules.owner, owner)).orderBy(asc(rules.ruleNumber));
    console.log("renumberRules: renumbering", allRules.length, "rules");
    for (let i = 0; i < allRules.length; i++) {
      const rule = allRules[i]!;
      const newNum = i + 1;
      if (rule.ruleNumber !== newNum) {
        await db.update(rules).set({ ruleNumber: newNum }).where(eq(rules.id, rule.id));
      }
    }
    return { success: true, count: allRules.length };
  },
});

// ========== RULINGS ==========

export const getRulings = serverFunction({
  description: "Get all rulings/requests",
  params: Type.Object({}),
  exported: true,
  execute: async (sdk: ServerSdk) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const result = await db.select().from(rulings).where(eq(rulings.owner, owner));
    console.log("getRulings: found", result.length, "rulings");
    return { rulings: result };
  },
});

export const addRequest = serverFunction({
  description: "Submit a patron request",
  params: Type.Object({ patronName: Type.String(), request: Type.String() }),
  execute: async (sdk: ServerSdk, { patronName, request }) => {
    const cleanPatronName = sanitizeText(patronName, 50);
    const cleanRequest = sanitizeText(request, 2000);
    if (!cleanPatronName || !cleanRequest) return { success: false, error: "Name and request are required" };
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();
    await db.insert(rulings).values({ owner, patronName: cleanPatronName, request: cleanRequest, status: "pending", createdAt: now });
    console.log("addRequest: from", cleanPatronName);
    return { success: true };
  },
});

export const addRuling = serverFunction({
  description: "Post a ruling response",
  params: Type.Object({ rulingId: Type.Number(), ruling: Type.String() }),
  execute: async (sdk: ServerSdk, { rulingId, ruling }) => {
    const cleanRuling = sanitizeText(ruling, 2000);
    if (!cleanRuling) return { success: false, error: "Ruling text is required" };
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    await db.update(rulings).set({ ruling: cleanRuling, status: "ruled" })
      .where(and(eq(rulings.id, rulingId), eq(rulings.owner, owner)));
    console.log("addRuling: ruling #", rulingId);
    return { success: true };
  },
});

// ========== TEXT OF THE TOURNAMENT ==========

export const getTextOfTournament = serverFunction({
  description: "Get text of tournament entries",
  params: Type.Object({}),
  execute: async (sdk: ServerSdk) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const result = await db.select().from(textOfTournament).where(eq(textOfTournament.owner, owner));
    return { entries: result };
  },
});

export const saveTextOfTournament = serverFunction({
  description: "Save text of the tournament winning text or image",
  params: Type.Object({
    year: Type.Number(),
    winnerName: Type.String(),
    winningText: Type.String(),
    winningImageUrl: Type.Optional(Type.String()),
  }),
  execute: async (sdk: ServerSdk, { year, winnerName, winningText, winningImageUrl }) => {
    const cleanWinnerName = sanitizeText(winnerName, 50);
    const cleanWinningText = sanitizeText(winningText, 5000);
    if (!cleanWinnerName || !cleanWinningText) return { success: false, error: "Winner name and winning text are required" };
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();
    const existing = await db.select().from(textOfTournament)
      .where(and(eq(textOfTournament.owner, owner), eq(textOfTournament.year, year))).limit(1);
    if (existing[0]) {
      await db.update(textOfTournament).set({ winnerName: cleanWinnerName, winningText: cleanWinningText, winningImageUrl: winningImageUrl ?? null })
        .where(eq(textOfTournament.id, existing[0].id));
    } else {
      await db.insert(textOfTournament).values({ owner, year, winnerName: cleanWinnerName, winningText: cleanWinningText, winningImageUrl: winningImageUrl ?? null, createdAt: now });
    }
    console.log("saveTextOfTournament:", year, cleanWinnerName);
    return { success: true };
  },
});

export const uploadTotImage = serverFunction({
  description: "Upload an image for Text of the Tournament",
  params: Type.Object({
    year: Type.Number(),
    fileUrl: Type.String(),
    fileName: Type.String(),
  }),
  execute: async (sdk: ServerSdk, { year, fileUrl, fileName }) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const result = await uploadFileStorage(sdk, {
      fileName: `tot-${year}-${fileName}`,
      sourceUrl: fileUrl,
      private: false,
    });
    const publicUrl = extractUploadUrl(result);
    if (!publicUrl) {
      console.error("uploadTotImage: upload failed, no URL returned");
      return { success: false, error: "Image upload failed" };
    }
    const existing = await db.select().from(textOfTournament)
      .where(and(eq(textOfTournament.owner, owner), eq(textOfTournament.year, year))).limit(1);
    if (existing[0]) {
      await db.update(textOfTournament).set({ winningImageUrl: publicUrl })
        .where(eq(textOfTournament.id, existing[0].id));
    }
    console.log("uploadTotImage: uploaded for year", year, publicUrl);
    return { success: true, url: publicUrl };
  },
});

// ========== WEATHER ==========

export const getWeather = serverFunction({
  description: "Get current weather and forecast for Augusta, GA",
  params: Type.Object({}),
  exported: true,
  execute: async (sdk: ServerSdk) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const cached = await db.select().from(weatherCache).where(eq(weatherCache.owner, owner)).limit(1);
    const entry = cached[0];
    if (entry && Date.now() - entry.fetchedAt.getTime() < WEATHER_CACHE_TTL_MS) {
      console.log("getWeather: returning cached data");
      return { weather: entry.weatherData, fromCache: true };
    }
    try {
      const [current, forecast] = await Promise.all([
        getCurrentWeather(sdk, { location: "Augusta, Georgia" }),
        getWeatherForecast(sdk, { location: "Augusta, Georgia", days: 5 }),
      ]);
      const weatherData = {
        current: {
          tempF: current.data?.temperature_f ?? 0,
          condition: current.data?.condition ?? "Unknown",
          humidity: current.data?.humidity ?? 0,
          windMph: current.data?.wind_mph ?? 0,
          feelsLikeF: current.data?.feelslike_f ?? 0,
          uv: current.data?.uv ?? 0,
          iconUrl: "",
        },
        forecast: extractForecastDays(forecast).map((d: Record<string, unknown>) => {
          const day = d.day as Record<string, unknown> | undefined;
          const cond = day?.condition as Record<string, unknown> | undefined;
          return {
            date: (d.date as string) ?? "",
            maxTempF: (day?.maxtemp_f as number) ?? 0,
            minTempF: (day?.mintemp_f as number) ?? 0,
            condition: (cond?.text as string) ?? "Unknown",
            chanceOfRain: (day?.daily_chance_of_rain as number) ?? 0,
            iconUrl: cond?.icon ? `https:${cond.icon}` : "",
          };
        }),
      };
      const now = dayjs().tz(getUserTimeZone()).toDate();
      if (entry) {
        await db.update(weatherCache).set({ weatherData, fetchedAt: now }).where(eq(weatherCache.id, entry.id));
      } else {
        await db.insert(weatherCache).values({ owner, weatherData, fetchedAt: now });
      }
      console.log("getWeather: fetched fresh, temp:", weatherData.current.tempF);
      return { weather: weatherData, fromCache: false };
    } catch (error) {
      console.error("getWeather: error", error);
      if (entry) return { weather: entry.weatherData, fromCache: true };
      return { weather: null, fromCache: false };
    }
  },
});

// ========== NEWS ==========

export const getNews = serverFunction({
  description: "Get Masters tournament news and highlights from opening round Thursday onward",
  params: Type.Object({}),
  exported: true,
  execute: async (sdk: ServerSdk) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const cached = await db.select().from(newsCache).where(eq(newsCache.owner, owner)).limit(1);
    const entry = cached[0];
    if (entry && Date.now() - entry.fetchedAt.getTime() < NEWS_CACHE_TTL_MS) {
      console.log("getNews: returning cached,", entry.articles.length, "articles");
      return { articles: entry.articles, fromCache: true };
    }
    try {
      // The Masters opening round is the Thursday of tournament week (2nd full week of April)
      // For 2026 the tournament is April 9-12
      const mastersThursday = `${CURRENT_YEAR}-04-09`;
      console.log("getNews: fetching fresh Masters news from", mastersThursday);

      // Fetch from multiple sources in parallel for best coverage
      const [headlinesResult, exaResult] = await Promise.all([
        // Headlines from live news sources (Guardian, NY Post, CNN, BBC, etc.)
        headlines(sdk, { topic: `Masters golf tournament ${CURRENT_YEAR}` }).catch(err => {
          console.error("getNews: headlines fetch failed", err);
          return null;
        }),
        // Exa web search prioritizing Golf Digest, Golf Magazine, ESPN, The Athletic
        exaWebSearch(sdk, {
          query: `${CURRENT_YEAR} Masters golf tournament Augusta National news highlights`,
          numResults: 15,
          includeDomains: [
            "golfdigest.com", "golf.com", "espn.com", "theathletic.com",
            "masters.com", "pgatour.com", "golfchannel.com",
            "cbssports.com", "nbcsports.com",
          ],
        }).catch(err => {
          console.error("getNews: exa search failed", err);
          return null;
        }),
      ]);

      type ArticleEntry = {
        title: string;
        url: string;
        description: string;
        imageUrl: string;
        source: string;
        pubDate: string;
      };

      const allArticles: ArticleEntry[] = [];
      const seenUrls = new Set<string>();

      // Clean up noisy text from article titles and descriptions
      const cleanTitle = (title: string) => {
        // Strip trailing source suffixes like " - ESPN", " | Golf Channel", " - CBS Sports"
        return title.replace(/\s*[-|–]\s*(ESPN|CBS Sports|Golf Channel|NBC Sports|Golf Digest|GOLF|The Athletic|The Guardian|NY Post|New York Post|Yahoo Sports)\s*$/i, "").trim();
      };
      const cleanDescription = (desc: string, title: string) => {
        // Remove common web page noise: nav text, HTML tags, menu items, metadata
        let cleaned = desc
          .replace(/Skip to (main )?content[^.]*?\n?/gi, "")
          .replace(/Skip to navigation[^.]*?\n?/gi, "")
          .replace(/Sign up to follow your favorites[^.]*?\n?/gi, "")
          .replace(/Favorites\n?/g, "")
          .replace(/Sign up\n?/g, "")
          .replace(/Continue reading\.\.\.?/gi, "")
          .replace(/Introducing:[^\n]*\n?/gi, "")
          .replace(/\$\d+\+?\s*value[^\n]*\n?/gi, "")
          .replace(/Just \$[\d.]+\n?/gi, "")
          .replace(/site:\s*\w+\s*\|[^\n]*\n?/g, "")
          .replace(/<[^>]*>/g, "")
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&#\d+;/g, "")
          // Remove source name prefixes/suffixes that leak into descriptions
          .replace(/\s*[-–|]\s*(ESPN|CBS Sports|Golf Channel|NBC Sports|Golf Digest|GOLF|The Athletic|The Guardian)\s*/gi, " ")
          // Remove standalone "play" from video embed labels
          .replace(/\bplay\b/gi, "")
          // Remove "Getty Images" and similar photo credits
          .replace(/\b(Getty Images|AP Photo|Reuters)\b/gi, "")
          // Remove "on all your devices" and similar UI text
          .replace(/on all your devices\.?/gi, "")
          // Remove "Darren Riehl for GOLF" and similar photo credits
          .replace(/\b\w+ \w+ for (GOLF|ESPN|CBS)\b/gi, "")
          .replace(/\n{2,}/g, " ")
          .replace(/\n/g, " ")
          .replace(/#{1,6}\s*/g, "")
          .replace(/\s{2,}/g, " ")
          .trim();
        // Remove repeated title text from description start
        const cleanedTitle = cleanTitle(title).toLowerCase();
        if (cleaned.toLowerCase().startsWith(cleanedTitle)) {
          cleaned = cleaned.slice(cleanedTitle.length).trim();
        }
        // Find the first sentence-like content (skip fragments under 20 chars)
        const sentences = cleaned.split(/(?<=[.!?])\s+/);
        const meaningful = sentences.filter(s => s.length > 20);
        if (meaningful.length > 0) {
          // Take up to 2 meaningful sentences, max 250 chars
          cleaned = meaningful.slice(0, 2).join(" ");
        }
        return cleaned.slice(0, 250).trim();
      };

      const addArticle = (article: ArticleEntry) => {
        // Deduplicate by base URL (strip query params)
        const baseUrl = article.url.split("?")[0] ?? article.url;
        if (!baseUrl || seenUrls.has(baseUrl)) return;
        // Skip articles with no meaningful title
        if (!article.title || article.title.length < 10) return;
        seenUrls.add(baseUrl);
        allArticles.push({
          ...article,
          title: cleanTitle(article.title),
          description: cleanDescription(article.description, article.title),
        });
      };

      // Process headlines results (ranked by relevance score)
      if (headlinesResult?.headlines) {
        console.log("getNews: got", headlinesResult.headlines.length, "headlines");
        for (const h of headlinesResult.headlines) {
          addArticle({
            title: h.title,
            url: h.url,
            description: h.description ?? h.summary ?? "",
            imageUrl: h.imageUrl ?? "",
            source: h.source,
            pubDate: h.pubDate ?? "",
          });
        }
      }

      // Process Exa web search results
      if (exaResult?.results) {
        console.log("getNews: got", exaResult.results.length, "exa results");
        for (const r of exaResult.results) {
          if (!r.url || !r.title) continue;
          // Extract source name from URL domain
          const domainMatch = r.url.match(/\/\/(?:www\.)?([^/]+)/);
          const sourceName = domainMatch?.[1]?.replace(".com", "").replace(".co.uk", "") ?? "";
          addArticle({
            title: r.title,
            url: r.url,
            description: r.text?.slice(0, 300) ?? r.summary ?? "",
            imageUrl: "",
            source: sourceName,
            pubDate: r.publishedDate ?? "",
          });
        }
      }

      // Filter to only articles from this year's Masters week onward
      const mastersStart = dayjs(mastersThursday).tz(getUserTimeZone()).startOf("day");
      const filtered = allArticles.filter(a => {
        if (!a.pubDate) return true; // Keep articles without dates (likely current)
        const pubDay = dayjs(a.pubDate).tz(getUserTimeZone());
        if (!pubDay.isValid()) return true;
        // Include articles from the Monday of Masters week onward (allow pre-tournament coverage)
        return pubDay.isAfter(mastersStart.subtract(3, "day"));
      });

      // Prioritize preferred sources: Golf Digest, Golf Magazine (golf.com), ESPN, The Athletic
      const prioritySources = ["golfdigest", "golf.com", "espn", "theathletic"];
      filtered.sort((a, b) => {
        const aUrl = a.url.toLowerCase();
        const bUrl = b.url.toLowerCase();
        const aPriority = prioritySources.findIndex(s => aUrl.includes(s));
        const bPriority = prioritySources.findIndex(s => bUrl.includes(s));
        const aIsPriority = aPriority >= 0 ? 1 : 0;
        const bIsPriority = bPriority >= 0 ? 1 : 0;
        // Priority sources first, then preserve original order
        return bIsPriority - aIsPriority;
      });

      // Take top 10
      const articles = filtered.slice(0, 10);
      console.log("getNews: returning", articles.length, "articles after filtering");

      const now = dayjs().tz(getUserTimeZone()).toDate();
      if (entry) {
        await db.update(newsCache).set({ articles, fetchedAt: now }).where(eq(newsCache.id, entry.id));
      } else {
        await db.insert(newsCache).values({ owner, articles, fetchedAt: now });
      }
      return { articles, fromCache: false };
    } catch (error) {
      console.error("getNews: error", error);
      if (entry) return { articles: entry.articles, fromCache: true };
      return { articles: [], fromCache: false };
    }
  },
});

// ========== MASTERS FIELD ==========

export const getMastersField = serverFunction({
  description: "Get the Masters tournament field",
  params: Type.Object({ year: Type.Optional(Type.Number()), forceRefresh: Type.Optional(Type.Boolean()) }),
  exported: true,
  execute: async (sdk: ServerSdk, { year, forceRefresh }) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const fieldYear = year ?? CURRENT_YEAR;
    const cached = await db.select().from(settings)
      .where(and(eq(settings.owner, owner), eq(settings.settingKey, `masters_field_${fieldYear}`)))
      .limit(1);
    if (cached[0] && !forceRefresh) {
      try {
        const fieldData = JSON.parse(cached[0].settingValue);
        console.log("getMastersField: returning cached field with", fieldData.length, "golfers");
        return { field: fieldData, fromCache: true };
      } catch {
        console.log("getMastersField: cache parse error, fetching fresh");
      }
    }
    try {
      // Primary: Masters.com official players JSON API — structured data, no parsing needed
      console.log("getMastersField: fetching from masters.com players JSON API");
      const apiResult = await crawlUrlRaw(sdk, {
        url: `https://www.masters.com/en_US/cms/feeds/players/${fieldYear}/players.json`,
      });
      if (apiResult.success && apiResult.rawHtml) {
        const playersData = JSON.parse(apiResult.rawHtml);
        const playersList = playersData?.players;
        if (Array.isArray(playersList) && playersList.length > 0) {
          const golfers = playersList.map((p: Record<string, unknown>) => ({
            name: String(p.name || `${p.first_name} ${p.last_name}`),
            country: String(p.countryName || "Unknown"),
            mastersId: String(p.id || ""),
            amateur: Boolean(p.amateur),
            pastChampion: Boolean(p.past_champion),
            firstMasters: Boolean(p.first_masters),
          }));
          golfers.sort((a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name));
          console.log("getMastersField: got", golfers.length, "golfers from masters.com JSON API");
          const now = dayjs().tz(getUserTimeZone()).toDate();
          const fieldJson = JSON.stringify(golfers);
          if (cached[0]) {
            await db.update(settings).set({ settingValue: fieldJson, updatedAt: now }).where(eq(settings.id, cached[0].id));
          } else {
            await db.insert(settings).values({
              owner, settingKey: `masters_field_${fieldYear}`, settingValue: fieldJson, updatedAt: now,
            });
          }
          return { field: golfers, fromCache: false };
        }
      }
      console.log("getMastersField: JSON API failed, trying HTML scrape fallback");

      // Fallback: Crawl Masters.com player list HTML page
      const crawlResult = await renderUrlGrabAllContent(sdk, {
        url: "https://www.masters.com/en_US/players/player_list.html",
      });
      if (crawlResult.success && crawlResult.rawHtml) {
        const playerPattern = /alt="Player - ([^"]+)"[^>]*>[^<]*<\/div><div class="caption"><div class="countryRow"><div class="country"><img[^>]*alt="([^"]*) flag"[^>]*>([^<]*)<\/div>/g;
        const golfers: Array<{ name: string; country: string }> = [];
        const seen = new Set<string>();
        let match;
        while ((match = playerPattern.exec(crawlResult.rawHtml)) !== null) {
          const name = match[1]!;
          const country = (match[3] || match[2] || "Unknown").trim();
          if (!seen.has(name)) {
            seen.add(name);
            golfers.push({ name, country });
          }
        }
        golfers.sort((a, b) => a.name.localeCompare(b.name));
        if (golfers.length > 0) {
          console.log("getMastersField: HTML scrape got", golfers.length, "golfers");
          const now = dayjs().tz(getUserTimeZone()).toDate();
          const fieldJson = JSON.stringify(golfers);
          if (cached[0]) {
            await db.update(settings).set({ settingValue: fieldJson, updatedAt: now }).where(eq(settings.id, cached[0].id));
          } else {
            await db.insert(settings).values({
              owner, settingKey: `masters_field_${fieldYear}`, settingValue: fieldJson, updatedAt: now,
            });
          }
          return { field: golfers, fromCache: false };
        }
      }
      console.log("getMastersField: all masters.com methods failed, using Perplexity fallback");

      // Last resort: Perplexity search + LLM extraction
      const result = await sonarSearch(sdk, {
        query: `${fieldYear} Masters golf tournament complete field all players list Augusta National invitees`,
      });
      const prompt = extractFieldTemplate({ year: fieldYear, searchResults: extractSonarResult(result) });
      const extracted = await sdk.callLLM(
        prompt,
        Type.Object({
          golfers: Type.Array(Type.Object({
            name: Type.String(),
            country: Type.String(),
          })),
        }),
        { modelVariant: "STANDARD" },
      );
      if (extracted && extracted.golfers.length > 0) {
        const now = dayjs().tz(getUserTimeZone()).toDate();
        const fieldJson = JSON.stringify(extracted.golfers);
        if (cached[0]) {
          await db.update(settings).set({ settingValue: fieldJson, updatedAt: now }).where(eq(settings.id, cached[0].id));
        } else {
          await db.insert(settings).values({
            owner, settingKey: `masters_field_${fieldYear}`, settingValue: fieldJson, updatedAt: now,
          });
        }
        console.log("getMastersField: Perplexity fallback got", extracted.golfers.length, "golfers");
        return { field: extracted.golfers, fromCache: false };
      }
    } catch (error) {
      console.error("getMastersField: error", error);
    }
    // Return stale cache rather than empty
    if (cached[0]) {
      try {
        const fieldData = JSON.parse(cached[0].settingValue);
        console.log("getMastersField: returning stale cache as last resort with", fieldData.length, "golfers");
        return { field: fieldData, fromCache: true };
      } catch { /* ignore */ }
    }
    return { field: [], fromCache: false };
  },
});

// ========== TV SCHEDULE ==========

export const getTvSchedule = serverFunction({
  description: "Get the Masters TV and streaming schedule",
  params: Type.Object({}),
  exported: true,
  execute: async (sdk: ServerSdk) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const cached = await db.select().from(settings)
      .where(and(eq(settings.owner, owner), eq(settings.settingKey, `tv_schedule_${CURRENT_YEAR}`)))
      .limit(1);
    if (cached[0]) {
      try {
        const schedule = JSON.parse(cached[0].settingValue);
        console.log("getTvSchedule: returning cached");
        return { schedule, fromCache: true };
      } catch {
        console.log("getTvSchedule: cache parse error");
      }
    }
    try {
      const result = await googleSearch(sdk, {
        query: `${CURRENT_YEAR} Masters golf tournament TV schedule streaming how to watch`,
      });
      const searchText = extractSearchResults(result).map((r: Record<string, unknown>) => `${r.title ?? ""}: ${r.snippet ?? ""}`).join("\n\n");
      const prompt = extractTvTemplate({ year: CURRENT_YEAR, searchResults: searchText });
      const extracted = await sdk.callLLM(
        prompt,
        Type.Object({
          schedule: Type.Array(Type.Object({
            day: Type.String(),
            date: Type.String(),
            timeRange: Type.String(),
            channel: Type.String(),
          })),
          streamingOptions: Type.Array(Type.String()),
        }),
        { modelVariant: "FAST" },
      );
      if (extracted) {
        const now = dayjs().tz(getUserTimeZone()).toDate();
        const scheduleJson = JSON.stringify(extracted);
        if (cached[0]) {
          await db.update(settings).set({ settingValue: scheduleJson, updatedAt: now }).where(eq(settings.id, cached[0].id));
        } else {
          await db.insert(settings).values({ owner, settingKey: `tv_schedule_${CURRENT_YEAR}`, settingValue: scheduleJson, updatedAt: now });
        }
        console.log("getTvSchedule: fetched schedule");
        return { schedule: extracted, fromCache: false };
      }
    } catch (error) {
      console.error("getTvSchedule: error", error);
    }
    return { schedule: null, fromCache: false };
  },
});

// ========== SCORE FETCHING (BACKGROUND) ==========

// Helper: save extracted golfer scores to the database
async function saveGolferScores(
  sdk: ServerSdk,
  scoreYear: number,
  golfers: Array<{ name: string; totalScore?: number | null; toPar?: number | null; position?: string | null; round1?: number | null; round2?: number | null; round3?: number | null; round4?: number | null; status?: string | null }>,
) {
  const db = sdk.db<typeof schema>();
  const owner = await getLeagueOwner(sdk);
  const now = dayjs().tz(getUserTimeZone()).toDate();
  const allExisting = await db.select().from(golferScores)
    .where(and(eq(golferScores.owner, owner), eq(golferScores.year, scoreYear)));
  const existingMap = new Map<string, typeof allExisting[number]>();
  for (const e of allExisting) {
    existingMap.set(e.golferName.toLowerCase(), e);
  }
  for (const g of golfers) {
    const data = {
      totalScore: g.totalScore ?? null, toPar: g.toPar ?? null,
      round1: g.round1 ?? null, round2: g.round2 ?? null,
      round3: g.round3 ?? null, round4: g.round4 ?? null,
      position: g.position ?? null, status: g.status ?? null,
      updatedAt: now,
    };
    const existing = existingMap.get(g.name.toLowerCase());
    if (existing) {
      await db.update(golferScores).set(data).where(eq(golferScores.id, existing.id));
    } else {
      const recheck = await db.select().from(golferScores)
        .where(and(eq(golferScores.owner, owner), eq(golferScores.year, scoreYear), eq(golferScores.golferName, g.name)))
        .limit(1);
      if (recheck[0]) {
        await db.update(golferScores).set(data).where(eq(golferScores.id, recheck[0].id));
      } else {
        await db.insert(golferScores).values({ owner, year: scoreYear, golferName: g.name, ...data });
      }
    }
  }
  console.log("saveGolferScores: saved", golfers.length, "scores");
}

// Helper: parse a "to par" string like "-5", "E", "+3" into a number
function parseToParString(val: unknown): number | null {
  if (val === null || val === undefined || val === "" || val === "--") return null;
  const s = String(val).trim();
  if (s === "E" || s === "0") return 0;
  const n = parseInt(s, 10);
  return isNaN(n) ? null : n;
}

// Helper: get the Masters.com player ID-to-name mapping
async function getMastersPlayerMap(sdk: ServerSdk, year: number): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  try {
    const apiResult = await crawlUrlRaw(sdk, {
      url: `https://www.masters.com/en_US/cms/feeds/players/${year}/players.json`,
    });
    if (apiResult.success && apiResult.rawHtml) {
      const data = JSON.parse(apiResult.rawHtml);
      if (Array.isArray(data?.players)) {
        for (const p of data.players) {
          map.set(String(p.id), String(p.name || `${p.first_name} ${p.last_name}`));
        }
      }
    }
  } catch (error) {
    console.error("getMastersPlayerMap: error", error);
  }
  return map;
}

// Helper: extract round total from Masters.com round data
// Round data is an object like { total: 72, scores: [4,4,3,...], roundStatus: "Complete" }
// or total may be null if round is in progress / not started
function extractRoundTotal(roundData: unknown): number | null {
  if (roundData == null) return null;
  // If it's already a number, use it directly
  if (typeof roundData === "number") return roundData;
  if (typeof roundData === "string") {
    const n = parseInt(roundData, 10);
    return isNaN(n) ? null : n;
  }
  // It's an object with { total, scores[], ... }
  if (typeof roundData === "object") {
    const rd = roundData as Record<string, unknown>;
    if (rd.total != null && rd.total !== "") {
      const n = parseInt(String(rd.total), 10);
      if (!isNaN(n)) return n;
    }
    // If total is null but scores exist, sum completed holes
    if (Array.isArray(rd.scores)) {
      const completed = (rd.scores as Array<number | null>).filter((s): s is number => s != null);
      if (completed.length > 0 && completed.length === 18) {
        // Only return sum if round is complete (all 18 holes)
        return completed.reduce((a, b) => a + b, 0);
      }
    }
  }
  return null;
}

// Primary: Fetch scores from Masters.com official JSON feed
async function fetchScoresFromMastersCom(sdk: ServerSdk, scoreYear: number): Promise<boolean> {
  console.log("fetchScoresFromMastersCom: attempting masters.com scores feed");
  try {
    const scoresResult = await crawlUrlRaw(sdk, {
      url: `https://www.masters.com/en_US/scores/feeds/${scoreYear}/scores.json`,
    });
    if (!scoresResult.success || !scoresResult.rawHtml) {
      console.log("fetchScoresFromMastersCom: scores feed not available");
      return false;
    }
    const scoresData = JSON.parse(scoresResult.rawHtml);
    // The scores.json has { fileEpoch, data: { currentRound, player: [...] } } structure
    if (!scoresData?.data || typeof scoresData.data !== "object" || Object.keys(scoresData.data).length === 0) {
      console.log("fetchScoresFromMastersCom: scores feed is empty (tournament not started or no data yet)");
      return false;
    }

    const data = scoresData.data;

    // Also fetch player map as backup for name resolution
    const playerMap = await getMastersPlayerMap(sdk, scoreYear);
    console.log("fetchScoresFromMastersCom: playerMap size:", playerMap.size);

    // Parse player data - Masters.com format:
    // Each player has: id, full_name, first_name, last_name, topar, total, pos, status,
    // round1-4 as objects: { total, scores[], roundStatus, fantasy, teetime }
    const golfers: Array<{ name: string; totalScore: number | null; toPar: number | null; position: string | null; round1: number | null; round2: number | null; round3: number | null; round4: number | null; status: string | null }> = [];

    // Find the player array - Masters.com uses data.player (singular)
    const playerEntries = Array.isArray(data.player) ? data.player
      : Array.isArray(data.players) ? data.players
      : Array.isArray(data) ? data
      : null;

    if (playerEntries) {
      for (const p of playerEntries) {
        // Name: prefer full_name directly on player object, fall back to playerMap
        const id = String(p.id || "");
        const name = String(p.full_name || p.name || p.player_name || "")
          || (p.first_name && p.last_name ? `${p.first_name} ${p.last_name}` : "")
          || playerMap.get(id)
          || "";
        if (!name) continue;

        // Status: "A" = active, "C" = cut, "W" = withdrawn
        const statusRaw = String(p.status || "");
        let status: string | null = null;
        if (statusRaw === "C") status = "cut";
        else if (statusRaw === "W" || statusRaw === "WD") status = "withdrawn";

        golfers.push({
          name: normalizeGolferName(name),
          totalScore: p.total != null && p.total !== "" ? parseInt(String(p.total), 10) : null,
          toPar: parseToParString(p.topar ?? p.to_par ?? p.toPar),
          position: p.pos || p.position || null,
          round1: extractRoundTotal(p.round1),
          round2: extractRoundTotal(p.round2),
          round3: extractRoundTotal(p.round3),
          round4: extractRoundTotal(p.round4),
          status,
        });
      }
    } else if (typeof data === "object") {
      // Fallback: data may be keyed by player ID
      for (const [key, val] of Object.entries(data)) {
        if (typeof val !== "object" || val === null) continue;
        const p = val as Record<string, unknown>;
        const name = String(p.full_name || p.name || p.player_name || "")
          || playerMap.get(key)
          || "";
        if (!name) continue;

        const statusRaw = String(p.status || "");
        let status: string | null = null;
        if (statusRaw === "C") status = "cut";
        else if (statusRaw === "W" || statusRaw === "WD") status = "withdrawn";

        golfers.push({
          name: normalizeGolferName(name),
          totalScore: p.total != null && p.total !== "" ? parseInt(String(p.total as string), 10) : null,
          toPar: parseToParString(p.topar ?? p.to_par ?? (p as Record<string, unknown>).toPar),
          position: String(p.pos || p.position || ""),
          round1: extractRoundTotal(p.round1),
          round2: extractRoundTotal(p.round2),
          round3: extractRoundTotal(p.round3),
          round4: extractRoundTotal(p.round4),
          status,
        });
      }
    }

    if (golfers.length === 0) {
      console.log("fetchScoresFromMastersCom: parsed 0 golfers from scores data");
      return false;
    }

    // Log sample of parsed data for debugging
    const sample = golfers.slice(0, 3).map(g => `${g.name}: toPar=${g.toPar}, pos=${g.position}, r1=${g.round1}`);
    console.log("fetchScoresFromMastersCom: parsed", golfers.length, "golfers. Sample:", sample.join("; "));
    await saveGolferScores(sdk, scoreYear, golfers);

    // Also save hole-by-hole scores from the feed
    // Pars come from data.pars.round1, round2, etc. (arrays of 18 par values)
    // Each player's round has a scores array with per-hole scores
    try {
      const parsData = data.pars as Record<string, number[]> | undefined;
      if (parsData && playerEntries) {
        const db = sdk.db<typeof schema>();
        const owner = await getLeagueOwner(sdk);
        const now = dayjs().tz(getUserTimeZone()).toDate();
        let holeCount = 0;

        for (const p of playerEntries) {
          const name = normalizeGolferName(
            String(p.full_name || p.name || "")
            || (p.first_name && p.last_name ? `${p.first_name} ${p.last_name}` : "")
            || playerMap.get(String(p.id || ""))
            || ""
          );
          if (!name) continue;

          for (let roundNum = 1; roundNum <= 4; roundNum++) {
            const roundKey = `round${roundNum}`;
            const roundData = p[roundKey];
            if (!roundData || typeof roundData !== "object") continue;
            const scores = roundData.scores as Array<number | null> | undefined;
            const roundPars = parsData[roundKey] as number[] | undefined;
            if (!scores || !roundPars) continue;

            for (let holeIdx = 0; holeIdx < scores.length; holeIdx++) {
              const score = scores[holeIdx];
              const par = roundPars[holeIdx];
              if (score == null || par == null) continue;

              // Upsert hole score
              const existing = await db.select().from(holeScores)
                .where(and(
                  eq(holeScores.owner, owner),
                  eq(holeScores.year, scoreYear),
                  eq(holeScores.golferName, name),
                  eq(holeScores.roundNumber, roundNum),
                  eq(holeScores.holeNumber, holeIdx + 1),
                )).limit(1);
              if (existing[0]) {
                await db.update(holeScores).set({ score, par }).where(eq(holeScores.id, existing[0].id));
              } else {
                await db.insert(holeScores).values({ owner, year: scoreYear, golferName: name, roundNumber: roundNum, holeNumber: holeIdx + 1, score, par, createdAt: now });
              }
              holeCount++;
            }
          }
        }
        console.log("fetchScoresFromMastersCom: saved", holeCount, "hole scores");
      }
    } catch (holeError) {
      console.error("fetchScoresFromMastersCom: error saving hole scores (non-fatal)", holeError);
    }

    return true;
  } catch (error) {
    console.error("fetchScoresFromMastersCom: error", error);
    return false;
  }
}

// Fallback: Fetch scores from ESPN (existing approach)
async function fetchScoresFromESPN(sdk: ServerSdk, scoreYear: number): Promise<boolean> {
  console.log("fetchScoresFromESPN: attempting ESPN fallback");
  try {
    const scoreboard = await renderUrlGrabContent(sdk, {
      url: "https://site.api.espn.com/apis/site/v2/sports/golf/pga/scoreboard",
    });
    const content = scoreboard.readableHtml ?? "";
    const mastersMatch = content.match(/"id"\s*:\s*"(\d+)"\s*,\s*"label"\s*:\s*"Masters Tournament"/);
    if (!mastersMatch?.[1]) {
      console.log("fetchScoresFromESPN: Masters not found in scoreboard");
      return false;
    }
    const eventId = mastersMatch[1];
    console.log("fetchScoresFromESPN: Masters event ID:", eventId);
    const leaderboard = await renderUrlGrabContent(sdk, {
      url: `https://site.web.api.espn.com/apis/site/v2/sports/golf/pga/leaderboard?event=${eventId}`,
    });
    const lbContent = leaderboard.readableHtml ?? "";
    if (lbContent.includes("404") || lbContent.includes("error")) {
      console.log("fetchScoresFromESPN: leaderboard not available yet");
      return false;
    }
    const prompt = extractLeaderboardTemplate({ content: lbContent.substring(0, 10000) });
    const extracted = await sdk.callLLM(
      prompt,
      Type.Object({
        golfers: Type.Array(Type.Object({
          name: Type.String(),
          totalScore: Type.Optional(Type.Number()),
          toPar: Type.Optional(Type.Number()),
          position: Type.Optional(Type.String()),
          round1: Type.Optional(Type.Number()),
          round2: Type.Optional(Type.Number()),
          round3: Type.Optional(Type.Number()),
          round4: Type.Optional(Type.Number()),
          status: Type.Optional(Type.String()),
        })),
      }),
      { modelVariant: "STANDARD" },
    );
    if (extracted && extracted.golfers.length > 0) {
      const golfers = extracted.golfers.map(g => ({
        ...g,
        name: normalizeGolferName(g.name),
      }));
      await saveGolferScores(sdk, scoreYear, golfers);
      return true;
    }
    return false;
  } catch (error) {
    console.error("fetchScoresFromESPN: error", error);
    return false;
  }
}

async function fetchLiveScoresCore(sdk: ServerSdk, scoreYear: number) {
  console.log("fetchLiveScoresCore: fetching for year", scoreYear);
  // Try Masters.com official feed first (fast, structured JSON, no AI needed)
  const mastersSuccess = await fetchScoresFromMastersCom(sdk, scoreYear);
  if (mastersSuccess) {
    console.log("fetchLiveScoresCore: successfully used masters.com feed");
    return;
  }
  // Fall back to ESPN scraping + LLM extraction
  const espnSuccess = await fetchScoresFromESPN(sdk, scoreYear);
  if (espnSuccess) {
    console.log("fetchLiveScoresCore: successfully used ESPN fallback");
    return;
  }
  console.log("fetchLiveScoresCore: no score data available from any source");
}

export const fetchLiveScores = backgroundFunction({
  description: "Fetch live leaderboard scores from ESPN during the tournament",
  params: Type.Object({ year: Type.Optional(Type.Number()) }),
  exported: true,
  execute: async (sdk: ServerSdk, { year }) => {
    await fetchLiveScoresCore(sdk, year ?? CURRENT_YEAR);
  },
});

// ========== LIVE CHAT / COMMENTS ==========

export const getComments = serverFunction({
  description: "Get chat comments with pagination",
  params: Type.Object({
    limit: Type.Optional(Type.Number({ default: 50 })),
    beforeId: Type.Optional(Type.Number()),
  }),
  execute: async (sdk: ServerSdk, { limit: limitParam, beforeId }) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const pageSize = limitParam ?? 50;

    const conditions = [eq(comments.owner, owner)];
    if (beforeId) {
      conditions.push(lt(comments.id, beforeId));
    }

    const result = await db.select().from(comments)
      .where(and(...conditions))
      .orderBy(desc(comments.id))
      .limit(pageSize + 1); // fetch one extra to know if there are more

    const hasMore = result.length > pageSize;
    const items = hasMore ? result.slice(0, pageSize) : result;

    // Reverse to chronological order for display
    items.reverse();

    console.log("getComments: found", items.length, "comments, hasMore:", hasMore, "beforeId:", beforeId);
    return { comments: items, hasMore };
  },
});

export const postComment = serverFunction({
  description: "Post a chat comment",
  params: Type.Object({
    patronName: Type.String(),
    message: Type.String(),
  }),
  execute: async (sdk: ServerSdk, { patronName, message }) => {
    const cleanMessage = sanitizeText(message, 1000);
    const cleanName = sanitizeText(patronName, 50);
    if (!cleanMessage || !cleanName) return { success: false, error: "Name and message are required" };
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();
    await db.insert(comments).values({ owner, patronName: cleanName, message: cleanMessage, createdAt: now });
    console.log("postComment:", cleanName, ":", cleanMessage.substring(0, 50));
    return { success: true };
  },
});

// ========== HOLE-BY-HOLE SCORING ==========

export const getHoleScores = serverFunction({
  description: "Get hole-by-hole scores for a golfer in a round",
  params: Type.Object({
    year: Type.Optional(Type.Number()),
    golferName: Type.Optional(Type.String()),
  }),
  execute: async (sdk: ServerSdk, { year, golferName }) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const scoreYear = year ?? CURRENT_YEAR;
    let result;
    if (golferName) {
      result = await db.select().from(holeScores)
        .where(and(eq(holeScores.owner, owner), eq(holeScores.year, scoreYear), eq(holeScores.golferName, golferName)));
    } else {
      result = await db.select().from(holeScores)
        .where(and(eq(holeScores.owner, owner), eq(holeScores.year, scoreYear)));
    }
    console.log("getHoleScores: found", result.length, "hole scores");
    return { holeScores: result };
  },
});

export const updateHoleScore = serverFunction({
  description: "Update a hole score for a golfer in a specific round/hole",
  params: Type.Object({
    year: Type.Number(),
    golferName: Type.String(),
    roundNumber: Type.Number(),
    holeNumber: Type.Number(),
    score: Type.Number(),
    par: Type.Number(),
  }),
  execute: async (sdk: ServerSdk, { year, golferName, roundNumber, holeNumber, score, par }) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();
    const existing = await db.select().from(holeScores)
      .where(and(
        eq(holeScores.owner, owner),
        eq(holeScores.year, year),
        eq(holeScores.golferName, golferName),
        eq(holeScores.roundNumber, roundNumber),
        eq(holeScores.holeNumber, holeNumber),
      )).limit(1);
    if (existing[0]) {
      await db.update(holeScores).set({ score, par }).where(eq(holeScores.id, existing[0].id));
    } else {
      await db.insert(holeScores).values({ owner, year, golferName, roundNumber, holeNumber, score, par, createdAt: now });
    }
    console.log("updateHoleScore:", golferName, "R" + roundNumber, "H" + holeNumber, "=", score);
    return { success: true };
  },
});

// ========== GOLFER STATS & COMPARISON ==========

export const getGolferStats = serverFunction({
  description: "Get detailed stats for all golfers including round breakdown and comparison data",
  params: Type.Object({ year: Type.Optional(Type.Number()) }),
  execute: async (sdk: ServerSdk, { year }) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const statsYear = year ?? CURRENT_YEAR;
    const scores = await db.select().from(golferScores)
      .where(and(eq(golferScores.owner, owner), eq(golferScores.year, statsYear)));
    const picks = await db.select().from(draftPicks)
      .where(and(eq(draftPicks.owner, owner), eq(draftPicks.year, statsYear)));
    const holes = await db.select().from(holeScores)
      .where(and(eq(holeScores.owner, owner), eq(holeScores.year, statsYear)));

    const golferStats = scores.map(s => {
      const rounds = [s.round1, s.round2, s.round3, s.round4].filter((r): r is number => r !== null);
      const avgRound = rounds.length > 0 ? rounds.reduce((a, b) => a + b, 0) / rounds.length : null;
      const bestRound = rounds.length > 0 ? Math.min(...rounds) : null;
      const worstRound = rounds.length > 0 ? Math.max(...rounds) : null;
      const pick = picks.find(p => p.golferName.toLowerCase() === s.golferName.toLowerCase());
      const golferHoles = holes.filter(h => h.golferName === s.golferName);
      const eagles = golferHoles.filter(h => h.score <= h.par - 2).length;
      const birdies = golferHoles.filter(h => h.score === h.par - 1).length;
      const pars = golferHoles.filter(h => h.score === h.par).length;
      const bogeys = golferHoles.filter(h => h.score === h.par + 1).length;
      const doubles = golferHoles.filter(h => h.score >= h.par + 2).length;
      return {
        golferName: s.golferName,
        toPar: s.toPar,
        totalScore: s.totalScore,
        position: s.position,
        round1: s.round1,
        round2: s.round2,
        round3: s.round3,
        round4: s.round4,
        avgRound,
        bestRound,
        worstRound,
        patronName: pick?.patronName ?? null,
        isCut: pick?.isCut ?? false,
        eagles,
        birdies,
        pars,
        bogeys,
        doubleBogeyPlus: doubles,
      };
    });
    console.log("getGolferStats: computed stats for", golferStats.length, "golfers");
    return { stats: golferStats };
  },
});

// ========== PATRON DASHBOARD ==========

export const getPatronDashboard = serverFunction({
  description: "Get comprehensive patron standings across all categories",
  params: Type.Object({ year: Type.Optional(Type.Number()) }),
  execute: async (sdk: ServerSdk, { year }) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const dashYear = year ?? CURRENT_YEAR;
    const picks = await db.select().from(draftPicks)
      .where(and(eq(draftPicks.owner, owner), eq(draftPicks.year, dashYear)));
    const scores = await db.select().from(golferScores)
      .where(and(eq(golferScores.owner, owner), eq(golferScores.year, dashYear)));
    const allPatrons = await db.select().from(patrons).where(eq(patrons.owner, owner));
    const activePatrons = allPatrons.filter(p => p.isActive !== false);
    const allHistory = await db.select().from(history).where(eq(history.owner, owner));

    const scoreMap = new Map<string, typeof scores[number]>();
    for (const s of scores) scoreMap.set(s.golferName.toLowerCase(), s);

    const dashboard = activePatrons.map(patron => {
      const patronPicks = picks.filter(p => p.patronName === patron.name);
      const golferScoresList = patronPicks.map(p => {
        const s = scoreMap.get(p.golferName.toLowerCase());
        return {
          golferName: p.golferName,
          toPar: s?.toPar ?? null,
          position: s?.position ?? null,
          isCut: p.isCut,
          round: p.round,
        };
      });
      const activeGolfers = golferScoresList.filter(g => !g.isCut && g.toPar !== null)
        .sort((a, b) => (a.toPar ?? 999) - (b.toPar ?? 999));
      const bestThree = activeGolfers.slice(0, 3);
      const teamScore = bestThree.length === 3 ? bestThree.reduce((s, g) => s + (g.toPar ?? 0), 0) : null;
      const bestGolfer = activeGolfers[0] ?? null;
      const champWins = allHistory.filter(h => h.winnerName === patron.name && h.awardType === "champion").length;
      const teamWins = allHistory.filter(h => h.winnerName === patron.name && h.awardType === "team_champion").length;
      const textWins = allHistory.filter(h => h.winnerName === patron.name && h.awardType === "text_of_tournament").length;
      return {
        patronName: patron.name,
        teamName: patron.teamName,
        photoUrl: patron.photoUrl,
        title: patron.title,
        golfers: golferScoresList,
        teamScore,
        bestGolferName: bestGolfer?.golferName ?? null,
        bestGolferScore: bestGolfer?.toPar ?? null,
        champWins,
        teamWins,
        textWins,
        totalPicks: patronPicks.length,
        cutGolfers: patronPicks.filter(p => p.isCut).length,
      };
    });

    dashboard.sort((a, b) => {
      if (a.teamScore === null && b.teamScore === null) return 0;
      if (a.teamScore === null) return 1;
      if (b.teamScore === null) return -1;
      return a.teamScore - b.teamScore;
    });
    console.log("getPatronDashboard: computed for", dashboard.length, "patrons");
    return { dashboard };
  },
});

// ========== COURSE DATA (Augusta National Holes) ==========

const AUGUSTA_HOLES = [
  { hole: 1, name: "Tea Olive", par: 4, yards: 445, difficulty: 4, description: "A right-to-left dogleg that drops sharply from tee to green. The narrow fairway is flanked by tall pines, and the large, sloping green is one of the trickiest to putt.", history: "Lengthened by 60 yards in 2002. Jack Nicklaus aced this as a par 4 concept hole in practice rounds." },
  { hole: 2, name: "Pink Dogwood", par: 5, yards: 575, difficulty: 8, description: "A sweeping downhill par 5 that doglegs left. Big hitters can reach in two, but a deep bunker guards the front of the green.", history: "Bubba Watson's famous hook shot from the trees to win the 2012 playoff wasn't here — but this hole has produced more eagles than any other." },
  { hole: 3, name: "Flowering Peach", par: 4, yards: 350, difficulty: 14, description: "The shortest par 4 on the course. A precision tee shot is rewarded with a short approach to a small, elevated green with steep drop-offs.", history: "One of the original holes virtually unchanged since the course opened in 1934. The green was rebuilt in 2006." },
  { hole: 4, name: "Flowering Crab Apple", par: 3, yards: 240, difficulty: 12, description: "The longest par 3 at Augusta. The green is wide but shallow, with two deep bunkers left and a steep slope right.", history: "Jeff Sluman made a hole-in-one here in 1992. The hole has been lengthened significantly from its original 190 yards." },
  { hole: 5, name: "Magnolia", par: 4, yards: 495, difficulty: 2, description: "A demanding uphill par 4 with a fairway bunker complex on the left. The severely sloped green is one of the most difficult on the course.", history: "Tiger Woods hit one of the greatest shots ever here in 2019 — a towering approach that set up birdie on his way to his 5th green jacket." },
  { hole: 6, name: "Juniper", par: 3, yards: 180, difficulty: 16, description: "A dramatic downhill par 3 to one of the largest greens on the course. The green slopes severely from back to front.", history: "Jamie Donaldson made a hole-in-one here in 2013. The green is over 7,000 square feet with extreme undulations." },
  { hole: 7, name: "Pampas", par: 4, yards: 450, difficulty: 6, description: "A classic risk-reward par 4. The narrow fairway leads to a small green tucked into the trees with a steep drop-off behind.", history: "The most-redesigned hole on the course. It has gone through at least five major changes since 1934." },
  { hole: 8, name: "Yellow Jasmine", par: 5, yards: 570, difficulty: 10, description: "A dramatic par 5 that climbs 80 feet from fairway to green — the biggest elevation change on the course. The green is set on a hilltop with mounds guarding the entrance.", history: "Bruce Devlin eagled this hole four times in the 1967 Masters. The mound in front of the green was added by Bobby Jones himself." },
  { hole: 9, name: "Carolina Cherry", par: 4, yards: 460, difficulty: 7, description: "A sharp downhill left-to-right dogleg. The sloping green is one of the most severe, funneling everything toward the left front.", history: "Ben Hogan famously said the only way to play this hole was to aim at the trees and let it fade. The green was rebuilt in 2002." },
  { hole: 10, name: "Camellia", par: 4, yards: 495, difficulty: 1, description: "The hardest hole at Augusta. A dramatic 75-foot downhill left-to-right drive leads to a green that slopes sharply from right to left with a deep bunker left.", history: "The start of Amen Corner. Larry Mize chipped in from 140 feet here to win the 1987 playoff over Greg Norman — one of the most famous shots in Masters history." },
  { hole: 11, name: "White Dogwood", par: 4, yards: 520, difficulty: 3, description: "A demanding dogleg left with water guarding the entire left side of the green. One of the most iconic and feared approach shots in golf.", history: "Ben Hogan said if you ever saw him on the 11th green in two, you'd know he'd missed his shot. The pond has claimed countless Masters dreams." },
  { hole: 12, name: "Golden Bell", par: 3, yards: 155, difficulty: 18, description: "The heart of Amen Corner. A tiny, shallow green sits between Rae's Creek in front and bunkers behind. Swirling winds make club selection a guessing game.", history: "The most famous par 3 in golf. Tom Weiskopf made 13 here in 1980. Tiger Woods dunked five balls in 2020 for a 10. The wind through the trees can shift three times during one swing." },
  { hole: 13, name: "Azalea", par: 5, yards: 510, difficulty: 13, description: "A sharp left-to-right dogleg around the corner of Rae's Creek. Reachable in two for long hitters, but the creek and azaleas await anything short.", history: "Jeff Maggert's ball bounced off the bank and back into the creek in 2003 for a triple bogey. The azaleas behind the green bloom during Masters week, providing the tournament's iconic backdrop." },
  { hole: 14, name: "Chinese Fir", par: 4, yards: 440, difficulty: 9, description: "The only hole with no bunkers. The wide fairway narrows to a green with the most severe slopes on the course — a four-putt is not uncommon.", history: "The green has more than 4 feet of elevation change. Ken Green four-putted here from 15 feet in 1989." },
  { hole: 15, name: "Firethorn", par: 5, yards: 550, difficulty: 11, description: "A reachable par 5 with a pond guarding the front of the green. The risk-reward second shot over water defines Masters drama.", history: "Gene Sarazen made his famous 'Shot Heard Round the World' double eagle here in 1935 with a 4-wood from 235 yards. The pond was added in 1952." },
  { hole: 16, name: "Redbud", par: 3, yards: 170, difficulty: 17, description: "A picturesque par 3 over water. The green has a pronounced ridge that feeds balls toward the hole — or into the water.", history: "Tiger Woods' chip-in in 2005 — the ball pausing on the lip before dropping — is the most replayed shot in Masters history. There have been 22 aces on this hole." },
  { hole: 17, name: "Nandina", par: 4, yards: 440, difficulty: 5, description: "Known as 'Nandina,' this demanding par 4 features the famous Eisenhower Tree (removed in 2014) and a two-tiered green that's nearly impossible to get close if you're on the wrong level.", history: "The loblolly pine known as the Eisenhower Tree stood here for decades until an ice storm felled it in 2014. Dwight Eisenhower reportedly wanted it removed." },
  { hole: 18, name: "Holly", par: 4, yards: 465, difficulty: 15, description: "The uphill finishing hole. The fairway is lined with tall pines, and the two-tiered green is framed by twin bunkers — the perfect amphitheater for a dramatic finish.", history: "Sandy Lyle hit a legendary bunker shot to set up a birdie and win in 1988. Phil Mickelson's joyful leap after his first Masters win in 2004 happened right on this green." },
];

export const getCourseData = serverFunction({
  description: "Get Augusta National course data with hole-by-hole info, difficulty ratings, and history",
  params: Type.Object({}),
  execute: async (sdk: ServerSdk) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const allHoleScores = await db.select().from(holeScores).where(and(eq(holeScores.owner, owner), eq(holeScores.year, CURRENT_YEAR)));

    const holesWithStats = AUGUSTA_HOLES.map(h => {
      const holeData = allHoleScores.filter(s => s.holeNumber === h.hole);
      const avgScore = holeData.length > 0
        ? holeData.reduce((sum, s) => sum + s.score, 0) / holeData.length
        : null;
      const birdies = holeData.filter(s => s.score < h.par).length;
      const bogeyPlus = holeData.filter(s => s.score > h.par).length;
      return {
        ...h,
        avgScore,
        avgToPar: avgScore !== null ? +(avgScore - h.par).toFixed(2) : null,
        birdieCount: birdies,
        bogeyPlusCount: bogeyPlus,
        totalScoresRecorded: holeData.length,
      };
    });
    console.log("getCourseData: returning", holesWithStats.length, "holes");
    return { holes: holesWithStats, totalPar: 72, totalYards: 7545 };
  },
});

// ========== GOLFER HEADSHOTS ==========

export const fetchGolferHeadshots = backgroundFunction({
  description: "Fetch headshot photos for all drafted golfers, using Masters.com images first",
  params: Type.Object({ year: Type.Optional(Type.Number()) }),
  execute: async (sdk: ServerSdk, { year }) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const pickYear = year ?? CURRENT_YEAR;
    const picks = await db.select().from(draftPicks)
      .where(and(eq(draftPicks.owner, owner), eq(draftPicks.year, pickYear)));

    // Only fetch for picks missing headshots
    const needsPhoto = picks.filter(p => !p.golferImageUrl);
    console.log("fetchGolferHeadshots:", needsPhoto.length, "of", picks.length, "picks need photos");

    // Build Masters.com name-to-ID map for official headshots
    const mastersNameMap = new Map<string, string>();
    try {
      const playerMap = await getMastersPlayerMap(sdk, pickYear);
      for (const [id, name] of playerMap) {
        mastersNameMap.set(name.toLowerCase(), id);
      }
      console.log("fetchGolferHeadshots: built Masters.com player map with", mastersNameMap.size, "entries");
    } catch (error) {
      console.log("fetchGolferHeadshots: couldn't fetch Masters.com player map, will use ESPN", error);
    }

    for (const pick of needsPhoto) {
      try {
        // Primary: Use Masters.com official player photos
        const mastersId = mastersNameMap.get(pick.golferName.toLowerCase());
        if (mastersId) {
          const mastersPhotoUrl = `https://images.masters.com/players/${pickYear}/240x240/${mastersId}.jpg`;
          await db.update(draftPicks)
            .set({ golferImageUrl: mastersPhotoUrl })
            .where(eq(draftPicks.id, pick.id));
          console.log("fetchGolferHeadshots: Masters.com photo for", pick.golferName, "ID:", mastersId);
          continue;
        }

        // Fallback: ESPN search for players not in Masters.com map
        const searchUrl = `https://site.web.api.espn.com/apis/common/v3/search?query=${encodeURIComponent(pick.golferName)}&limit=1&type=player&sport=golf`;
        const response = await fetch(searchUrl);
        const data = await response.json() as { items?: Array<{ id?: string; displayName?: string }> };
        const espnId = data.items?.[0]?.id;
        if (espnId) {
          const headshotUrl = `https://a.espncdn.com/combiner/i?img=/i/headshots/golf/players/full/${espnId}.png&w=160&h=160`;
          await db.update(draftPicks)
            .set({ golferImageUrl: headshotUrl })
            .where(eq(draftPicks.id, pick.id));
          console.log("fetchGolferHeadshots: ESPN fallback for", pick.golferName, "ESPN ID:", espnId);
        } else {
          console.log("fetchGolferHeadshots: no match for", pick.golferName);
        }
      } catch (error) {
        console.error("fetchGolferHeadshots: error for", pick.golferName, error);
      }
    }
    console.log("fetchGolferHeadshots: done");
  },
});

// ========== BETS ==========

export const getBets = serverFunction({
  description: "Get all bets for the current tournament year",
  params: Type.Object({}),
  execute: async (sdk: ServerSdk) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const result = await db.select().from(bets)
      .where(and(eq(bets.owner, owner), eq(bets.year, CURRENT_YEAR)))
      .orderBy(desc(bets.createdAt));
    console.log("getBets: found", result.length, "bets");
    return { bets: result };
  },
});

export const createBet = serverFunction({
  description: "Propose a new bet to one or more patrons",
  params: Type.Object({
    proposerName: Type.String(),
    targetNames: Type.Array(Type.String(), { minItems: 1 }),
    description: Type.String({ minLength: 1 }),
    stakes: Type.Number({ minimum: 1, default: 1 }),
    ballType: Type.String({ default: "Any" }),
  }),
  execute: async (sdk: ServerSdk, { proposerName, targetNames, description, stakes, ballType }) => {
    const cleanDescription = sanitizeText(description, 500);
    const cleanProposerName = sanitizeText(proposerName, 50);
    const cleanBallType = sanitizeText(ballType, 50);
    const cleanTargetNames = targetNames.map(n => sanitizeText(n, 50)).filter(Boolean);
    if (!cleanDescription || !cleanProposerName || cleanTargetNames.length === 0) return { success: false, error: "Proposer name, at least one target name, and description are required" };
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();

    // Create one bet row per challenged patron
    for (const cleanTargetName of cleanTargetNames) {
      await db.insert(bets).values({
        owner, year: CURRENT_YEAR, proposerName: cleanProposerName, targetName: cleanTargetName,
        description: cleanDescription, stakes, ballType: cleanBallType || "Any", status: "pending", createdAt: now,
      });
      console.log("createBet:", cleanProposerName, "->", cleanTargetName, ":", stakes, cleanBallType, cleanDescription.substring(0, 50));
    }

    // Send push notification to alert all challenged patrons
    try {
      const ballLabel = stakes === 1 ? `${stakes} ${cleanBallType} ball` : `${stakes} ${cleanBallType} balls`;
      const targetList = cleanTargetNames.join(", ");
      await create_agent_post(sdk, {
        shortMessage: `${cleanProposerName} challenged ${targetList} to a wager!`,
        priority: "urgent",
        duration: "read_once",
        attachments: [{
          type: "markdown",
          content: `**New Wager Offer**\n\n${cleanProposerName} has proposed a bet to ${targetList}:\n\n> ${cleanDescription}\n\n**Stakes:** ${ballLabel}\n\nHead to the Stats → Wagers tab to accept or decline.`,
        }],
      });
      console.log("createBet: push notification sent for wager", cleanProposerName, "->", targetList);
    } catch (error) {
      console.error("createBet: failed to send push notification", error);
    }

    return { success: true };
  },
});

export const respondToBet = serverFunction({
  description: "Accept or decline a bet",
  params: Type.Object({
    betId: Type.Number(),
    response: Type.Union([Type.Literal("accepted"), Type.Literal("declined")]),
    patronName: Type.String(),
  }),
  execute: async (sdk: ServerSdk, { betId, response, patronName }) => {
    const cleanPatronName = sanitizeText(patronName, 50);
    if (!cleanPatronName) return { success: false, error: "Patron name is required" };
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();
    // Fix #5: Verify target name first, then use conditional update (status=pending in WHERE)
    // to prevent race condition if two responses arrive simultaneously
    const existing = await db.select().from(bets)
      .where(and(eq(bets.id, betId), eq(bets.owner, owner)));
    if (!existing[0] || existing[0].targetName !== cleanPatronName) {
      console.log("respondToBet: unauthorized", betId, cleanPatronName);
      return { success: false, error: "Not authorized to respond to this bet" };
    }
    if (existing[0].status !== "pending") {
      console.log("respondToBet: bet already responded to", betId, "status:", existing[0].status);
      return { success: false, error: "This bet has already been responded to" };
    }
    // Atomic conditional update: only changes if still pending
    const updated = await db.update(bets).set({ status: response, resolvedAt: response === "declined" ? now : undefined })
      .where(and(eq(bets.id, betId), eq(bets.owner, owner), eq(bets.status, "pending")));
    console.log("respondToBet:", cleanPatronName, response, "bet #", betId);
    return { success: true };
  },
});

export const cancelBet = serverFunction({
  description: "Cancel a pending bet (only the proposer can cancel)",
  params: Type.Object({
    betId: Type.Number(),
    patronName: Type.String(),
  }),
  execute: async (sdk: ServerSdk, { betId, patronName }) => {
    const cleanPatronName = sanitizeText(patronName, 50);
    if (!cleanPatronName) return { success: false, error: "Patron name is required" };
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const existing = await db.select().from(bets)
      .where(and(eq(bets.id, betId), eq(bets.owner, owner)));
    if (!existing[0] || existing[0].proposerName !== cleanPatronName) {
      console.log("cancelBet: unauthorized", betId, cleanPatronName);
      return { success: false, error: "Only the proposer can cancel this wager" };
    }
    if (existing[0].status !== "pending") {
      console.log("cancelBet: bet not pending", betId, "status:", existing[0].status);
      return { success: false, error: "Can only cancel a pending wager" };
    }
    const now = dayjs().tz(getUserTimeZone()).toDate();
    await db.update(bets).set({ status: "cancelled", resolvedAt: now })
      .where(and(eq(bets.id, betId), eq(bets.owner, owner), eq(bets.status, "pending")));
    console.log("cancelBet:", cleanPatronName, "cancelled bet #", betId);
    return { success: true };
  },
});

export const settleBet = serverFunction({
  description: "Settle an accepted bet by declaring a winner",
  params: Type.Object({
    betId: Type.Number(),
    winnerName: Type.String(),
    settledBy: Type.String(),
  }),
  execute: async (sdk: ServerSdk, { betId, winnerName, settledBy }) => {
    const cleanWinnerName = sanitizeText(winnerName, 50);
    const cleanSettledBy = sanitizeText(settledBy, 50);
    if (!cleanWinnerName || !cleanSettledBy) return { success: false, error: "Winner name and settled by are required" };
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();
    const existing = await db.select().from(bets)
      .where(and(eq(bets.id, betId), eq(bets.owner, owner), eq(bets.status, "accepted")));
    if (!existing[0]) {
      return { success: false, error: "Bet not found or not accepted" };
    }
    // Fix #6: Validate winner is one of the two bet participants
    const bet = existing[0];
    if (cleanWinnerName !== bet.proposerName && cleanWinnerName !== bet.targetName) {
      console.log("settleBet: BLOCKED - winner", cleanWinnerName, "is not a participant in bet #", betId);
      return { success: false, error: `Winner must be either ${bet.proposerName} or ${bet.targetName}` };
    }
    await db.update(bets).set({ status: "settled", winnerName: cleanWinnerName, settledBy: cleanSettledBy, resolvedAt: now })
      .where(and(eq(bets.id, betId), eq(bets.owner, owner), eq(bets.status, "accepted")));
    console.log("settleBet: bet #", betId, "won by", cleanWinnerName, "settled by", cleanSettledBy);
    return { success: true };
  },
});

// ========== GOLFER HISTORY ==========

export const getGolferHistoricalStats = serverFunction({
  description: "Get cached historical Masters performance for golfers",
  params: Type.Object({}),
  execute: async (sdk: ServerSdk) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const result = await db.select().from(golferHistoryCache).where(eq(golferHistoryCache.owner, owner));
    console.log("getGolferHistoricalStats: found", result.length, "golfer histories");
    return { histories: result };
  },
});

export const clearGolferHistoryCache = serverFunction({
  description: "Clear cached golfer history data so it re-fetches fresh",
  params: Type.Object({}),
  execute: async (sdk: ServerSdk) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const deleted = await db.delete(golferHistoryCache).where(eq(golferHistoryCache.owner, owner)).returning();
    console.log("clearGolferHistoryCache: cleared", deleted.length, "cached entries");
    return { cleared: deleted.length };
  },
});

export const fetchGolferHistory = backgroundFunction({
  description: "Fetch historical Masters performance for a golfer via web search",
  params: Type.Object({ golferName: Type.String() }),
  execute: async (sdk: ServerSdk, { golferName }) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();

    console.log("fetchGolferHistory: fetching history for", golferName);
    try {
      const searchResult = await sonarProSearch(sdk, {
        query: `${golferName} Masters Tournament Augusta National complete history results finishes wins appearances cuts made`,
        search_domain_filter: ["masters.com", "espn.com", "pgatour.com", "wikipedia.org", "golfchannel.com"],
      });
      const content = typeof searchResult === "string" ? searchResult : JSON.stringify(searchResult);
      console.log("fetchGolferHistory: search returned content length", content.length, "for", golferName);

      const extracted = await sdk.callLLM(
        extractGolferHistoryTemplate({ golferName, content }),
        Type.Object({
          pastFinishes: Type.Array(Type.Object({
            year: Type.Number(),
            position: Type.String(),
            score: Type.String(),
            toPar: Type.Number(),
          })),
          mastersAppearances: Type.Number(),
          mastersCuts: Type.Number(),
          bestFinish: Type.String(),
          avgScore: Type.Union([Type.Number(), Type.Null()]),
          mastersWins: Type.Number(),
        }),
        { modelVariant: "STANDARD" },
      );

      if (!extracted) {
        console.error("fetchGolferHistory: LLM returned null for", golferName);
        return;
      }

      // Upsert the cache
      const existing = await db.select().from(golferHistoryCache)
        .where(and(eq(golferHistoryCache.owner, owner), eq(golferHistoryCache.golferName, golferName)));
      if (existing[0]) {
        await db.update(golferHistoryCache).set({ historyData: extracted, fetchedAt: now })
          .where(eq(golferHistoryCache.id, existing[0].id));
      } else {
        await db.insert(golferHistoryCache).values({
          owner, golferName, historyData: extracted, fetchedAt: now,
        });
      }
      console.log("fetchGolferHistory: saved history for", golferName);
    } catch (error) {
      console.error("fetchGolferHistory: failed for", golferName, error);
    }
  },
});

export const fetchMissingGolferHistories = backgroundFunction({
  description: "Fetch historical Masters data for golfers not yet cached",
  params: Type.Object({ golferNames: Type.Array(Type.String()) }),
  execute: async (sdk: ServerSdk, { golferNames }) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const cached = await db.select({ golferName: golferHistoryCache.golferName })
      .from(golferHistoryCache).where(eq(golferHistoryCache.owner, owner));
    const cachedNames = new Set(cached.map(c => c.golferName.toLowerCase()));
    const missing = golferNames.filter(n => !cachedNames.has(n.toLowerCase()));
    console.log("fetchMissingGolferHistories:", missing.length, "of", golferNames.length, "need fetching");
    const now = dayjs().tz(getUserTimeZone()).toDate();
    for (const golferName of missing) {
      try {
        const searchResult = await sonarProSearch(sdk, {
          query: `${golferName} Masters Tournament Augusta National complete history results finishes wins appearances cuts made`,
          search_domain_filter: ["masters.com", "espn.com", "pgatour.com", "wikipedia.org", "golfchannel.com"],
        });
        const content = typeof searchResult === "string" ? searchResult : JSON.stringify(searchResult);
        console.log("fetchMissingGolferHistories: search returned content length", content.length, "for", golferName);
        const extracted = await sdk.callLLM(
          extractGolferHistoryTemplate({ golferName, content }),
          Type.Object({
            pastFinishes: Type.Array(Type.Object({
              year: Type.Number(),
              position: Type.String(),
              score: Type.String(),
              toPar: Type.Number(),
            })),
            mastersAppearances: Type.Number(),
            mastersCuts: Type.Number(),
            bestFinish: Type.String(),
            avgScore: Type.Union([Type.Number(), Type.Null()]),
            mastersWins: Type.Number(),
          }),
          { modelVariant: "STANDARD" },
        );
        if (extracted) {
          await db.insert(golferHistoryCache).values({
            owner, golferName, historyData: extracted, fetchedAt: now,
          });
          console.log("fetchMissingGolferHistories: saved", golferName);
        }
      } catch (error) {
        console.error("fetchMissingGolferHistories: failed for", golferName, error);
      }
    }
  },
});

// ========== CHALLENGES ==========

export const getChallenges = serverFunction({
  description: "Get all scoring challenges/disputes",
  params: Type.Object({}),
  execute: async (sdk: ServerSdk) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const result = await db.select().from(challenges)
      .where(eq(challenges.owner, owner));
    console.log("getChallenges: found", result.length, "challenges");
    return { challenges: result };
  },
});

export const createChallenge = serverFunction({
  description: "Create a new scoring challenge or dispute",
  params: Type.Object({
    patronName: Type.String(),
    challengeType: Type.String(),
    description: Type.String(),
    golferName: Type.Optional(Type.String()),
  }),
  execute: async (sdk: ServerSdk, { patronName, challengeType, description, golferName }) => {
    const cleanPatronName = sanitizeText(patronName, 50);
    const cleanChallengeType = sanitizeText(challengeType, 100);
    const cleanDescription = sanitizeText(description, 2000);
    if (!cleanPatronName || !cleanChallengeType || !cleanDescription) return { success: false, error: "Patron name, challenge type, and description are required" };
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();
    await db.insert(challenges).values({
      owner, year: CURRENT_YEAR, patronName: cleanPatronName, challengeType: cleanChallengeType, description: cleanDescription, golferName, createdAt: now,
    });
    console.log("createChallenge: new challenge from", cleanPatronName, "type:", cleanChallengeType);
    return { success: true };
  },
});

export const resolveChallenge = serverFunction({
  description: "Resolve a scoring challenge (Commissioner only)",
  params: Type.Object({
    challengeId: Type.Number(),
    status: Type.String(),
    resolution: Type.String(),
    resolvedBy: Type.String(),
  }),
  execute: async (sdk: ServerSdk, { challengeId, status, resolution, resolvedBy }) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();
    await db.update(challenges).set({ status, resolution, resolvedBy, resolvedAt: now })
      .where(and(eq(challenges.id, challengeId), eq(challenges.owner, owner)));
    console.log("resolveChallenge: challenge #", challengeId, "resolved as", status);
    return { success: true };
  },
});

// ========== NOTIFICATION PREFERENCES ==========

export const getNotificationPrefs = serverFunction({
  description: "Get notification preferences for a patron",
  params: Type.Object({ patronName: Type.String() }),
  execute: async (sdk: ServerSdk, { patronName }) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const result = await db.select().from(notificationPreferences)
      .where(and(eq(notificationPreferences.owner, owner), eq(notificationPreferences.patronName, patronName)));
    if (result[0]) {
      return { prefs: result[0] };
    }
    // Return defaults — all off
    return {
      prefs: {
        patronName,
        leaderChanges: false,
        scoreUpdates: false,
        cutsAnnounced: false,
        withdrawals: false,
        allNotifications: false,
      },
    };
  },
});

export const saveNotificationPrefs = serverFunction({
  description: "Save notification preferences for a patron",
  params: Type.Object({
    patronName: Type.String(),
    leaderChanges: Type.Optional(Type.Boolean()),
    scoreUpdates: Type.Optional(Type.Boolean()),
    cutsAnnounced: Type.Optional(Type.Boolean()),
    withdrawals: Type.Optional(Type.Boolean()),
    allNotifications: Type.Optional(Type.Boolean()),
  }),
  execute: async (sdk: ServerSdk, { patronName, ...prefs }) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();

    const existing = await db.select().from(notificationPreferences)
      .where(and(eq(notificationPreferences.owner, owner), eq(notificationPreferences.patronName, patronName)));

    const updateData: Record<string, unknown> = { updatedAt: now };
    if (prefs.leaderChanges !== undefined) updateData.leaderChanges = prefs.leaderChanges;
    if (prefs.scoreUpdates !== undefined) updateData.scoreUpdates = prefs.scoreUpdates;
    if (prefs.cutsAnnounced !== undefined) updateData.cutsAnnounced = prefs.cutsAnnounced;
    if (prefs.withdrawals !== undefined) updateData.withdrawals = prefs.withdrawals;
    if (prefs.allNotifications !== undefined) updateData.allNotifications = prefs.allNotifications;

    if (existing[0]) {
      await db.update(notificationPreferences).set(updateData)
        .where(eq(notificationPreferences.id, existing[0].id));
    } else {
      await db.insert(notificationPreferences).values({
        owner, patronName,
        leaderChanges: prefs.leaderChanges ?? false,
        scoreUpdates: prefs.scoreUpdates ?? false,
        cutsAnnounced: prefs.cutsAnnounced ?? false,
        withdrawals: prefs.withdrawals ?? false,
        allNotifications: prefs.allNotifications ?? false,
        updatedAt: now,
      });
    }
    console.log("saveNotificationPrefs: saved prefs for", patronName);
    return { success: true };
  },
});

export const startNewSeason = serverFunction({
  description: "Start a new season - updates tournament year/dates and creates a fresh draft config",
  params: Type.Object({
    newYear: Type.String({ description: "The new tournament year, e.g. 2027" }),
    newDates: Type.String({ description: "The new tournament dates, e.g. April 10-13" }),
  }),
  execute: async (sdk: ServerSdk, { newYear, newDates }) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const now = dayjs().tz(getUserTimeZone()).toDate();

    // Update tournament year setting
    const existingYear = await db.select().from(settings)
      .where(and(eq(settings.owner, owner), eq(settings.settingKey, "tournament_year")))
      .limit(1);
    if (existingYear[0]) {
      await db.update(settings).set({ settingValue: newYear, updatedAt: now }).where(eq(settings.id, existingYear[0].id));
    } else {
      await db.insert(settings).values({ owner, settingKey: "tournament_year", settingValue: newYear, updatedAt: now });
    }

    // Update tournament dates setting
    const existingDates = await db.select().from(settings)
      .where(and(eq(settings.owner, owner), eq(settings.settingKey, "tournament_dates")))
      .limit(1);
    if (existingDates[0]) {
      await db.update(settings).set({ settingValue: newDates, updatedAt: now }).where(eq(settings.id, existingDates[0].id));
    } else {
      await db.insert(settings).values({ owner, settingKey: "tournament_dates", settingValue: newDates, updatedAt: now });
    }

    // Create a fresh draft config for the new year (old year's data stays intact)
    const yearNum = parseInt(newYear, 10);
    if (isNaN(yearNum)) {
      console.error("startNewSeason: invalid year", newYear);
      return { success: false, error: "Invalid year value" };
    }
    const existingDraft = await db.select().from(drafts)
      .where(and(eq(drafts.owner, owner), eq(drafts.year, yearNum)))
      .limit(1);
    if (!existingDraft[0]) {
      await db.insert(drafts).values({
        owner, year: yearNum, isComplete: false,
        golfersPerPatron: 6, cutsEnabled: true, cutCount: 2, cutAfterRound: 2,
        createdAt: now,
      });
    }

    // Clear cached masters field for the new year so it fetches fresh
    const cachedField = await db.select().from(settings)
      .where(and(eq(settings.owner, owner), eq(settings.settingKey, `masters_field_${yearNum}`)))
      .limit(1);
    if (cachedField[0]) {
      await db.delete(settings).where(eq(settings.id, cachedField[0].id));
    }

    // Clear TV schedule cache from the previous year
    await db.delete(settings).where(and(eq(settings.owner, owner), like(settings.settingKey, "tv_schedule%")));
    console.log("startNewSeason: cleared TV schedule cache");

    // Clear news cache so fresh articles are fetched for the new year
    await db.delete(newsCache).where(eq(newsCache.owner, owner));
    console.log("startNewSeason: cleared news cache");

    // Clear weather cache
    await db.delete(weatherCache).where(eq(weatherCache.owner, owner));
    console.log("startNewSeason: cleared weather cache");

    // Clear golfer history cache so stats are refetched for the new field
    await db.delete(golferHistoryCache).where(eq(golferHistoryCache.owner, owner));
    console.log("startNewSeason: cleared golfer history cache");

    // Note: Year-specific data (scores, picks, hole scores, bets, challenges, photos)
    // is NOT deleted — it's preserved as historical records. Queries filter by year,
    // so old data won't appear in the new season's views.

    console.log("startNewSeason: new season started for", newYear, newDates);
    return { success: true, year: newYear, dates: newDates };
  },
});

export const clearCache = serverFunction({
  description: "Clear a cached data source (Masters Field, TV Schedule, News, Weather)",
  params: Type.Object({
    cacheType: Type.String({ description: "Type of cache to clear: masters_field, tv_schedule, news, weather" }),
  }),
  execute: async (sdk: ServerSdk, { cacheType }) => {
    await requireCommissioner(sdk);
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);

    if (cacheType === "masters_field") {
      await db.delete(settings).where(and(eq(settings.owner, owner), eq(settings.settingKey, `masters_field_${CURRENT_YEAR}`)));
      console.log("clearCache: cleared masters field cache for", CURRENT_YEAR);
    } else if (cacheType === "tv_schedule") {
      await db.delete(settings).where(and(eq(settings.owner, owner), eq(settings.settingKey, `tv_schedule_${CURRENT_YEAR}`)));
      console.log("clearCache: cleared TV schedule cache");
    } else if (cacheType === "news") {
      await db.delete(newsCache).where(eq(newsCache.owner, owner));
      console.log("clearCache: cleared news cache");
    } else if (cacheType === "weather") {
      await db.delete(weatherCache).where(eq(weatherCache.owner, owner));
      console.log("clearCache: cleared weather cache");
    }
    return { success: true, cacheType };
  },
});

export const exportSeasonData = serverFunction({
  description: "Export season data as JSON for a given year",
  params: Type.Object({
    year: Type.Optional(Type.Number()),
  }),
  exported: true,
  execute: async (sdk: ServerSdk, { year }) => {
    const db = sdk.db<typeof schema>();
    const owner = await getLeagueOwner(sdk);
    const exportYear = year ?? CURRENT_YEAR;

    const [patronList, draftList, pickList, scoreList, betList, historyList, ruleList, rulingList, totList] = await Promise.all([
      db.select().from(patrons).where(eq(patrons.owner, owner)),
      db.select().from(drafts).where(and(eq(drafts.owner, owner), eq(drafts.year, exportYear))),
      db.select().from(draftPicks).where(and(eq(draftPicks.owner, owner), eq(draftPicks.year, exportYear))),
      db.select().from(golferScores).where(and(eq(golferScores.owner, owner), eq(golferScores.year, exportYear))),
      db.select().from(bets).where(and(eq(bets.owner, owner), eq(bets.year, exportYear))),
      db.select().from(history).where(eq(history.owner, owner)),
      db.select().from(rules).where(eq(rules.owner, owner)),
      db.select().from(rulings).where(eq(rulings.owner, owner)),
      db.select().from(textOfTournament).where(and(eq(textOfTournament.owner, owner), eq(textOfTournament.year, exportYear))),
    ]);

    console.log("exportSeasonData: exporting year", exportYear, "patrons:", patronList.length, "picks:", pickList.length, "scores:", scoreList.length);

    return {
      exportedAt: dayjs().tz(getUserTimeZone()).toISOString(),
      year: exportYear,
      patrons: patronList.map(p => ({ name: p.name, teamName: p.teamName, title: p.title })),
      draft: draftList[0] ? {
        draftDate: draftList[0].draftDate,
        draftOrder: draftList[0].draftOrder,
        golfersPerPatron: draftList[0].golfersPerPatron,
      } : null,
      picks: pickList.map(p => ({ round: p.round, pickNumber: p.pickNumber, patronName: p.patronName, golferName: p.golferName, isCut: p.isCut })),
      scores: scoreList.map(s => ({ golferName: s.golferName, totalScore: s.totalScore, toPar: s.toPar, position: s.position, status: s.status, round1: s.round1, round2: s.round2, round3: s.round3, round4: s.round4 })),
      bets: betList.map(b => ({ proposerName: b.proposerName, targetName: b.targetName, description: b.description, stakes: b.stakes, status: b.status, winnerName: b.winnerName })),
      history: historyList,
      rules: ruleList.map(r => ({ ruleNumber: r.ruleNumber, ruleText: r.ruleText })),
      rulings: rulingList.map(r => ({ patronName: r.patronName, request: r.request, ruling: r.ruling, status: r.status })),
      textOfTournament: totList,
    };
  },
});

export const main = backgroundFunction({
  description: "Periodic background tasks - auto-updates scores during the Masters Tournament",
  params: Type.Object({}),
  exported: true,
  execute: async (sdk: ServerSdk) => {
    console.log("main: running periodic tasks");
    // Auto-fetch live scores from ESPN during tournament week
    await fetchLiveScoresCore(sdk, CURRENT_YEAR);
    console.log("main: score update complete");
  },
});
