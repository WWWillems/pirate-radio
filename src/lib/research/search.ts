import { type GoogleProviderMetadata, google } from "@ai-sdk/google";
import { APICallError, generateText, RetryError } from "ai";

export type SearchResults = {
  urls: string[];
  /** Google's search suggestions, which its terms ask us to show. */
  suggestions: string | null;
};

/** Search the web with Google, through Gemini. */
export async function searchWeb(
  model: string,
  query: string,
  count: number,
  abortSignal: AbortSignal,
): Promise<SearchResults> {
  try {
    const { sources, providerMetadata } = await generateText({
      model: google(model),
      tools: { google_search: google.tools.googleSearch({}) },
      // Each query Google runs is billed, so ask for one.
      prompt: `Run one Google search for the following and describe in a few sentences what the ${count} most detailed pages say, using each of them. Prefer interviews, reporting and first-hand accounts over overviews and lists.

${query}`,
      abortSignal,
    });
    const metadata = providerMetadata?.google as
      | GoogleProviderMetadata
      | undefined;
    const urls = sources.flatMap((source) =>
      source.sourceType === "url" ? [source.url] : [],
    );
    return {
      urls: [...new Set(urls)].slice(0, count),
      suggestions:
        metadata?.groundingMetadata?.searchEntryPoint?.renderedContent ?? null,
    };
  } catch (error) {
    const cause = RetryError.isInstance(error) ? error.lastError : error;
    if (APICallError.isInstance(cause) && cause.statusCode === 429) {
      throw new Error(
        "Google Search refused the request. It needs billing turned on for your Gemini key, or you have reached a limit.",
        { cause: error },
      );
    }
    throw error;
  }
}
