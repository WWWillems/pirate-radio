import { useCallback, useEffect, useRef, useState } from "react";
import {
  type LinksRequest,
  type LinksResult,
  linksResultSchema,
} from "@/lib/script/draft";
import {
  createId,
  type Episode,
  getBlocks,
  getOrder,
  type Item,
  type Line,
  updateItem,
} from "./episode";
import { post } from "./post";

/** Wait until the user seems done rearranging. */
const DELAY_MS = 4000;

const toRequest = ({ title, items }: Episode): LinksRequest => ({
  title,
  blocks: getBlocks(items).map((block) =>
    block.type === "sound"
      ? { kind: "sound", name: block.name, lines: [] }
      : {
          kind: block.kind,
          name: block.name,
          lines: block.lines.map(({ speaker, text, link = false }) => ({
            speaker,
            text,
            link,
          })),
        },
  ),
});

/** The link lines in playing order, as the server numbers them. */
const getLinkIds = (items: Item[]): string[] =>
  getBlocks(items).flatMap((block) =>
    block.type === "speech"
      ? block.lines.filter((line) => line.link).map((line) => line.id)
      : [],
  );

/** Update the link lines and nothing else. */
function applyLinks(
  episode: Episode,
  /** The episode as it was when the server was asked. */
  asked: Episode,
  { links, added }: LinksResult,
): Episode {
  const linkIds = getLinkIds(asked.items);
  const blockIds = getBlocks(asked.items).map((block) => block.id);
  const texts = new Map(
    links.map(({ link, text }) => [linkIds[link - 1], text.trim()]),
  );

  let { items } = episode;
  for (const id of blockIds) {
    const getAdded = (at: "start" | "end"): Line[] =>
      added
        .filter(
          ({ block, position, text }) =>
            blockIds[block - 1] === id && position === at && text.trim(),
        )
        .map(({ text }) => ({
          id: createId(),
          speaker: "host",
          text: text.trim(),
          link: true,
        }));
    items = updateItem(items, id, (item) => {
      if (item.type !== "speech") return item;
      const lines = [
        ...getAdded("start"),
        ...item.lines.flatMap((line) => {
          // Lines the user has edited meanwhile are no longer links.
          const text = line.link ? texts.get(line.id) : undefined;
          if (text === undefined) return line;
          return text ? { ...line, text } : [];
        }),
        ...getAdded("end"),
      ];
      return lines.length > 0 ? { ...item, lines } : item;
    });
  }
  return { ...episode, items, linkedOrder: getOrder(items) };
}

/** Keeps the lines that connect blocks true when the blocks change. */
export function useLinks(
  episode: Episode,
  amend: (update: (episode: Episode) => Episode) => void,
) {
  const { items, linkedOrder } = episode;
  const order = getOrder(items);
  const stale = linkedOrder !== null && linkedOrder !== order && order !== "";
  const [failure, setFailure] = useState<{
    order: string;
    message: string;
  } | null>(null);
  const failed = stale && failure?.order === order;
  const settled = !stale || failed;

  const [updating, setUpdating] = useState(false);
  const [urgent, setUrgent] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  // An answer for a running order that is gone is no use.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the order changes
  useEffect(
    () => () => {
      controllerRef.current?.abort();
      setUpdating(false);
    },
    [order, stale],
  );

  useEffect(() => {
    if (settled) setUrgent(false);
    if (settled || updating) return;
    const update = async () => {
      const controller = new AbortController();
      controllerRef.current = controller;
      setUpdating(true);
      try {
        const result = await post(
          "/api/script/links",
          toRequest(episode),
          linksResultSchema,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        amend((current) => applyLinks(current, episode, result));
      } catch (error) {
        if (controller.signal.aborted) return;
        const message = error instanceof Error ? error.message : "";
        setFailure({ order, message });
      }
      setUpdating(false);
    };
    // Every edit to the episode starts the wait again.
    const timer = setTimeout(update, urgent ? 0 : DELAY_MS);
    return () => clearTimeout(timer);
  }, [settled, updating, urgent, episode, order, amend]);

  return {
    updating,
    /** The links match the running order, or could not be updated. */
    settled,
    error: failed ? failure.message : null,
    hurry: useCallback(() => setUrgent(true), []),
    retry: () => setFailure(null),
    accept: () =>
      amend((current) => ({
        ...current,
        linkedOrder: getOrder(current.items),
      })),
  };
}
