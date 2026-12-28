import { createHash, randomUUID } from "node:crypto";
import * as fs from "node:fs/promises";
import path from "node:path";
import OpenAI from "openai";
import type { ClipRequest, ClipResult } from "./clip-request";
import { ffmpeg, getDuration } from "./ffmpeg";
import { enhanceMusicPrompt, generateMusic } from "./music";

// Kept apart from temp_audio, which the orchestrate route empties.
const CACHE_DIR = path.join(
  /* turbopackIgnore: true */ process.cwd(),
  "audio_cache",
);

const SPEECH_MODEL = "gpt-4o-mini-tts";
const SPEECH_INSTRUCTIONS =
  "Use the emotional cues in parentheses to indicate the speaker's emotion, but never mention them in the speech. Use natural pauses and hesitations.";
const PAUSE_AFTER_LINE = 0.35;
const FADE_OUT = 0.6;

const hash = (...parts: unknown[]) =>
  createHash("sha256").update(JSON.stringify(parts)).digest("hex");

const getSourcePath = (key: string) => path.join(CACHE_DIR, `${key}.source`);
export const getClipPath = (id: string) => path.join(CACHE_DIR, `${id}.wav`);

const exists = (file: string) =>
  fs.access(file).then(
    () => true,
    () => false,
  );

const pending = new Map<string, Promise<void>>();

/**
 * Create a cached file unless it is already there. Writes to a temporary name
 * first so a failure never leaves a broken file in the cache.
 */
async function ensureFile(
  file: string,
  create: (temporary: string) => Promise<unknown>,
) {
  if (await exists(file)) return;
  let job = pending.get(file);
  if (!job) {
    job = (async () => {
      await fs.mkdir(CACHE_DIR, { recursive: true });
      const { dir, name, ext } = path.parse(file);
      const temporary = path.join(
        /* turbopackIgnore: true */ dir,
        `${name}.${randomUUID()}${ext}`,
      );
      try {
        await create(temporary);
        await fs.rename(temporary, file);
      } finally {
        await fs.rm(temporary, { force: true });
      }
    })().finally(() => pending.delete(file));
    pending.set(file, job);
  }
  await job;
}

/**
 * Every clip is WAV in one format. Compressed clips can carry different codec
 * settings, which makes ffmpeg silently drop some of them when joining.
 */
const toClip = (source: string, filter: string, output: string) =>
  ffmpeg(
    "-i",
    source,
    "-af",
    `${filter},aresample=48000`,
    "-ac",
    "2",
    "-c:a",
    "pcm_s16le",
    output,
  );

async function generateSpeech(voice: string, text: string): Promise<Buffer> {
  const openai = new OpenAI();
  const response = await openai.audio.speech.create({
    model: SPEECH_MODEL,
    voice,
    input: text,
    instructions: SPEECH_INSTRUCTIONS,
    response_format: "flac",
  });
  return Buffer.from(await response.arrayBuffer());
}

async function generateSound(prompt: string): Promise<Buffer> {
  const plain = `Original composition: ${prompt}. Instrumental music without vocals.`;
  try {
    return await generateMusic(plain);
  } catch (error) {
    // Lyria refuses prompts that come out too close to existing music. The
    // enhanced prompt drifts from the description, so it is only a fallback.
    if (error instanceof Error && /recitation/i.test(error.message)) {
      return generateMusic(enhanceMusicPrompt(prompt));
    }
    throw error;
  }
}

/** Get the audio for a request, generating it only the first time. */
export async function getClip(request: ClipRequest): Promise<ClipResult> {
  if (request.type === "speech") {
    const { voice, text } = request;
    const key = hash("speech", SPEECH_MODEL, SPEECH_INSTRUCTIONS, voice, text);
    const source = getSourcePath(key);
    const id = hash(key, PAUSE_AFTER_LINE);
    await ensureFile(getClipPath(id), async (output) => {
      await ensureFile(source, async (temporary) =>
        fs.writeFile(temporary, await generateSpeech(voice, text)),
      );
      await toClip(source, `apad=pad_dur=${PAUSE_AFTER_LINE}`, output);
    });
    return { id, seconds: await getDuration(getClipPath(id)) };
  }

  const { prompt, seconds } = request;
  // Cached before trimming, so changing the length reuses the same music.
  const key = hash("sound", prompt);
  const source = getSourcePath(key);
  const id = hash(key, seconds, FADE_OUT);
  await ensureFile(getClipPath(id), async (output) => {
    await ensureFile(source, async (temporary) =>
      fs.writeFile(temporary, await generateSound(prompt)),
    );
    const length = Math.min(seconds, await getDuration(source));
    const fadeStart = Math.max(0, length - FADE_OUT);
    await toClip(
      source,
      `atrim=0:${length},loudnorm=I=-18:TP=-1.5,afade=t=out:st=${fadeStart}:d=${FADE_OUT}`,
      output,
    );
  });
  return { id, seconds: await getDuration(getClipPath(id)) };
}
