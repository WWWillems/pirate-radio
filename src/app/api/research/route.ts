import { dig } from "@/lib/research/dig";
import {
  type ResearchEvent,
  researchRequestSchema,
} from "@/lib/research/finding";

export const maxDuration = 300;

/** Research a topic. Streams one JSON event per line. */
export async function POST(request: Request) {
  const body = researchRequestSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!body.success) {
    return Response.json(
      { error: body.error.issues[0].message },
      { status: 400 },
    );
  }

  const cancelled = new AbortController();
  const signal = AbortSignal.any([
    request.signal,
    cancelled.signal,
    AbortSignal.timeout(280_000),
  ]);
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const report = (event: ResearchEvent) => {
        if (cancelled.signal.aborted) return;
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        await dig(body.data, report, signal);
      } catch (error) {
        if (cancelled.signal.aborted || request.signal.aborted) return;
        console.error("Could not research:", error);
        const message =
          error instanceof Error ? error.message : "Unknown error";
        report({ type: "error", message: message.slice(0, 300) });
      }
      if (!cancelled.signal.aborted) controller.close();
    },
    cancel: () => cancelled.abort(),
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-store",
    },
  });
}
