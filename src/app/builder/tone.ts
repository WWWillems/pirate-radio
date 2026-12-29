import type { Item } from "./episode";
import type { IconName } from "./icons";

/** The colour family an item belongs to. */
export const getTone = (item: Item): string => {
  if (item.type === "speech") return item.kind;
  if (item.type === "sound") return "sound";
  // A set is all-ads or it is a conversation that may contain some.
  const speech = item.blocks.filter((block) => block.type === "speech");
  return speech.length > 0 && speech.every((block) => block.kind === "ad")
    ? "ad"
    : "talk";
};

const KIND_ICONS = {
  opening: "mic",
  news: "news",
  ad: "ad",
  talk: "talk",
} satisfies Record<string, IconName>;

/** Built-in templates that deserve something more specific than their kind. */
const NAME_ICONS: Record<string, IconName> = {
  Weather: "sun",
  "Meet the guest": "person",
  "Sign-off": "leave",
  Interlude: "wave",
};

export const getIcon = (item: Item): IconName => {
  if (item.type === "group") return "set";
  return (
    NAME_ICONS[item.name] ??
    (item.type === "sound" ? "note" : KIND_ICONS[item.kind])
  );
};
