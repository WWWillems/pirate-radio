import { type FormEvent, useId } from "react";
import { LENGTHS, type ScriptRequest } from "@/lib/script/draft";
import styles from "./builder.module.css";
import { type Episode, getBlocks, getSeconds } from "./episode";
import { Icon } from "./icons";
import { STARTERS } from "./templates";
import { getTone } from "./tone";

type Minutes = ScriptRequest["minutes"];

type Props = {
  topic: string;
  onTopicChange: (topic: string) => void;
  minutes: Minutes;
  onMinutesChange: (minutes: Minutes) => void;
  /** How many findings are kept for the script. */
  findings: number;
  onResearch: () => void;
  onWrite: () => void;
  onStart: (starter: Pick<Episode, "title" | "items">) => void;
  onStartEmpty: () => void;
};

const SHOWS = STARTERS.map(({ name, create }) => ({
  name,
  create,
  blocks: getBlocks(create().items),
}));

export function StartScreen({
  topic,
  onTopicChange,
  minutes,
  onMinutesChange,
  findings,
  onResearch,
  onWrite,
  onStart,
  onStartEmpty,
}: Props) {
  const id = useId();
  const researched = findings > 0;

  // The main button is whichever step comes next.
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (researched) onWrite();
    else onResearch();
  };
  const other = (
    <button
      type="button"
      className={styles.button}
      disabled={!researched && !topic.trim()}
      onClick={researched ? onResearch : onWrite}
    >
      <Icon name={researched ? "search" : "pen"} />
      {researched ? `Research (${findings})` : "Write script now"}
    </button>
  );

  return (
    <div className={styles.start}>
      <div>
        <h2>
          <label htmlFor={`${id}-topic`}>What is the episode about?</label>
        </h2>
        <form className={styles.ask} onSubmit={submit}>
          <textarea
            id={`${id}-topic`}
            rows={3}
            required
            maxLength={4000}
            value={topic}
            placeholder="How the Acadians farmed the tidal marshes, with a guest who has walked every dyke"
            onChange={(event) => onTopicChange(event.target.value)}
          />
          <div className={styles.askActions}>
            <fieldset className={styles.lengths}>
              <legend>Length</legend>
              {LENGTHS.map((length) => (
                <label key={length}>
                  <input
                    type="radio"
                    name={`${id}-length`}
                    checked={length === minutes}
                    onChange={() => onMinutesChange(length)}
                  />
                  {length} min
                </label>
              ))}
            </fieldset>
            {other}
            <button
              type="submit"
              className={styles.primary}
              disabled={!topic.trim()}
            >
              <Icon name={researched ? "pen" : "search"} />
              {researched ? "Write script" : "Research first"}
            </button>
          </div>
        </form>

        <h3>Or build it yourself from a ready-made show</h3>
        <ul className={styles.shows}>
          {SHOWS.map(({ name, create, blocks }) => (
            <li key={name}>
              <button type="button" onClick={() => onStart(create())}>
                <span className={styles.strip} aria-hidden="true">
                  {blocks.map((block) => (
                    <i
                      key={block.id}
                      data-tone={getTone(block)}
                      style={{ flexGrow: getSeconds(block, () => null) }}
                    />
                  ))}
                </span>
                <b>{name}</b>
                <span>{blocks.length} blocks</span>
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className={styles.startEmpty}
          onClick={onStartEmpty}
        >
          Start with an empty episode
        </button>
      </div>
    </div>
  );
}
