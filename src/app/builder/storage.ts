import type { z } from "zod";

/** Read a saved value, or null if there is none that makes sense. */
export function read<T>(key: string, schema: z.ZodType<T>): T | null {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(key);
    return stored ? schema.parse(JSON.parse(stored)) : null;
  } catch (error) {
    console.error(`Could not read ${key} from this browser:`, error);
    // The next save overwrites this key, so keep what could not be read.
    if (stored) write(`${key}:unreadable`, stored);
    return null;
  }
}

/** Save a value. Returns whether the browser accepted it. */
export function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
