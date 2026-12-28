import { scriptRequestSchema } from "@/lib/script/draft";
import { respond } from "@/lib/script/respond";
import { writeScript } from "@/lib/script/write";

export const maxDuration = 300;

/** Write a whole episode about a topic. */
export const POST = (request: Request) =>
  respond(request, scriptRequestSchema, writeScript);
