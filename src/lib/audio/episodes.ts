import * as fs from "node:fs/promises";
import path from "node:path";
import type { EpisodeClip } from "./clip-request";
import { getClipPath } from "./clips";
import { ffmpegFrom, getDuration } from "./ffmpeg";
import { MIX_FORMAT, mix, type Placement } from "./mix";
import { BLOCK_PAUSE } from "./transitions";

const OUTPUT_DIR = path.join(
  /* turbopackIgnore: true */ process.cwd(),
  "output",
);

const slugify = (title: string) =>
  title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "episode";

/** Resolve a rendered file name, or null if it is not one we could have made. */
export const getEpisodePath = (name: string) =>
  /^[a-z0-9-]+\.mp3$/.test(name) ? path.join(OUTPUT_DIR, name) : null;

/** Give every clip its place, with a pause where one talk follows another. */
function place(clips: EpisodeClip[]) {
  let time = 0;
  const placements = clips.map(
    ({ id, type, seconds, startsBlock }, index): Placement => {
      if (
        startsBlock &&
        type === "speech" &&
        clips[index - 1]?.type === "speech"
      ) {
        time += BLOCK_PAUSE;
      }
      const start = time;
      time += seconds;
      return { file: getClipPath(id), type, start, seconds };
    },
  );
  return { placements, seconds: time };
}

/** Mix clips into an MP3. Every render gets its own file. */
export async function createEpisode(title: string, clips: EpisodeClip[]) {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
  const name = `${slugify(title)}-${stamp}.mp3`;
  const file = path.join(OUTPUT_DIR, name);

  const { placements, seconds: expected } = place(clips);
  await ffmpegFrom(
    mix(placements),
    ...MIX_FORMAT,
    "-i",
    "-",
    // Voice and music together can peak above full volume.
    "-af",
    "alimiter=limit=0.9:level=false",
    "-c:a",
    "libmp3lame",
    "-b:a",
    "192k",
    "-metadata",
    `title=${title}`,
    file,
  );

  // ffmpeg can stop early and still report success.
  const seconds = await getDuration(file);
  if (Math.abs(seconds - expected) > 0.5 + expected * 0.01) {
    await fs.rm(file, { force: true });
    throw new Error(
      `The joined episode is ${seconds}s long instead of ${expected}s`,
    );
  }
  return { name, seconds };
}
