import * as fs from "node:fs/promises";
import { MUSIC_LEAD, MUSIC_TAIL } from "./transitions";

const RATE = 48_000;
const CHANNELS = 2;
const FADE_OUT = 0.6;
/** Loudness of music under a voice, compared to music on its own. */
const UNDER_VOICE = 0.22;

/** Where a clip goes in the episode. Times are in seconds. */
export type Placement = {
  file: string;
  type: "speech" | "sound";
  start: number;
  /** The clip's own turn. Music can also sound just before and after it. */
  seconds: number;
};

type Track = {
  file: string;
  /** Position in the episode, in frames. */
  start: number;
  frames: number;
  gain: (seconds: number) => number;
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Read 16-bit samples from a WAV file, skipping any extra chunks. */
async function readSamples(file: string): Promise<Int16Array> {
  const data = await fs.readFile(file);
  let offset = 12;
  while (offset + 8 <= data.length) {
    const size = data.readUInt32LE(offset + 4);
    if (data.toString("latin1", offset, offset + 4) === "data") {
      const bytes = data.subarray(offset + 8, offset + 8 + size);
      // Copied, because samples must start at an even address.
      return new Int16Array(
        Uint8Array.from(bytes).buffer,
        0,
        bytes.length >> 1,
      );
    }
    offset += 8 + size + (size % 2);
  }
  throw new Error("A clip has no audio in it.");
}

function toTrack(
  { file, type, start, seconds }: Placement,
  previous: Placement | undefined,
  next: Placement | undefined,
): Track {
  if (type === "speech") {
    return {
      file,
      start: Math.round(start * RATE),
      frames: Math.round(seconds * RATE),
      gain: () => 1,
    };
  }
  const lead = previous ? MUSIC_LEAD : 0;
  const underVoice = next?.type === "speech";
  const end = lead + seconds;
  return {
    file,
    start: Math.round((start - lead) * RATE),
    frames: Math.round((end + (underVoice ? MUSIC_TAIL : 0)) * RATE),
    gain: (time) => {
      const fadeIn = lead > 0 ? clamp(time / lead) : 1;
      if (!underVoice) return fadeIn * clamp((end - time) / FADE_OUT);
      const dip = clamp((end - time) / FADE_OUT);
      const fade = clamp((end + MUSIC_TAIL - time) / MUSIC_TAIL);
      return fadeIn * fade * (UNDER_VOICE + (1 - UNDER_VOICE) * dip);
    },
  };
}

/** Mix clips into one stream of 32-bit samples, a piece at a time. */
export async function* mix(placements: Placement[]): AsyncGenerator<Buffer> {
  const tracks = placements
    .map((placement, index) =>
      toTrack(placement, placements[index - 1], placements[index + 1]),
    )
    .sort((a, b) => a.start - b.start);

  // Holds what is mixed but may still be joined by a later clip.
  let open = new Float32Array(0);
  let position = 0;
  for (const { file, start, frames, gain } of tracks) {
    const samples = await readSamples(file);
    const count = Math.min(frames, samples.length / CHANNELS);

    const ready = (start - position) * CHANNELS;
    if (ready > 0) {
      const piece = new Float32Array(ready);
      piece.set(open.subarray(0, ready));
      yield Buffer.from(piece.buffer);
      open = open.slice(ready);
      position = start;
    }
    if (open.length < count * CHANNELS) {
      const longer = new Float32Array(count * CHANNELS);
      longer.set(open);
      open = longer;
    }
    for (let frame = 0; frame < count; frame++) {
      const level = gain(frame / RATE) / 32_768;
      for (let channel = 0; channel < CHANNELS; channel++) {
        const index = frame * CHANNELS + channel;
        open[index] += samples[index] * level;
      }
    }
  }
  yield Buffer.from(open.buffer);
}

export const MIX_FORMAT = ["-f", "f32le", "-ar", `${RATE}`, "-ac", "2"];
