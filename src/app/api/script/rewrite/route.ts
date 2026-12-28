import { rewriteRequestSchema } from "@/lib/script/draft";
import { respond } from "@/lib/script/respond";
import { rewriteBlock } from "@/lib/script/write";

export const maxDuration = 300;

/** Rewrite one block to an instruction. */
export const POST = (request: Request) =>
  respond(request, rewriteRequestSchema, rewriteBlock);
