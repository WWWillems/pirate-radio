import { useEffect, useState } from "react";
import { z } from "zod";
import {
  type Finding,
  findingSchema,
  type ResearchEvent,
  type ResearchRequest,
  researchEventSchema,
} from "@/lib/research/finding";
import { createId } from "./episode";
import { read, write } from "./storage";

const RESEARCH_KEY = "pirate-radio:research";

const researchSchema = z.object({
  topic: z.string(),
  links: z.string(),
  notes: z.string(),
  findings: z.array(
    findingSchema.extend({ id: z.string(), kept: z.boolean() }),
  ),
});
export type Research = z.infer<typeof researchSchema>;

const EMPTY: Research = { topic: "", links: "", notes: "", findings: [] };

/** The topic and findings, saved in this browser. */
export function useResearch() {
  const [research, setResearch] = useState(EMPTY);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setResearch(read(RESEARCH_KEY, researchSchema) ?? EMPTY);
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) write(RESEARCH_KEY, research);
  }, [loaded, research]);

  const update = (changes: Partial<Research>) =>
    setResearch((current) => ({ ...current, ...changes }));
  const addFindings = (findings: Finding[]) =>
    setResearch((current) => ({
      ...current,
      findings: [
        // What was dropped earlier makes way for what is new.
        ...current.findings.filter(({ kept }) => kept),
        ...findings.map((finding) => ({
          ...finding,
          id: createId(),
          kept: true,
        })),
      ],
    }));

  return {
    research,
    kept: research.findings.filter(({ kept }) => kept),
    update,
    addFindings,
  };
}

/** Run a dig, passing on each progress message until the findings are in. */
export async function requestDig(
  request: ResearchRequest,
  onProgress: (message: string) => void,
  signal: AbortSignal,
): Promise<Extract<ResearchEvent, { type: "done" }>> {
  const response = await fetch("/api/research", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
    signal,
  });
  if (!response.ok || !response.body) {
    const result = await response.json().catch(() => null);
    throw new Error(
      result?.error ?? `The server returned an error (${response.status}).`,
    );
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) throw new Error("The research stopped before it was finished.");
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const event = researchEventSchema.parse(JSON.parse(line));
      if (event.type === "error") throw new Error(event.message);
      if (event.type === "done") return event;
      onProgress(event.message);
    }
  }
}
