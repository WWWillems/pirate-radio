import { execFile } from "node:child_process";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";

const run = promisify(execFile);

async function runTool(
  tool: "ffmpeg" | "ffprobe",
  args: string[],
  input?: AsyncIterable<Buffer>,
) {
  try {
    const job = run(tool, ["-v", "error", ...args], {
      maxBuffer: 10 * 1024 * 1024,
    });
    const { stdin } = job.child;
    if (input && stdin) {
      const [{ stdout }] = await Promise.all([
        job,
        pipeline(Readable.from(input), stdin),
      ]);
      return stdout;
    }
    const { stdout } = await job;
    return stdout;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error("FFmpeg is not installed. Install it and render again.");
    }
    throw error;
  }
}

export const ffmpeg = (...args: string[]) => runTool("ffmpeg", ["-y", ...args]);

/** Run ffmpeg on audio that is still being made. Read it with `-i -`. */
export const ffmpegFrom = (input: AsyncIterable<Buffer>, ...args: string[]) =>
  runTool("ffmpeg", ["-y", ...args], input);

export async function getDuration(file: string): Promise<number> {
  const output = await runTool("ffprobe", [
    "-show_entries",
    "format=duration",
    "-of",
    "csv=p=0",
    file,
  ]);
  const seconds = Number.parseFloat(output);
  if (!Number.isFinite(seconds)) {
    throw new Error("The generated audio could not be read");
  }
  return seconds;
}
