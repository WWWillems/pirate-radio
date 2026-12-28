import { getEpisodePath } from "@/lib/audio/episodes";
import { serveAudio } from "@/lib/audio/serve";

/** Play or download a rendered episode. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  return serveAudio(request, getEpisodePath((await params).name), "audio/mpeg");
}
