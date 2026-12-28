import { useRef } from "react";
import { VOICES, type Voice } from "@/lib/audio/clip-request";
import styles from "./builder.module.css";
import {
  type Block,
  createId,
  type Episode,
  formatTime,
  getSeconds,
  type Item,
  isEstimate,
  type Line,
  type Measure,
  type SoundBlock,
  type Speaker,
  type SpeechBlock,
} from "./episode";
import { useReveal } from "./use-reveal";

type Props = {
  items: Item[];
  voices: Episode["voices"];
  onVoiceChange: (speaker: Speaker, voice: Voice) => void;
  measure: Measure;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Changes with the same key undo together. */
  onUpdate: (id: string, update: (item: Item) => Item, key?: string) => void;
  canMove: (id: string, direction: -1 | 1) => boolean;
  onMove: (id: string, direction: -1 | 1) => void;
  onSaveTemplate: (item: Item) => void;
  onRemove: (id: string) => void;
};

function GrowingTextarea({
  value,
  label,
  placeholder,
  onChange,
}: {
  value: string;
  label: string;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  // The wrapper mirrors the text in CSS so the textarea grows with it.
  return (
    <div className={styles.growing} data-value={value}>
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
      <header>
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
      </header>
      {item.type === "speech" && (
        <SpeechEditor block={item} onUpdate={onUpdate} />
      )}
      {item.type === "sound" && (
        <SoundEditor block={item} onUpdate={onUpdate} />
      )}
      {item.id === selectedId && <Tools {...props} item={item} />}
    </section>
  );

  return (
    <section ref={containerRef} className={styles.script} aria-label="Script">
      <div className={styles.page}>
        {items.length === 0 && (
          <p className={styles.hint}>
            The script appears here as you add blocks.
          </p>
        )}
        {items.length > 0 && (
          <div className={styles.voices}>
            {(["host", "guest"] as const).map((speaker) => (
              <label key={speaker}>
                {speaker === "host" ? "Host voice" : "Guest voice"}
                <select
                  value={props.voices[speaker]}
                  onChange={(event) =>
                    props.onVoiceChange(speaker, event.target.value as Voice)
                  }
                >
                  {VOICES.map((voice) => (
                    <option key={voice} value={voice}>
                      {voice[0].toUpperCase() + voice.slice(1)}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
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
              lines.map((l) => (l.id === line.id ? { ...l, ...changes } : l)),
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
              {block.lines.length > 1 && (
                <button
                  type="button"
                  className={styles.removeLine}
                  aria-label={`Remove ${who} line`}
                  onClick={() =>
                    updateLines((lines) =>
                      lines.filter((l) => l.id !== line.id),
                    )
                  }
                >
                  ×
                </button>
              )}
            </div>
            <GrowingTextarea
              value={line.text}
              label={`${who} line in ${block.name}`}
              placeholder={`What does the ${line.speaker} say?`}
              onChange={(text) => patch({ text }, `line:${line.id}`)}
            />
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
  return (
    <div className={styles.tools}>
      <button
        type="button"
        disabled={!canMove(item.id, -1)}
        onClick={() => onMove(item.id, -1)}
      >
        Move up
      </button>
      <button
        type="button"
        disabled={!canMove(item.id, 1)}
        onClick={() => onMove(item.id, 1)}
      >
        Move down
      </button>
      <button type="button" onClick={() => onSaveTemplate(item)}>
        Save as template
      </button>
      <button type="button" onClick={() => onRemove(item.id)}>
        Remove
      </button>
    </div>
  );
}
