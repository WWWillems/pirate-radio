import { z } from "zod";
import { MAX_FINDINGS } from "@/lib/research/finding";

// Kept flat, without unions or nesting, so any model can follow it reliably.
const contentSchema = z.object({
  lines: z
    .array(
      z.object({
        speaker: z.enum(["host", "guest"]),
        text: z.string(),
        link: z
          .boolean()
          .describe(
            "True if this line only exists to connect blocks: a teaser, hook, reset, handover, station ID or callback",
          ),
      }),
    )
    .describe("The spoken lines in order. Empty for a sound block."),
  sound: z
    .string()
    .describe("Description of the instrumental music. Empty for speech."),
});

export const draftBlockSchema = contentSchema.extend({
  set: z
    .string()
    .describe(
      "Name shared by neighbouring blocks that belong together, such as one interview. Empty if the block stands alone.",
    ),
  kind: z.enum(["opening", "news", "ad", "talk", "sound"]),
  name: z.string().describe("Short title shown in the editor"),
  seconds: z
    .number()
    .describe("Length of a sound block, 4 to 20. 0 for speech."),
});

export const draftSchema = z.object({
  title: z.string(),
  runningOrder: z
    .string()
    .describe(
      "Your plan, made before writing: the blocks in order, the question that runs through them, and which link goes where",
    ),
  blocks: z.array(draftBlockSchema),
});

export type Draft = z.infer<typeof draftSchema>;

export const LENGTHS = [3, 8, 15] as const;

export const scriptRequestSchema = z.object({
  topic: z
    .string()
    .trim()
    .min(1, "Say what the episode is about.")
    .max(4000, "Keep the description under 4,000 characters."),
  minutes: z.union(LENGTHS.map((minutes) => z.literal(minutes))),
  findings: z
    .array(
      z.object({ text: z.string(), quote: z.string(), source: z.string() }),
    )
    .max(MAX_FINDINGS)
    .default([]),
});
export type ScriptRequest = z.input<typeof scriptRequestSchema>;

export const rewriteResultSchema = contentSchema;
export type RewriteResult = z.infer<typeof rewriteResultSchema>;

export const rewriteRequestSchema = z.object({
  instruction: z
    .string()
    .trim()
    .min(1, "Say what should change.")
    .max(1000, "Keep the instruction under 1,000 characters."),
  episodeTitle: z.string().max(300),
  name: z.string().max(300),
  kind: z.enum(["opening", "news", "ad", "talk", "sound"]),
  content: rewriteResultSchema,
  /** What the listener hears just before and after this block. */
  before: z.string().max(5000),
  after: z.string().max(5000),
});
export type RewriteRequest = z.infer<typeof rewriteRequestSchema>;

export const linksRequestSchema = z.object({
  title: z.string().max(300),
  blocks: z
    .array(
      z.object({
        kind: z.enum(["opening", "news", "ad", "talk", "sound"]),
        name: z.string(),
        lines: contentSchema.shape.lines,
      }),
    )
    .min(1)
    .max(300),
});
export type LinksRequest = z.infer<typeof linksRequestSchema>;

export const linksResultSchema = z.object({
  links: z
    .array(
      z.object({
        link: z.number().describe("Number of the link line"),
        refersTo: z
          .string()
          .describe(
            "What it promises, introduces or looks back on, and the number of the block where that is now, or 'gone'",
          ),
        works: z
          .boolean()
          .describe("Whether that is true where the line stands now"),
        text: z
          .string()
          .describe(
            "The line if it works, word for word. Otherwise its replacement, or empty to remove it.",
          ),
      }),
    )
    .describe("Every link line in the script, in order"),
  added: z
    .array(
      z.object({
        block: z.number().describe("Number of the block"),
        position: z.enum(["start", "end"]),
        text: z.string(),
      }),
    )
    .describe("New link lines for the host. Usually none."),
});
export type LinksResult = z.infer<typeof linksResultSchema>;
