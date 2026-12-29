import { Fragment, useRef } from "react";
import styles from "./builder.module.css";
import {
  type Block,
  createId,
  formatTime,
  getBlocks,
  getSeconds,
  type Item,
  isEstimate,
  type Line,
  type Measure,
  type SoundBlock,
  type SpeechBlock,
} from "./episode";
import { Icon } from "./icons";
import { RewriteForm } from "./rewrite-form";
import { getTone } from "./tone";
import { useReveal } from "./use-reveal";

type Props = {
  title: string;
  items: Item[];
  measure: Measure;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Changes with the same key undo together. */
  onUpdate: (id: string, update: (item: Item) => Item, key?: string) => void;
  onRewritten: (id: string, changes: Partial<Block>) => void;
  canMove: (id: string, direction: -1 | 1) => boolean;
  onMove: (id: string, direction: -1 | 1) => void;
  onSaveTemplate: (item: Item) => void;
  onRemove: (id: string) => void;
};

/** Directions for the voice, which are not read aloud. */
const CUES = /(^\s*\([^)]*\)|<[^<>]*>)/;

function GrowingTextarea({
  value,
  label,
  placeholder,
  cues = false,
  onChange,
}: {
  value: string;
  label: string;
  placeholder: string;
  /** Set directions such as "(warmly)" apart from the spoken words. */
  cues?: boolean;
  onChange: (value: string) => void;
}) {
  // The copy behind the textarea makes it grow and carries the colours.
  const parts = cues ? value.split(CUES) : [value];
  let offset = 0;
  return (
    <div className={styles.growing}>
      <div aria-hidden="true">
        {parts.map((part, index) => {
          const key = offset;
          offset += part.length + 1;
          return index % 2 ? (
            <mark key={key}>{part}</mark>
          ) : (
            <Fragment key={key}>{part}</Fragment>
          );
        })}{" "}
      </div>
      <textarea
        rows={1}
        value={value}
        aria-label={label}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function ScriptView(props: Props) {
  const { items, selectedId, onSelect, onUpdate, measure } = props;
  const blocks = getBlocks(items);
  const selectedIndex = blocks.findIndex((block) => block.id === selectedId);
  const containerRef = useRef<HTMLElement>(null);
  useReveal(containerRef, selectedId && `[data-script="${selectedId}"]`, items);

  const renderSection = (item: Item) => (
    <section
      key={item.id}
      className={item.type === "group" ? styles.groupHeading : styles.scene}
      data-script={item.id}
      data-selected={item.id === selectedId}
      aria-label={item.name || "Untitled"}
      onFocus={() => onSelect(item.id)}
    >
      <header data-tone={getTone(item)}>
        <input
          value={item.name}
          aria-label={item.type === "group" ? "Set name" : "Block name"}
          placeholder="Untitled"
          onChange={(event) => {
            const name = event.target.value;
            onUpdate(item.id, (i) => ({ ...i, name }), `name:${item.id}`);
          }}
        />
        <span>
          {isEstimate(item, measure) && "about "}
          {formatTime(getSeconds(item, measure))}
        </span>
        {item.id === selectedId && <Tools {...props} item={item} />}
      </header>
      {item.type === "speech" && (
        <SpeechEditor block={item} onUpdate={onUpdate} />
      )}
      {item.type === "sound" && (
        <SoundEditor block={item} onUpdate={onUpdate} />
      )}
      {item.id === selectedId && item.type !== "group" && (
        <RewriteForm
          block={item}
          episodeTitle={props.title}
          previous={blocks[selectedIndex - 1]}
          next={blocks[selectedIndex + 1]}
          onRewritten={(changes) => props.onRewritten(item.id, changes)}
        />
      )}
    </section>
  );

  return (
    <section ref={containerRef} className={styles.script} aria-label="Script">
      <div className={styles.page}>
        {items.length === 0 && (
          <p className={styles.muted}>
            The script appears here as you add blocks.
          </p>
        )}
        {items.flatMap((item) =>
          item.type === "group"
            ? [renderSection(item), ...item.blocks.map(renderSection)]
            : [renderSection(item)],
        )}
      </div>
    </section>
  );
}

function SpeechEditor({
  block,
  onUpdate,
}: {
  block: SpeechBlock;
  onUpdate: Props["onUpdate"];
}) {
  const updateLines = (update: (lines: Line[]) => Line[], key?: string) =>
    onUpdate(
      block.id,
      (item) =>
        item.type === "speech" ? { ...item, lines: update(item.lines) } : item,
      key,
    );
  const last = block.lines.at(-1);

  return (
    <>
      {block.lines.map((line) => {
        const who = line.speaker === "host" ? "Host" : "Guest";
        const other = line.speaker === "host" ? "guest" : "host";
        const patch = (changes: Partial<Line>, key?: string) =>
          updateLines(
            (lines) =>
              lines.map((l) =>
                // An edited link becomes the author's own line.
                l.id === line.id ? { ...l, ...changes, link: undefined } : l,
              ),
            key,
          );
        return (
          <div key={line.id} className={styles.line}>
            <div className={styles.speaker}>
              <button
                type="button"
                data-speaker={line.speaker}
                title={`Change to ${other}`}
                aria-label={`${who}. Change to ${other}`}
                onClick={() => patch({ speaker: other })}
              >
                {who}
              </button>
              {line.link && (
                <span title="Updates by itself when blocks change. Edit it to make it yours.">
                  <Icon name="link" size={13} />
                  Link
                </span>
              )}
            </div>
            <GrowingTextarea
              cues
              value={line.text}
              label={`${who} line in ${block.name}`}
              placeholder={`What does the ${line.speaker} say?`}
              onChange={(text) => patch({ text }, `line:${line.id}`)}
            />
            {block.lines.length > 1 && (
              <button
                type="button"
                className={styles.removeLine}
                title="Remove line"
                aria-label={`Remove ${who} line`}
                onClick={() =>
                  updateLines((lines) => lines.filter((l) => l.id !== line.id))
                }
              >
                <Icon name="close" size={16} />
              </button>
            )}
          </div>
        );
      })}
      <button
        type="button"
        className={styles.addLine}
        onClick={() => {
          const line: Line = {
            id: createId(),
            speaker:
              block.kind === "talk" && last?.speaker === "host"
                ? "guest"
                : "host",
            text: "",
          };
          updateLines((lines) => [...lines, line]);
        }}
      >
        Add a line
      </button>
    </>
  );
}

function SoundEditor({
  block,
  onUpdate,
}: {
  block: SoundBlock;
  onUpdate: Props["onUpdate"];
}) {
  const patch = (
    changes: Partial<Pick<SoundBlock, "prompt" | "seconds">>,
    key: string,
  ) =>
    onUpdate(
      block.id,
      (item) => (item.type === "sound" ? { ...item, ...changes } : item),
      key,
    );
  return (
    <div className={styles.sound}>
      <GrowingTextarea
        value={block.prompt}
        label={`Sound description for ${block.name}`}
        placeholder="Describe the music or sound"
        onChange={(prompt) => patch({ prompt }, `prompt:${block.id}`)}
      />
      <label>
        Length
        <input
          type="range"
          min={2}
          max={30}
          value={block.seconds}
          aria-valuetext={`${block.seconds} seconds`}
          onChange={(event) =>
            patch(
              { seconds: Number(event.target.value) },
              `seconds:${block.id}`,
            )
          }
        />
      </label>
    </div>
  );
}

function Tools({
  item,
  canMove,
  onMove,
  onSaveTemplate,
  onRemove,
}: Props & { item: Block | Item }) {
  const actions = [
    {
      icon: "up",
      label: "Move up",
      disabled: !canMove(item.id, -1),
      run: () => onMove(item.id, -1),
    },
    {
      icon: "down",
      label: "Move down",
      disabled: !canMove(item.id, 1),
      run: () => onMove(item.id, 1),
    },
    {
      icon: "save",
      label: "Save as template",
      disabled: false,
      run: () => onSaveTemplate(item),
    },
    {
      icon: "remove",
      label: "Remove",
      disabled: false,
      run: () => onRemove(item.id),
    },
  ] as const;
  return (
    <div className={styles.tools}>
      {actions.map(({ icon, label, disabled, run }) => (
        <button
          key={icon}
          type="button"
          className={styles.iconButton}
          title={label}
          aria-label={label}
          disabled={disabled}
          onClick={run}
        >
          <Icon name={icon} />
        </button>
      ))}
    </div>
  );
}
