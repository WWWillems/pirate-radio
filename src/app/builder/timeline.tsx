import { Fragment, type ReactNode, type RefObject } from "react";
import styles from "./builder.module.css";
import {
  type Block,
  formatTime,
  getSeconds,
  getStartTimes,
  type Item,
  type Measure,
} from "./episode";
import { getTone } from "./template-list";
import { type DragView, ROOT_LIST, type StartDrag } from "./use-block-drag";
import { useReveal } from "./use-reveal";

const getHeight = (seconds: number) =>
  Math.round(Math.min(180, 50 + seconds * 0.7));

/** Decorative: a stable pattern per block, not its actual audio. */
function Wave({ id, height }: { id: string; height: number }) {
  let seed = 0;
  for (const char of id) seed = (seed * 31 + char.charCodeAt(0)) % 997;
  let path = "";
  for (let y = 7, i = 0; y < height - 5; y += 5, i++) {
    const swing = Math.sin(i * 1.7 + seed) * Math.cos(i * 0.31 + seed * 2);
    const width = 4 + 24 * Math.abs(swing * 0.8 + 0.2 * Math.sin(i * 5.3));
    path += `M${(20 - width / 2).toFixed(1)} ${y}h${width.toFixed(1)}`;
  }
  return (
    <svg
      className={styles.wave}
      viewBox={`0 0 40 ${height}`}
      aria-hidden="true"
      data-handle
    >
      <path d={path} stroke="currentColor" strokeWidth="2.4" />
    </svg>
  );
}

type Props = {
  containerRef: RefObject<HTMLElement | null>;
  items: Item[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  measure: Measure;
  /** Blocks whose audio is being made right now. */
  busyIds: Set<string>;
  drag: DragView | null;
  startDrag: StartDrag;
  children?: ReactNode;
};

export function Timeline({
  containerRef,
  items,
  selectedId,
  onSelect,
  measure,
  busyIds,
  drag,
  startDrag,
  children,
}: Props) {
  useReveal(containerRef, selectedId && `[data-item="${selectedId}"]`, items);
  const starts = getStartTimes(items, measure);
  const draggedId = drag && !drag.isNew ? drag.item.id : null;

  /** Entries plus the drop slot, whose index ignores the dragged entry. */
  const renderList = (
    groupId: string | null,
    list: Item[],
    render: (item: Item) => ReactNode,
  ) => {
    const slotIndex =
      drag?.target?.groupId === groupId ? drag.target.index : null;
    const slot = <li className={styles.slot}>Drop here</li>;
    let index = 0;
    return (
      <>
        {list.map((item) => {
          const showSlot = item.id !== draggedId && index++ === slotIndex;
          return (
            <Fragment key={item.id}>
              {showSlot && slot}
              {render(item)}
            </Fragment>
          );
        })}
        {slotIndex !== null && slotIndex >= index && slot}
      </>
    );
  };

  const renderBlock = (block: Block) => {
    const seconds = getSeconds(block, measure);
    const height = getHeight(seconds);
    return (
      <li
        className={styles.clip}
        data-item={block.id}
        data-tone={getTone(block)}
        data-selected={block.id === selectedId}
        data-dragged={block.id === draggedId}
        data-busy={busyIds.has(block.id)}
        style={{ height }}
        onPointerDown={(event) => startDrag(event, block, false)}
      >
        <span className={styles.startTime}>
          {formatTime(starts.get(block.id) ?? 0)}
        </span>
        <Wave id={block.id} height={height} />
        <button
          type="button"
          className={styles.clipLabel}
          aria-current={block.id === selectedId}
          onClick={() => onSelect(block.id)}
        >
          <b>{block.name || "Untitled"}</b>
          <span>{formatTime(seconds)}</span>
        </button>
      </li>
    );
  };

  return (
    <section
      ref={containerRef}
      className={styles.timeline}
      aria-label="Timeline"
    >
      {children}
      <ol data-list={ROOT_LIST} className={styles.rootList}>
        {renderList(null, items, (item) =>
          item.type === "group" ? (
            <li
              className={styles.group}
              data-item={item.id}
              data-tone={getTone(item)}
              data-dragged={item.id === draggedId}
            >
              <button
                type="button"
                className={styles.groupLabel}
                aria-current={item.id === selectedId}
                onClick={() => onSelect(item.id)}
                onPointerDown={(event) => startDrag(event, item, false)}
              >
                <b>{item.name || "Untitled"}</b>
                <span>{formatTime(getSeconds(item, measure))}</span>
              </button>
              <ol data-list={item.id}>
                {renderList(item.id, item.blocks, (block) =>
                  renderBlock(block as Block),
                )}
              </ol>
            </li>
          ) : (
            renderBlock(item)
          ),
        )}
      </ol>
    </section>
  );
}
