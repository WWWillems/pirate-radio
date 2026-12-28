import { z } from "zod";
import { MAX_FINDINGS } from "@/lib/research/finding";

// Kept flat, without unions or nesting, so any model can follow it reliably.
const contentSchema = z.object({
  lines: z
    .array(
      z.object({
        speaker: z.enum(["host", "guest"]),
        text: z.string(),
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
});
export type RewriteRequest = z.infer<typeof rewriteRequestSchema>;
