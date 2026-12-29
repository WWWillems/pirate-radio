import { z } from "zod";
import type { ClipRequest } from "@/lib/audio/clip-request";
import { BLOCK_PAUSE } from "@/lib/audio/transitions";
import { type Voice, voiceSchema } from "@/lib/audio/voices";

const lineSchema = z.object({
  id: z.string(),
  speaker: z.enum(["host", "guest"]),
  text: z.string(),
  /** Connects blocks, and is updated when the running order changes. */
  link: z.boolean().optional(),
});

const speechSchema = z.object({
  type: z.literal("speech"),
  id: z.string(),
  name: z.string(),
  kind: z.enum(["opening", "news", "ad", "talk"]),
  lines: z.array(lineSchema),
});

const soundSchema = z.object({
  type: z.literal("sound"),
  id: z.string(),
  name: z.string(),
  prompt: z.string(),
  seconds: z.number().min(1),
});

const blockSchema = z.discriminatedUnion("type", [speechSchema, soundSchema]);

const groupSchema = z.object({
  type: z.literal("group"),
  id: z.string(),
  name: z.string(),
  blocks: z.array(blockSchema),
});

export const itemSchema = z.discriminatedUnion("type", [
  speechSchema,
  soundSchema,
  groupSchema,
]);

export const DEFAULT_VOICES: { host: Voice; guest: Voice } = {
  host: "Achird",
  guest: "Sulafat",
};

export const episodeSchema = z.object({
  title: z.string(),
  // Episodes saved with a missing or retired voice still load.
  voices: z
    .object({
      host: voiceSchema.catch(DEFAULT_VOICES.host),
      guest: voiceSchema.catch(DEFAULT_VOICES.guest),
    })
    .default(DEFAULT_VOICES),
  items: z.array(itemSchema),
  /**
   * The running order that the link lines were written for. Null when the
   * episode was put together by hand and has no links to look after.
   */
  linkedOrder: z.string().nullable().default(null),
});

export type Line = z.infer<typeof lineSchema>;
export type Speaker = Line["speaker"];
export type SpeechBlock = z.infer<typeof speechSchema>;
export type SoundBlock = z.infer<typeof soundSchema>;
export type Block = z.infer<typeof blockSchema>;
export type Group = z.infer<typeof groupSchema>;
export type Item = z.infer<typeof itemSchema>;
export type Episode = z.infer<typeof episodeSchema>;

/** A position in the episode. `groupId` is null for the top level. */
export type Target = { groupId: string | null; index: number };

// crypto.randomUUID is unavailable over plain http on a LAN address.
export const createId = () =>
  Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

/** Copy an item, giving it and everything inside it fresh ids. */
export function cloneItem(item: Item): Item {
  if (item.type === "group") {
    return {
      ...item,
      id: createId(),
      blocks: item.blocks.map((block) => cloneItem(block) as Block),
    };
  }
  if (item.type === "speech") {
    return {
      ...item,
      id: createId(),
      // Links only make sense where they were written.
      lines: item.lines
        .filter((line) => !line.link)
        .map((line) => ({ ...line, id: createId() })),
    };
  }
  return { ...item, id: createId() };
}

/** The audio a block needs, in playing order. Blank lines need none. */
export function getClips(
  block: Block,
  voices: Episode["voices"],
): ClipRequest[] {
  if (block.type === "sound") {
    const prompt = block.prompt.trim();
    return prompt ? [{ type: "sound", prompt, seconds: block.seconds }] : [];
  }
  return block.lines
    .filter((line) => line.text.trim())
    .map((line) => ({
      type: "speech",
      voice: voices[line.speaker],
      text: line.text.trim(),
    }));
}

export const getBlocks = (items: Item[]): Block[] =>
  items.flatMap((item) => (item.type === "group" ? item.blocks : [item]));

/** Identifies the order in which blocks play. */
export const getOrder = (items: Item[]): string =>
  getBlocks(items)
    .map((block) => block.id)
    .join(" ");

/** Real length of a block's audio, or null while it has not been made. */
export type Measure = (block: Block) => number | null;

const WORDS_PER_SECOND = 2.5;

/** The real length where the audio exists, otherwise an estimate. */
export function getSeconds(item: Item, measure: Measure): number {
  if (item.type === "group") {
    return item.blocks.reduce(
      (total, block) => total + getSeconds(block, measure),
      0,
    );
  }
  const measured = measure(item);
  if (measured !== null) return measured;
  if (item.type === "sound") return item.seconds;
  const words = item.lines.flatMap(
    // Directions such as "(warmly)" and "<laugh>" are not spoken.
    (line) =>
      line.text.replace(/^\s*\([^)]*\)|<[^>]*>/g, " ").match(/\S+/g) ?? [],
  ).length;
  return Math.ceil(words / WORDS_PER_SECOND);
}

