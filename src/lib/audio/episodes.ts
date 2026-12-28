import { randomUUID } from "node:crypto";
import * as fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { getClipPath } from "./clips";
import { ffmpeg, getDuration } from "./ffmpeg";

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

/** Join clips into an MP3. Every render gets its own file. */
export async function createEpisode(title: string, clipIds: string[]) {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
  const name = `${slugify(title)}-${stamp}.mp3`;
  const file = path.join(OUTPUT_DIR, name);

  let expected = 0;
  for (const id of new Set(clipIds)) {
    const uses = clipIds.filter((clipId) => clipId === id).length;
    expected += uses * (await getDuration(getClipPath(id)));
  }

  // A list file, unlike one input per clip, has no limit on open files.
  const list = path.join(os.tmpdir(), `episode-${randomUUID()}.txt`);
  const quote = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;
  try {
    await fs.writeFile(
      list,
      clipIds.map((id) => `file ${quote(getClipPath(id))}\n`).join(""),
    );
    await ffmpeg(
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      list,
      "-c:a",
      "libmp3lame",
      "-b:a",
      "192k",
      "-metadata",
      `title=${title}`,
      file,
    );
  } finally {
    await fs.rm(list, { force: true });
  }

  // ffmpeg can skip a clip it cannot read and still report success.
  const seconds = await getDuration(file);
  if (Math.abs(seconds - expected) > 0.5 + expected * 0.01) {
    await fs.rm(file, { force: true });
    throw new Error(
      `The joined episode is ${seconds}s long instead of ${expected}s`,
    );
  }
  return { name, seconds };
}
