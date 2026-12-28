import * as fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { google } from "@ai-sdk/google";
import { generateSpeech as generate } from "ai";
import { ffmpeg } from "./ffmpeg";
import { type Voice, voiceSchema } from "./voices";

export const SPEECH_MODEL = "gemini-3.8-flash-tts";

/**
 * Read a line aloud as WAV. The model speaks the text word for word, so an
 * opening "(laughing)" is passed as a direction instead of being read out.
 */
export async function generateSpeech(
  voice: Voice,
  line: string,
): Promise<Buffer> {
  const [, cue, rest] = /^\s*\(([^)]+)\)\s*(\S[\s\S]*)$/.exec(line) ?? [];
  const { audio } = await generate({
    model: google.speech(SPEECH_MODEL),
    voice,
    text: rest ?? line,
    ...(cue && { instructions: cue }),
    abortSignal: AbortSignal.timeout(240_000),
  });
  return Buffer.from(audio.uint8Array);
}

/** OpenAI voices the original plan format still uses. */
const REPLACED_VOICES: Record<string, Voice> = {
  alloy: "Kore",
  echo: "Puck",
  fable: "Fenrir",
  onyx: "Charon",
  nova: "Aoede",
  shimmer: "Leda",
};

/** For the original speech routes, which take a speed and an output format. */
export async function generateSpeechFile(
  text: string,
  voice: string,
  speed: number,
  format: string,
): Promise<Buffer> {
  // Generated plans put cues anywhere in a line. Keep the first as the
  // direction and drop the others, which would be read out.
  const cue = /\([^)]+\)/.exec(text)?.[0] ?? "";
  const words = text.replace(/\s*\([^)]*\)/g, "").trim();
  const audio = await generateSpeech(
    REPLACED_VOICES[voice] ?? voiceSchema.parse(voice),
    `${cue} ${words}`.trim(),
  );

  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "speech-"));
  try {
    const input = path.join(directory, "input.wav");
    const output = path.join(directory, `output.${format}`);
    await fs.writeFile(input, audio);
    // atempo starts at 0.5, so slower speeds take two passes.
    const tempo =
      speed < 0.5 ? `atempo=0.5,atempo=${speed / 0.5}` : `atempo=${speed}`;
    const raw = format === "pcm" ? ["-f", "s16le"] : [];
    await ffmpeg("-i", input, "-af", tempo, ...raw, output);
    return await fs.readFile(output);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
}
