import { type FormEvent, useState } from "react";
import { type RewriteRequest, rewriteResultSchema } from "@/lib/script/draft";
import styles from "./builder.module.css";
import type { Block } from "./episode";
import { getRewrite } from "./from-draft";
import { post } from "./post";
import { useWriter } from "./use-writer";

type Props = {
  block: Block;
  episodeTitle: string;
  onRewritten: (changes: Partial<Block>) => void;
};

export function RewriteForm({ block, episodeTitle, onRewritten }: Props) {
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
                lines: block.lines.map(({ speaker, text }) => ({
                  speaker,
                  text,
                })),
                sound: "",
              },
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
      <input
        value={instruction}
        required
        maxLength={1000}
        disabled={busy}
        aria-label={`How to rewrite ${block.name || "this block"}`}
        placeholder="Rewrite it, for example: shorter and funnier"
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
