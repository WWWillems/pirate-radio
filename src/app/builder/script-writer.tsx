import { type FormEvent, useId, useRef, useState } from "react";
import { draftSchema, LENGTHS, type ScriptRequest } from "@/lib/script/draft";
import styles from "./builder.module.css";
import type { Episode } from "./episode";
import { fromDraft } from "./from-draft";
import { post } from "./post";
import { useWriter } from "./use-writer";

type Props = {
  replacesEpisode: boolean;
  onWritten: (script: Pick<Episode, "title" | "items">) => void;
};

export function ScriptWriter({ replacesEpisode, onWritten }: Props) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [topic, setTopic] = useState("");
  const [minutes, setMinutes] = useState<ScriptRequest["minutes"]>(3);
  const { busy, error, run, cancel } = useWriter();

  const write = (event: FormEvent) => {
    event.preventDefault();
    run(async (signal) => {
      const request: ScriptRequest = { topic, minutes };
      const draft = await post("/api/script", request, draftSchema, signal);
      onWritten(fromDraft(draft));
      dialogRef.current?.close();
    });
  };

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
      >
        Write script
      </button>
      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby={`${id}-title`}
        // Escape should not throw away a script that is being written.
        onCancel={(event) => busy && event.preventDefault()}
      >
        <header>
          <h2 id={`${id}-title`}>Write a script</h2>
          <button
            type="button"
            onClick={() => (busy ? cancel() : dialogRef.current?.close())}
          >
            {busy ? "Cancel" : "Close"}
          </button>
        </header>
        <form className={styles.writerForm} onSubmit={write}>
          <label htmlFor={`${id}-topic`}>What is the episode about?</label>
          <textarea
            id={`${id}-topic`}
            rows={5}
            required
            maxLength={4000}
            disabled={busy}
            value={topic}
            placeholder="How the Acadians farmed the tidal marshes, with a guest who has walked every dyke"
            onChange={(event) => setTopic(event.target.value)}
          />
          <fieldset disabled={busy}>
            <legend>Length</legend>
            {LENGTHS.map((length) => (
              <label key={length}>
                <input
                  type="radio"
                  name={`${id}-length`}
                  checked={length === minutes}
                  onChange={() => setMinutes(length)}
                />
                About {length} minutes
              </label>
            ))}
          </fieldset>
          {error && (
            <p className={styles.dialogError} role="alert">
              {error}
            </p>
          )}
          <div className={styles.writerActions}>
            <button type="submit" className={styles.primary} disabled={busy}>
              {busy ? "Writing…" : "Write script"}
            </button>
            <span role="status">
              {busy
                ? "This can take a minute or two."
                : replacesEpisode
                  ? "This replaces the current episode. You can undo it."
                  : ""}
            </span>
          </div>
        </form>
      </dialog>
    </>
  );
}
