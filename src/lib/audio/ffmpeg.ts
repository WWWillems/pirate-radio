import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

async function runTool(tool: "ffmpeg" | "ffprobe", args: string[]) {
  try {
    const { stdout } = await run(tool, ["-v", "error", ...args], {
      maxBuffer: 10 * 1024 * 1024,
    });
    return stdout;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error("FFmpeg is not installed. Install it and render again.");
    }
    throw error;
  }
}

export const ffmpeg = (...args: string[]) => runTool("ffmpeg", ["-y", ...args]);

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
