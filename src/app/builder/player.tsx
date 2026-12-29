import { type CSSProperties, useRef, useState } from "react";
import styles from "./builder.module.css";
import { formatTime, type Segment } from "./episode";
import { Icon } from "./icons";
import { getTone } from "./tone";
import { getBars, type Levels } from "./use-levels";
import type { useRender } from "./use-render";

const BARS = 260;
const BAR_STEP = 4;
const HEIGHT = 40;

/** The whole episode at a glance, coloured by block. */
function Overview({
  segments,
  total,
  levels,
}: {
  segments: Segment[];
  total: number;
  levels: Levels | null;
}) {
  const bars = levels && getBars(levels, 0, total, BARS);
  return (
    <svg
      viewBox={`0 0 ${BARS * BAR_STEP} ${HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {segments.map(({ block, start, seconds }) => {
        const first = Math.round((start / total) * BARS);
        const last = Math.round(((start + seconds) / total) * BARS);
        let path = "";
        for (let i = first; i < last; i++) {
          const height = Math.max(3, (bars?.[i] ?? 0) * HEIGHT);
          path += `M${i * BAR_STEP} ${(HEIGHT - height) / 2}h2.4v${height}h-2.4z`;
        }
        return (
          <path
            key={block.id}
            d={path}
            data-tone={getTone(block)}
            fill="var(--tone)"
          />
        );
      })}
    </svg>
  );
}

type Props = {
  render: ReturnType<typeof useRender>;
  /** The episode as it is now, shown until there is audio. */
  segments: Segment[];
  total: number;
  levels: Levels | null;
  onShowBlock: (id: string) => void;
};

export function Player({
  render,
  segments,
  total,
  levels,
  onShowBlock,
}: Props) {
  const { status } = render;

  if (status.type === "making" || status.type === "joining") {
    return (
      <footer className={styles.player}>
        <span role="status">
          {status.type === "making"
            ? `Making audio, ${status.done} of ${status.total}`
            : "Joining the episode"}
        </span>
        <progress
          value={status.type === "making" ? status.done : undefined}
          max={status.type === "making" ? status.total : undefined}
          aria-label="Render progress"
        />
        <button type="button" className={styles.button} onClick={render.cancel}>
          Cancel
        </button>
      </footer>
    );
  }

  if (status.type === "failed") {
    const { blockId } = status;
    return (
      <footer className={styles.player} data-failed>
        <span role="alert" className={styles.playerMessage}>
          Rendering stopped: {status.message} Finished audio is kept.
        </span>
        {blockId && (
          <button
            type="button"
            className={styles.button}
            onClick={() => onShowBlock(blockId)}
          >
            Show block
          </button>
        )}
        <button
          type="button"
          className={styles.button}
          onClick={render.dismiss}
        >
          Dismiss
        </button>
      </footer>
    );
  }

  if (status.type === "done") {
    return (
      <Playback
        key={status.url}
        url={status.url}
        name={status.name}
        segments={status.segments}
        total={status.seconds}
        levels={levels}
        isOutdated={render.isOutdated}
      />
    );
  }

  return (
    <footer className={styles.player}>
      <button
        type="button"
        className={styles.play}
        aria-label="Play episode"
        disabled
      >
        <Icon name="play" size={20} />
      </button>
      <div className={styles.track}>
        {total > 0 && (
          <Overview segments={segments} total={total} levels={null} />
        )}
      </div>
      <span className={styles.muted}>Render the episode to listen</span>
    </footer>
  );
}

function Playback({
  url,
  name,
  segments,
  total,
  levels,
  isOutdated,
}: {
  url: string;
  name: string;
  segments: Segment[];
  total: number;
  levels: Levels | null;
  isOutdated: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [failed, setFailed] = useState(false);
  const played = `${Math.min(100, (time / total) * 100)}%`;

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) audio.play().catch(() => setFailed(true));
    else audio.pause();
  };

  return (
    <footer className={styles.player}>
      {/* biome-ignore lint/a11y/useMediaCaption: the script above it is the transcript */}
      <audio
        ref={audioRef}
        src={url}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onError={() => setFailed(true)}
      />
      <button
        type="button"
        className={styles.play}
        aria-label={playing ? "Pause episode" : "Play episode"}
        onClick={toggle}
      >
        <Icon name={playing ? "pause" : "play"} size={20} />
      </button>
      <span className={styles.clock}>
        {formatTime(time)} <span>/ {formatTime(total)}</span>
      </span>
      <div
        className={styles.track}
        style={{ "--played": played } as CSSProperties}
        data-playable
      >
        <Overview segments={segments} total={total} levels={levels} />
        <input
          type="range"
          min={0}
          max={total}
          step={0.1}
          value={time}
          aria-label="Position in the episode"
          aria-valuetext={`${formatTime(time)} of ${formatTime(total)}`}
          onChange={(event) => {
            const next = Number(event.target.value);
            setTime(next);
            if (audioRef.current) audioRef.current.currentTime = next;
          }}
        />
      </div>
      <span
        role="status"
        className={styles.muted}
        data-empty={!failed && !isOutdated}
      >
        {failed
          ? "The audio could not be played"
          : isOutdated
            ? "You've made changes since this render"
            : ""}
      </span>
      <a
        className={styles.button}
        href={url}
        download={name}
        aria-label="Download"
      >
        <Icon name="download" />
        <span>Download</span>
      </a>
    </footer>
  );
}
