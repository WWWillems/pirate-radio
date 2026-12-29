import { type FormEvent, type RefObject, useId, useState } from "react";
import { MAX_FINDINGS } from "@/lib/research/finding";
import styles from "./builder.module.css";
import { Icon } from "./icons";
import { requestDig, type useResearch } from "./use-research";
import { useWriter } from "./use-writer";

type Props = ReturnType<typeof useResearch> & {
  dialogRef: RefObject<HTMLDialogElement | null>;
  onWrite: () => void;
};

export function ResearchDesk({
  dialogRef,
  onWrite,
  research,
  kept,
  update,
  addFindings,
}: Props) {
  const id = useId();
  const [progress, setProgress] = useState("");
  const [result, setResult] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const { busy, error, run, cancel } = useWriter();
  const { topic, links, notes, findings } = research;
  const full = kept.length >= MAX_FINDINGS;

  const dig = (event: FormEvent) => {
    event.preventDefault();
    setProgress("Starting");
    setResult("");
    setSuggestions([]);
    run(async (signal) => {
      const done = await requestDig(
        {
          topic,
          links: links.split(/\s+/).filter(Boolean),
          notes,
          known: kept.map(({ text }) => text),
        },
        setProgress,
        signal,
      );
      addFindings(done.findings);
      setSuggestions(done.suggestions);
      const count = done.findings.length;
      setResult(
        [
          count > 0
            ? `Found ${count} new ${count === 1 ? "thing" : "things"}.`
            : "Nothing new worth keeping. Try a narrower topic or add your own links.",
          ...done.problems,
        ].join(" "),
      );
    });
  };

  return (
    <dialog
      ref={dialogRef}
      className={`${styles.dialog} ${styles.desk}`}
      aria-labelledby={`${id}-title`}
      onCancel={(event) => busy && event.preventDefault()}
    >
      <header>
        <h2 id={`${id}-title`}>Research</h2>
        <button
          type="button"
          className={styles.button}
          onClick={() => (busy ? cancel() : dialogRef.current?.close())}
        >
          {busy ? "Cancel" : "Done"}
        </button>
      </header>
      <div className={styles.deskBody}>
        <form className={styles.writerForm} onSubmit={dig}>
          <label htmlFor={`${id}-topic`}>What is the episode about?</label>
          <textarea
            id={`${id}-topic`}
            rows={3}
            required
            maxLength={4000}
            disabled={busy}
            value={topic}
            placeholder="How the Acadians farmed the tidal marshes"
            onChange={(event) => update({ topic: event.target.value })}
          />
          <details>
            <summary>Add your own links and notes</summary>
            <label htmlFor={`${id}-links`}>Web pages, one link per line</label>
            <textarea
              id={`${id}-links`}
              rows={3}
              disabled={busy}
              value={links}
              onChange={(event) => update({ links: event.target.value })}
            />
            <label htmlFor={`${id}-notes`}>
              Notes, stories or anything you already know
            </label>
            <textarea
              id={`${id}-notes`}
              rows={4}
              maxLength={20_000}
              disabled={busy}
              value={notes}
              onChange={(event) => update({ notes: event.target.value })}
            />
          </details>
          {error && (
            <p className={styles.dialogError} role="alert">
              {error}
            </p>
          )}
          <div className={styles.writerActions}>
            <button
              type="submit"
              className={styles.primary}
              disabled={busy || full}
            >
              {busy ? "Digging…" : kept.length > 0 ? "Dig deeper" : "Dig"}
            </button>
            <span role="status">
              {busy
                ? progress
                : full
                  ? "Untick some findings to make room for more."
                  : result}
            </span>
          </div>
        </form>
        {suggestions.length > 0 && (
          // Google's own markup, kept away from the page by the sandbox.
          <iframe
            className={styles.suggestions}
            title="Google search suggestions"
            sandbox="allow-popups allow-popups-to-escape-sandbox"
            srcDoc={`<base target="_blank">${suggestions.join("")}`}
          />
        )}
        {findings.length > 0 && (
          <section aria-labelledby={`${id}-findings`}>
            <div className={styles.findingsHeader}>
              <h3 id={`${id}-findings`}>
                {kept.length} of {findings.length} kept for the script
              </h3>
              <button
                type="button"
                className={styles.button}
                disabled={busy}
                onClick={() => {
                  if (window.confirm("Remove all findings?")) {
                    update({ findings: [] });
                    setResult("");
                  }
                }}
              >
                Remove all
              </button>
            </div>
            <ul className={styles.findings}>
              {findings.map((finding) => (
                <li key={finding.id} data-kept={finding.kept}>
                  <label>
                    <input
                      type="checkbox"
                      checked={finding.kept}
                      disabled={busy}
                      onChange={() =>
                        update({
                          findings: findings.map((other) =>
                            other.id === finding.id
                              ? { ...other, kept: !other.kept }
                              : other,
                          ),
                        })
                      }
                    />
                    <span>{finding.text}</span>
                  </label>
                  <blockquote>{finding.quote}</blockquote>
                  {finding.source.url ? (
                    <a
                      href={finding.source.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {finding.source.title}
                    </a>
                  ) : (
                    <span>{finding.source.title}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {kept.length > 0 && !busy && (
        <footer>
          <button
            type="button"
            className={styles.primary}
            onClick={() => {
              dialogRef.current?.close();
              onWrite();
            }}
          >
            <Icon name="pen" />
            Write a script with {kept.length === 1 ? "this" : "these"}
          </button>
        </footer>
      )}
    </dialog>
  );
}
