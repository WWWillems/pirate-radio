import { z } from "zod";

export const FINDING_KINDS = [
  "story",
  "detail",
  "number",
  "dispute",
  "quote",
] as const;

export const sourceSchema = z.object({
  title: z.string(),
  /** Null for the user's own notes. */
  url: z.url({ protocol: /^https?$/ }).nullable(),
});
export type Source = z.infer<typeof sourceSchema>;

export const findingSchema = z.object({
  kind: z.enum(FINDING_KINDS),
  text: z.string(),
  /** The passage the finding comes from, checked against the page. */
  quote: z.string(),
  source: sourceSchema,
});
export type Finding = z.infer<typeof findingSchema>;

export const MAX_LINKS = 10;
export const MAX_FINDINGS = 60;

export const researchRequestSchema = z.object({
  topic: z
    .string()
    .trim()
    .min(1, "Say what the episode is about.")
    .max(4000, "Keep the description under 4,000 characters."),
  links: z
    .array(
      z.url({
        protocol: /^https?$/,
        error: "Links must start with http:// or https://.",
      }),
    )
    .max(MAX_LINKS, `Add up to ${MAX_LINKS} links at a time.`),
  notes: z.string().max(20_000, "Keep your notes under 20,000 characters."),
  /** Findings from an earlier dig, to go deeper than and not repeat. */
  known: z.array(z.string()).max(MAX_FINDINGS),
});
export type ResearchRequest = z.infer<typeof researchRequestSchema>;

/** Sent one per line while a dig is running. */
export const researchEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("progress"), message: z.string() }),
  z.object({
    type: z.literal("done"),
    findings: z.array(findingSchema),
    problems: z.array(z.string()),
    /** Google search suggestions, as HTML. */
    suggestions: z.array(z.string()),
  }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);
export type ResearchEvent = z.infer<typeof researchEventSchema>;
