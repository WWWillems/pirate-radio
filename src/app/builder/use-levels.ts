import { useEffect, useState } from "react";

const LEVELS_PER_SECOND = 20;
/** Plenty to see loudness by, and small enough for a long episode. */
const SAMPLE_RATE = 8000;

/** Loudness from 0 to 1, at a fixed number of points per second. */
export type Levels = number[];

async function readLevels(url: string, signal: AbortSignal): Promise<Levels> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Audio returned ${response.status}`);
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const audio = await context.decodeAudioData(await response.arrayBuffer());
  const samples = audio.getChannelData(0);
  const step = SAMPLE_RATE / LEVELS_PER_SECOND;
  const levels: Levels = [];
  let loudest = 0;
  for (let start = 0; start < samples.length; start += step) {
    const end = Math.min(start + step, samples.length);
    let sum = 0;
    for (let i = start; i < end; i++) sum += samples[i] ** 2;
    const level = Math.sqrt(sum / (end - start));
    loudest = Math.max(loudest, level);
    levels.push(level);
  }
  return loudest > 0 ? levels.map((level) => level / loudest) : levels;
}

/** The loudness of an audio file, or null until it is known. */
export function useLevels(url: string | null): Levels | null {
  const [result, setResult] = useState<{ url: string; levels: Levels }>();
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    readLevels(url, controller.signal)
      .then((levels) => {
        if (!controller.signal.aborted) setResult({ url, levels });
      })
      .catch((error) => {
        // The episode still plays without a waveform.
        if (!controller.signal.aborted) console.warn("No waveform:", error);
      });
    return () => controller.abort();
  }, [url]);
  return result && result.url === url ? result.levels : null;
}

/**
 * Sketch a stretch of audio in a number of bars. Each bar is one moment rather
 * than a summary, which would hide the pauses that give speech its shape.
 */
export function getBars(
  levels: Levels,
  start: number,
  seconds: number,
  count: number,
): number[] {
  const first = start * LEVELS_PER_SECOND;
  const size = (seconds * LEVELS_PER_SECOND) / count;
  return Array.from(
    { length: count },
    (_, index) => levels[Math.floor(first + (index + 0.5) * size)] ?? 0,
  );
}