export const isEstimate = (item: Item, measure: Measure): boolean =>
  getBlocks([item]).some(
    (block) => block.type === "speech" && measure(block) === null,
  );

export function formatTime(exact: number): string {
  const seconds = Math.round(exact);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Start time of every item, keyed by id, and the length of the episode. */
export function getTimes(items: Item[], measure: Measure) {
  const starts = new Map<string, number>();
  let time = 0;
  let previous: Block["type"] | null = null;
  for (const item of items) {
    for (const block of getBlocks([item])) {
      const seconds = getSeconds(block, measure);
      if (seconds > 0) {
        if (previous === "speech" && block.type === "speech") {
          time += BLOCK_PAUSE;
        }
        previous = block.type;
      }
      if (!starts.has(item.id)) starts.set(item.id, time);
      starts.set(block.id, time);
      time += seconds;
    }
  }
  return { starts, total: time };
}

/** A block's place in the episode, in seconds. */
export type Segment = { block: Block; start: number; seconds: number };

export const getSegments = (items: Item[], measure: Measure): Segment[] => {
  const { starts } = getTimes(items, measure);
  return getBlocks(items).map((block) => ({
    block,
    start: starts.get(block.id) ?? 0,
    seconds: getSeconds(block, measure),
  }));
};

export function findItem(items: Item[], id: string | null) {
  for (const [index, item] of items.entries()) {
    if (item.id === id) return { item, index, group: null, groupIndex: -1 };
    if (item.type === "group") {
      const inner = item.blocks.findIndex((block) => block.id === id);
      if (inner >= 0) {
        return {
          item: item.blocks[inner] as Item,
          index: inner,
          group: item,
          groupIndex: index,
        };
      }
    }
  }
  return null;
}

export function updateItem(
  items: Item[],
  id: string,
  update: (item: Item) => Item,
): Item[] {
  return items.map((item) => {
    if (item.id === id) return update(item);
    if (item.type !== "group") return item;
    return {
      ...item,
      blocks: item.blocks.map((block) =>
        block.id === id ? (update(block) as Block) : block,
      ),
    };
  });
}

const without = (items: Item[], id: string): Item[] =>
  items
    .filter((item) => item.id !== id)
    .map((item) =>
      item.type === "group"
        ? { ...item, blocks: item.blocks.filter((block) => block.id !== id) }
        : item,
    );

const dropEmptyGroups = (items: Item[]) =>
  items.filter((item) => item.type !== "group" || item.blocks.length > 0);

export const removeItem = (items: Item[], id: string) =>
  dropEmptyGroups(without(items, id));

export function insertItem(items: Item[], item: Item, target: Target): Item[] {
  if (target.groupId === null || item.type === "group") {
    return items.toSpliced(target.index, 0, item);
  }
  return items.map((group) =>
    group.type === "group" && group.id === target.groupId
      ? { ...group, blocks: group.blocks.toSpliced(target.index, 0, item) }
      : group,
  );
}

/** Move an item. The target index is counted as if the item were already gone. */
export function moveItem(items: Item[], id: string, target: Target): Item[] {
  const found = findItem(items, id);
  if (!found) return items;
  return dropEmptyGroups(insertItem(without(items, id), found.item, target));
}

/**
 * Where one step up or down leads, or null at the ends of the episode.
 * Blocks step into and out of neighbouring groups.
 */
export function getStepTarget(
  items: Item[],
  id: string,
  direction: -1 | 1,
): Target | null {
  const found = findItem(items, id);
  if (!found) return null;
  const { item, index, group, groupIndex } = found;
  const next = index + direction;

  if (group) {
    if (next >= 0 && next < group.blocks.length) {
      return { groupId: group.id, index: next };
    }
    return { groupId: null, index: groupIndex + (direction === 1 ? 1 : 0) };
  }
  if (next < 0 || next >= items.length) return null;
  const neighbour = items[next];
  if (neighbour.type === "group" && item.type !== "group") {
    return {
      groupId: neighbour.id,
      index: direction === 1 ? 0 : neighbour.blocks.length,
    };
  }
  return { groupId: null, index: next };
}

/** Where a new item goes: after the selection, and inside its group if it can. */
export function getInsertTarget(
  items: Item[],
  item: Item,
  selectedId: string | null,
): Target {
  const found = findItem(items, selectedId);
  if (!found) return { groupId: null, index: items.length };
  if (item.type !== "group") {
    if (found.group) return { groupId: found.group.id, index: found.index + 1 };
    if (found.item.type === "group") {
      return { groupId: found.item.id, index: found.item.blocks.length };
    }
  }
  const index = found.group ? found.groupIndex : found.index;
  return { groupId: null, index: index + 1 };
}
