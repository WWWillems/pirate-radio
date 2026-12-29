import { z } from "zod";
import { voiceSchema } from "./voices";

/** One piece of audio: a spoken line, or a described sound. */
export const clipRequestSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("speech"),
    voice: voiceSchema,
    text: z
      .string()
      .trim()
      .min(1)
      .max(
        4000,
        "This line is too long. Split it into lines of up to 4,000 characters.",
      ),
  }),
  z.object({
    type: z.literal("sound"),
    prompt: z
      .string()
      .trim()
      .min(1)
      .max(1000, "This sound description is too long."),
    seconds: z.number().min(1).max(30),
  }),
]);
export type ClipRequest = z.infer<typeof clipRequestSchema>;

export const clipIdSchema = z.string().regex(/^[a-f0-9]{64}$/);

export const clipResultSchema = z.object({
  id: clipIdSchema,
  seconds: z.number(),
});
/** A clip in playing order. */
export const episodeClipSchema = z.object({
  id: clipIdSchema,
  type: z.enum(["speech", "sound"]),
  seconds: z.number().positive().max(1800),
  /** The first clip of its block. */
  startsBlock: z.boolean(),
});
export type EpisodeClip = z.infer<typeof episodeClipSchema>;

export type ClipResult = z.infer<typeof clipResultSchema>;
