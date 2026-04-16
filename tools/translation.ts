import type { ServerSdk } from "@dev-agents/sdk-server";

/**
 * This file is auto-generated. DO NOT modify directly.
 * Any changes will be overwritten when the code is regenerated.
 */

export const SERVER_INFO = {
   serverName: "translation",
   serverVersion: "1.0.0",
   description: "Translate text to and from more than 40 languages",
} as const;

/**
 * The type of the input parameter for translate tool.
 */
export type translateParams = {
  // URL of a text file to translate. Either 'text' or 'url' must be provided. The URL must point to a text file (content-type: text/*).
  url?: string,
  // The text to translate. Either 'text' or 'url' must be provided.
  text?: string,
  // If true, upload the translated text to S3 and return a URL instead of including the text directly in the response. Useful for very large translations. Default: false.
  returnAsUrl?: boolean,
  // Source language code. Use 'auto-detect' (default) to automatically detect the source language. Supported codes: auto-detect, en, es, fr, de, it, pt, pt-br, zh, zh-cn, zh-tw, ja, ko, ar, hi, ru, nl, pl, tr, sv, da, no, fi, el, cs, hu, ro, th, vi, id, ms, uk, he, bg, hr, sk, sl, sr, bn, ta, te, mr, ur, fa, sw, ga, cy, ca
  sourceLanguage?: string,
  // Target language code (REQUIRED). Supported codes: en, es, fr, de, it, pt, pt-br, zh, zh-cn, zh-tw, ja, ko, ar, hi, ru, nl, pl, tr, sv, da, no, fi, el, cs, hu, ro, th, vi, id, ms, uk, he, bg, hr, sk, sl, sr, bn, ta, te, mr, ur, fa, sw, ga, cy, ca
  targetLanguage: string
}

/**
 * The type of the output of the translate tool.
 */
export type translateOutput = {
  error?: {
    type: string,
    details?: any,
    message: string
  },
  success: boolean,
  chunkCount?: number,
  targetLanguage?: string,
  translatedText?: string,
  translatedTextUrl?: string,
  sourceLanguageDetected?: string
}

/**
 * Translate text or text files between 40+ languages. Supports auto-detection of source language. Handles long documents by chunking and parallel processing. Preserves timestamps, formatting, and non-linguistic content exactly.  Supported languages: en (English), es (Spanish (Español)), fr (French (Français)), de (German (Deutsch)), it (Italian (Italiano)), pt (Portuguese (Português)), pt-br (Brazilian Portuguese (Português Brasileiro)), zh (Mandarin Chinese (中文)), zh-cn (Simplified Chinese (简体中文)), zh-tw (Traditional Chinese (繁體中文)), ja (Japanese (日本語)), ko (Korean (한국어)), ar (Arabic (العربية)), hi (Hindi (हिन्दी)), ru (Russian (Русский)), nl (Dutch (Nederlands)), pl (Polish (Polski)), tr (Turkish (Türkçe)), sv (Swedish (Svenska)), da (Danish (Dansk)), no (Norwegian (Norsk)), fi (Finnish (Suomi)), el (Greek (Ελληνικά)), cs (Czech (Čeština)), hu (Hungarian (Magyar)), ro (Romanian (Română)), th (Thai (ไทย)), vi (Vietnamese (Tiếng Việt)), id (Indonesian (Bahasa Indonesia)), ms (Malay (Bahasa Melayu)), uk (Ukrainian (Українська)), he (Hebrew (עברית)), bg (Bulgarian (Български)), hr (Croatian (Hrvatski)), sk (Slovak (Slovenčina)), sl (Slovenian (Slovenščina)), sr (Serbian (Српски)), bn (Bengali (বাংলা)), ta (Tamil (தமிழ்)), te (Telugu (తెలుగు)), mr (Marathi (मराठी)), ur (Urdu (اردو)), fa (Persian (فارسی)), sw (Swahili (Kiswahili)), ga (Irish (Gaeilge)), cy (Welsh (Cymraeg)), ca (Catalan (Català))
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function translate(
  sdk: ServerSdk,
  params: translateParams
): Promise<translateOutput> {
  return await sdk.callTool("translation/1.0.0/translate", params) as translateOutput;
}

/**
 * The type of the input parameter for translateLongDocument tool.
 */
