import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import {
  type ClipRequest,
  type ClipResult,
  clipResultSchema,
  type EpisodeClip,
} from "@/lib/audio/clip-request";
import {
  type Episode,
  getBlocks,
  getClips,
  getSegments,
  type Measure,
  type Segment,
} from "./episode";
import { post } from "./post";

const PARALLEL_CLIPS = 3;

const episodeResultSchema = z.object({ name: z.string(), seconds: z.number() });

type Status =
  | { type: "idle" }
  | { type: "making"; done: number; total: number }
  | { type: "joining" }
  | { type: "failed"; message: string; blockId: string | null }
  | {
      type: "done";
      name: string;
      url: string;
      seconds: number;
      /** The blocks as they were rendered. */
      segments: Segment[];
      signature: string;
    };

const getKey = (clip: ClipRequest) => JSON.stringify(clip);

/** Measures blocks by the clips that have been made. */
const measureWith =
  (results: Map<string, ClipResult>, voices: Episode["voices"]): Measure =>
  (block) => {
    let total = 0;
    for (const request of getClips(block, voices)) {
      const result = results.get(getKey(request));
      if (!result) return null;
      total += result.seconds;
    }
    return total;
  };

export const requestClip = (request: ClipRequest, signal: AbortSignal) =>
  post("/api/render/clip", request, clipResultSchema, signal);

/** Makes each clip, then joins them. The server reuses clips it already has. */
export function useRender({ title, items, voices }: Episode) {
  const [status, setStatus] = useState<Status>({ type: "idle" });
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [results, setResults] = useState<Map<string, ClipResult>>(new Map());
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const clips = useMemo(
    () =>
      getBlocks(items).flatMap((block) =>
        getClips(block, voices).map((request, index) => ({
          key: getKey(request),
          request,
          blockId: block.id,
          startsBlock: index === 0,
        })),
      ),
    [items, voices],
  );
  const signature = useMemo(
    () => JSON.stringify([title, clips.map((clip) => clip.key)]),
    [title, clips],
  );

  const measure = useMemo(
    () => measureWith(results, voices),
    [results, voices],
  );

  const start = async () => {
    const controller = new AbortController();
    controllerRef.current?.abort();
    controllerRef.current = controller;
    const { signal } = controller;

    // Identical clips, such as a repeated jingle, are requested once.
    const queue = [...new Map(clips.map((clip) => [clip.key, clip])).values()];
    const total = queue.length;
    const made = new Map<string, ClipResult>();
    let failedBlockId: string | null = null;
    setStatus({ type: "making", done: 0, total });

    const active = new Set<string>();
    const worker = async () => {
      for (let clip = queue.shift(); clip; clip = queue.shift()) {
        const { key, request, blockId } = clip;
        active.add(key);
        const showActive = () =>
          setBusyIds(
            new Set(
              clips.filter((c) => active.has(c.key)).map((c) => c.blockId),
            ),
          );
        showActive();
        try {
          const result = await requestClip(request, signal);
          made.set(key, result);
          setResults((all) => new Map(all).set(key, result));
          setStatus({ type: "making", done: made.size, total });
        } catch (error) {
          if (!signal.aborted) failedBlockId = blockId;
          throw error;
        } finally {
          active.delete(key);
          if (!signal.aborted) showActive();
        }
      }
    };

    try {
      await Promise.all(Array.from({ length: PARALLEL_CLIPS }, worker));
      setStatus({ type: "joining" });
      const { name, seconds } = await post(
        "/api/render/episode",
        {
          title,
          clips: clips.map(({ key, request, startsBlock }): EpisodeClip => {
            const { id, seconds } = made.get(key) as ClipResult;
            return { id, seconds, type: request.type, startsBlock };
          }),
        },
        episodeResultSchema,
        signal,
      );
      setStatus({
        type: "done",
        name,
        url: `/api/render/episode/${name}`,
        seconds,
        segments: getSegments(items, measureWith(made, voices)),
        signature,
      });
    } catch (error) {
      if (signal.aborted) return;
      controller.abort();
      setBusyIds(new Set());
      setStatus({
        type: "failed",
        message: error instanceof Error ? error.message : "Something failed.",
        blockId: failedBlockId,
      });
    }
  };

  const cancel = () => {
    controllerRef.current?.abort();
    setBusyIds(new Set());
    setStatus({ type: "idle" });
  };

  const isRendering = status.type === "making" || status.type === "joining";
  return {
    status,
    busyIds,
    measure,
    canRender: clips.length > 0 && !isRendering,
    /** The episode has been edited since the finished render. */
    isOutdated: status.type === "done" && status.signature !== signature,
    start,
    cancel,
    dismiss: () => setStatus({ type: "idle" }),
  };
}
