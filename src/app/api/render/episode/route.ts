import { z } from "zod";
import { clipIdSchema } from "@/lib/audio/clip-request";
import { createEpisode } from "@/lib/audio/episodes";

export const maxDuration = 300;

const bodySchema = z.object({
  title: z.string().max(300),
  clipIds: z.array(clipIdSchema).min(1).max(2000),
});

/** Join finished clips into an episode. */
export async function POST(request: Request) {
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json(
      { error: body.error.issues[0].message },
      { status: 400 },
    );
  }
  try {
    return Response.json(
      await createEpisode(body.data.title, body.data.clipIds),
    );
  } catch (error) {
    console.error("Could not join episode:", error);
    return Response.json(
      { error: "The clips could not be joined. The server log has details." },
      { status: 500 },
    );
  }
}