export type translateLongDocumentParams = {
  // URL of a text file to translate. Either 'text' or 'url' must be provided. The URL must point to a text file (content-type: text/*).
  url?: string,
  // The text to translate. Either 'text' or 'url' must be provided.
  text?: string,
  // If true, upload the translated text to S3 and return a URL instead of including the text directly in the response. Useful for very large translations. Default: false.
  returnAsUrl?: boolean,
  // Source language code. Use 'auto-detect' (default) to automatically detect the source language. Supported codes: auto-detect, en, es, fr, de, it, pt, pt-br, zh, zh-cn, zh-tw, ja, ko, ar, hi, ru, nl, pl, tr, sv, da, no, fi, el, cs, hu, ro, th, vi, id, ms, uk, he, bg, hr, sk, sl, sr, bn, ta, te, mr, ur, fa, sw, ga, cy, ca
  sourceLanguage?: string,
  // Target language code (REQUIRED). Supported codes: en, es, fr, de, it, pt, pt-br, zh, zh-cn, zh-tw, ja, ko, ar, hi, ru, nl, pl, tr, sv, da, no, fi, el, cs, hu, ro, th, vi, id, ms, uk, he, bg, hr, sk, sl, sr, bn, ta, te, mr, ur, fa, sw, ga, cy, ca
  targetLanguage: string
}

/**
 * The type of the output of the translateLongDocument tool.
 */
export type translateLongDocumentOutput = {
  error?: {
    type: string,
    message: string
  },
  success: boolean,
  ticketId?: string
}

/**
 * Translate long documents that may take more than 10 minutes to process. This tool returns a ticket immediately and processes the translation asynchronously. Use checkTranslationStatus to poll for completion.  Supported languages: en (English), es (Spanish (Español)), fr (French (Français)), de (German (Deutsch)), it (Italian (Italiano)), pt (Portuguese (Português)), pt-br (Brazilian Portuguese (Português Brasileiro)), zh (Mandarin Chinese (中文)), zh-cn (Simplified Chinese (简体中文)), zh-tw (Traditional Chinese (繁體中文)), ja (Japanese (日本語)), ko (Korean (한국어)), ar (Arabic (العربية)), hi (Hindi (हिन्दी)), ru (Russian (Русский)), nl (Dutch (Nederlands)), pl (Polish (Polski)), tr (Turkish (Türkçe)), sv (Swedish (Svenska)), da (Danish (Dansk)), no (Norwegian (Norsk)), fi (Finnish (Suomi)), el (Greek (Ελληνικά)), cs (Czech (Čeština)), hu (Hungarian (Magyar)), ro (Romanian (Română)), th (Thai (ไทย)), vi (Vietnamese (Tiếng Việt)), id (Indonesian (Bahasa Indonesia)), ms (Malay (Bahasa Melayu)), uk (Ukrainian (Українська)), he (Hebrew (עברית)), bg (Bulgarian (Български)), hr (Croatian (Hrvatski)), sk (Slovak (Slovenčina)), sl (Slovenian (Slovenščina)), sr (Serbian (Српски)), bn (Bengali (বাংলা)), ta (Tamil (தமிழ்)), te (Telugu (తెలుగు)), mr (Marathi (मराठी)), ur (Urdu (اردو)), fa (Persian (فارسی)), sw (Swahili (Kiswahili)), ga (Irish (Gaeilge)), cy (Welsh (Cymraeg)), ca (Catalan (Català))
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function translateLongDocument(
  sdk: ServerSdk,
  params: translateLongDocumentParams
): Promise<translateLongDocumentOutput> {
  return await sdk.callTool("translation/1.0.0/translateLongDocument", params) as translateLongDocumentOutput;
}

/**
 * The type of the input parameter for checkTranslationStatus tool.
 */
export type checkTranslationStatusParams = {
  // The ticket ID returned from translateLongDocument
  ticketId: string
}

/**
 * The type of the output of the checkTranslationStatus tool.
 */
export type checkTranslationStatusOutput = {
  error?: {
    type: string,
    message: string
  },
  status?: ('pending' | 'processing' | 'completed' | 'failed'),
  success: boolean,
  chunkCount?: number,
  totalChunks?: number,
  targetLanguage?: string,
  translatedText?: string,
  chunksCompleted?: number,
  translatedTextUrl?: string,
  sourceLanguageDetected?: string
}

/**
 * Check the status of a long-running translation job created with translateLongDocument. Returns the current status (pending, processing, completed, or failed) and the translation result if completed. Poll this endpoint periodically until the status is 'completed' or 'failed'.
 * @param sdk - The SDK object.
 * @param params - The parameters for the tool.
 * @returns The result of the tool, matching the type defined by the outputSchema.
 */
export async function checkTranslationStatus(
  sdk: ServerSdk,
  params: checkTranslationStatusParams
): Promise<checkTranslationStatusOutput> {
  return await sdk.callTool("translation/1.0.0/checkTranslationStatus", params) as checkTranslationStatusOutput;
}


