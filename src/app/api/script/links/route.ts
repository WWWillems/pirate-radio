import { linksRequestSchema } from "@/lib/script/draft";
import { fitLinks } from "@/lib/script/links";
import { respond } from "@/lib/script/respond";

export const maxDuration = 300;

/** Make the links between blocks match a new running order. */
export const POST = (request: Request) =>
  respond(request, linksRequestSchema, fitLinks);
