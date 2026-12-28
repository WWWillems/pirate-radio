import type { z } from "zod";

/** Validate a request, run the writer, and turn failures into clear messages. */
export async function respond<T>(
  request: Request,
  schema: z.ZodType<T>,
  write: (input: T, signal: AbortSignal) => Promise<unknown>,
): Promise<Response> {
  const body = schema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json(
      { error: body.error.issues[0].message },
      { status: 400 },
    );
  }
  try {
    const signal = AbortSignal.any([
      request.signal,
      AbortSignal.timeout(280_000),
    ]);
    return Response.json(await write(body.data, signal));
  } catch (error) {
    if (!request.signal.aborted) console.error("Could not write:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return Response.json({ error: message.slice(0, 300) }, { status: 502 });
  }
}
