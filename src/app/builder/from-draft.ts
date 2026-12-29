import type { Draft, RewriteResult } from "@/lib/script/draft";
import {
  type Block,
  createId,
  type Episode,
  getOrder,
  type Line,
} from "./episode";

const MIN_SOUND_SECONDS = 2;
const MAX_SOUND_SECONDS = 30;

const toLines = (lines: RewriteResult["lines"]): Line[] =>
  lines
    .filter((line) => line.text.trim())
    .map(({ speaker, text, link }) => ({
      id: createId(),
      speaker,
      text: text.trim(),
      ...(link && { link }),
    }));

function toBlock(draft: Draft["blocks"][number]): Block | null {
  const { kind, name, sound, seconds } = draft;
  if (kind === "sound") {
    if (!sound.trim()) return null;
    return {
      type: "sound",
      id: createId(),
      name,
      prompt: sound.trim(),
      seconds: Math.round(
        Math.min(MAX_SOUND_SECONDS, Math.max(MIN_SOUND_SECONDS, seconds)),
      ),
    };
  }
  const lines = toLines(draft.lines);
  return lines.length > 0
    ? { type: "speech", id: createId(), name, kind, lines }
    : null;
}

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

/** Turn a written script into editable blocks, grouping neighbours in a set. */
export function fromDraft({
  title,
  blocks,
}: Draft): Pick<Episode, "title" | "items" | "linkedOrder"> {
  const items: Episode["items"] = [];
  let openSet = "";
  for (const draft of blocks) {
    const block = toBlock(draft);
    if (!block) continue;
    const set = draft.set.trim();
    const last = items.at(-1);
    if (set && set === openSet && last?.type === "group") {
      last.blocks.push(block);
    } else if (set) {
      items.push({
        type: "group",
        id: createId(),
        name: capitalize(set),
        blocks: [block],
      });
    } else {
      items.push(block);
    }
    openSet = set;
  }
  if (items.length === 0) throw new Error("The script came back empty.");
  return {
    title: title.trim() || "Untitled episode",
    items,
    linkedOrder: getOrder(items),
  };
}

/** What a rewrite changes in a block: only its lines or sound description. */
export function getRewrite(
  block: Block,
  result: RewriteResult,
): Partial<Block> {
  if (block.type === "sound") {
    const prompt = result.sound.trim();
    if (!prompt) throw new Error("The rewrite came back empty.");
    return { prompt };
  }
  const lines = toLines(result.lines);
  if (lines.length === 0) throw new Error("The rewrite came back empty.");
  return { lines };
}
