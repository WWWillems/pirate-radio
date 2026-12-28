import type { z } from "zod";

/** Send JSON to one of our routes and check what comes back. */
export async function post<T>(
  url: string,
  body: unknown,
  schema: z.ZodType<T>,
  signal: AbortSignal,
): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      result?.error ?? `The server returned an error (${response.status}).`,
    );
  }
  return schema.parse(result);
}
