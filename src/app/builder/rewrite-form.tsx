import { type FormEvent, useState } from "react";
import { type RewriteRequest, rewriteResultSchema } from "@/lib/script/draft";
import styles from "./builder.module.css";
import type { Block } from "./episode";
import { getRewrite } from "./from-draft";
import { Icon } from "./icons";
import { post } from "./post";
import { useWriter } from "./use-writer";

type Props = {
  block: Block;
  episodeTitle: string;
  previous: Block | undefined;
  next: Block | undefined;
  onRewritten: (changes: Partial<Block>) => void;
};

const MAX_CONTEXT = 2000;

/** A neighbouring block as text, for the writer to connect to. */
function describe(block: Block | undefined): string {
  if (!block) return "";
  return block.type === "sound"
    ? `music (${block.prompt.slice(0, 200)})`
    : block.lines.map(({ speaker, text }) => `${speaker}: ${text}`).join("\n");
}

export function RewriteForm({
  block,
  episodeTitle,
  previous,
  next,
  onRewritten,
}: Props) {
  const [instruction, setInstruction] = useState("");
  const { busy, error, run, cancel } = useWriter();

  const rewrite = (event: FormEvent) => {
    event.preventDefault();
    run(async (signal) => {
      const request: RewriteRequest = {
        instruction,
        episodeTitle,
        name: block.name,
        kind: block.type === "sound" ? "sound" : block.kind,
        content:
          block.type === "sound"
            ? { lines: [], sound: block.prompt }
            : {
                lines: block.lines.map(({ speaker, text, link = false }) => ({
                  speaker,
                  text,
                  link,
                })),
                sound: "",
              },
        before: describe(previous).slice(-MAX_CONTEXT),
        after: describe(next).slice(0, MAX_CONTEXT),
      };
      const result = await post(
        "/api/script/rewrite",
        request,
        rewriteResultSchema,
        signal,
      );
      onRewritten(getRewrite(block, result));
      setInstruction("");
    });
  };

  return (
    <form className={styles.rewrite} onSubmit={rewrite}>
      <Icon name="pen" />
      <input
        value={instruction}
        required
        maxLength={1000}
        disabled={busy}
        aria-label={`How to rewrite ${block.name || "this block"}`}
        placeholder="Rewrite this block, for example: shorter and funnier"
        onChange={(event) => setInstruction(event.target.value)}
      />
      {busy ? (
        <button type="button" onClick={cancel}>
          Cancel
        </button>
      ) : (
        <button type="submit" disabled={!instruction.trim()}>
          Rewrite
        </button>
      )}
      {busy && <span role="status">Rewriting…</span>}
      {error && <span role="alert">{error}</span>}
    </form>
  );
}
