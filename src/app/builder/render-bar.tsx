import styles from "./builder.module.css";
import type { useRender } from "./use-render";

type Props = {
  render: ReturnType<typeof useRender>;
  onShowBlock: (id: string) => void;
};

export function RenderBar({ render, onShowBlock }: Props) {
  const { status } = render;
  if (status.type === "idle") return null;

  const url =
    status.type === "done" ? `/api/render/episode/${status.name}` : undefined;

  return (
    <div className={styles.renderBar} data-status={status.type}>
      {status.type === "making" && (
        <>
          <span role="status">
            Making audio, {status.done} of {status.total}
          </span>
          <progress
            value={status.done}
            max={status.total}
            aria-label="Render progress"
          />
        </>
      )}
      {status.type === "joining" && (
        <span role="status">Joining the episode</span>
      )}
      {(status.type === "making" || status.type === "joining") && (
        <button type="button" onClick={render.cancel}>
          Cancel
        </button>
      )}
      {status.type === "failed" && (
        <>
          <span role="alert">
            Rendering stopped: {status.message} Finished audio is kept.
          </span>
          {status.blockId && (
            <button
              type="button"
              onClick={() => status.blockId && onShowBlock(status.blockId)}
            >
              Show block
            </button>
          )}
          <button type="button" onClick={render.dismiss}>
            Dismiss
          </button>
        </>
      )}
      {status.type === "done" && (
        <>
          <span role="status">
            {render.isOutdated
              ? "You've made changes since this render"
              : "Episode rendered"}
          </span>
          {/* biome-ignore lint/a11y/useMediaCaption: the script beside it is the transcript */}
          <audio controls src={url} />
          <a href={url} download={status.name}>
            Download
          </a>
          <button type="button" onClick={render.dismiss}>
            Dismiss
          </button>
        </>
      )}
    </div>
  );
}
