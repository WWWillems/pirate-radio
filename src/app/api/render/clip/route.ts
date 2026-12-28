import { clipRequestSchema } from "@/lib/audio/clip-request";
import { getClip } from "@/lib/audio/clips";

export const maxDuration = 300;

/** Make one clip, or return it straight away if it was made before. */
export async function POST(request: Request) {
  const body = clipRequestSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!body.success) {
    return Response.json(
      { error: body.error.issues[0].message },
      { status: 400 },
    );
  }
  try {
    return Response.json(await getClip(body.data));
  } catch (error) {
    console.error("Could not make clip:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return Response.json({ error: message.slice(0, 300) }, { status: 502 });
  }
}
