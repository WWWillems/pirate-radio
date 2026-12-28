import { clipIdSchema } from "@/lib/audio/clip-request";
import { getClipPath } from "@/lib/audio/clips";
import { serveAudio } from "@/lib/audio/serve";

/** Play a single clip, such as a voice preview. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const id = clipIdSchema.safeParse((await params).id);
  return serveAudio(
    request,
    id.success ? getClipPath(id.data) : null,
    "audio/wav",
  );
}
